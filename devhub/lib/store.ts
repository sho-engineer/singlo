// 保存先。Vercel では Upstash Redis、手元では1ファイル1キーの JSON。どちらも同じ操作だけを使う。
import { createHash, randomUUID } from "node:crypto";
import { mkdir, open, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { env } from "./config.ts";
import { HubError } from "./types.ts";

export interface Store {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSec?: number): Promise<void>;
  del(key: string): Promise<void>;
  /** なければ書く。書けたら true（排他に使う） */
  add(key: string, value: unknown, ttlSec: number): Promise<boolean>;
  incr(key: string, by: number, ttlSec: number): Promise<number>;
  keys(prefix: string): Promise<string[]>;
}

class Redis implements Store {
  private url: string;
  private token: string;
  constructor(url: string, token: string) {
    this.url = url;
    this.token = token;
  }
  private async cmd(...args: (string | number)[]) {
    const r = await fetch(this.url, { method: "POST", headers: { authorization: "Bearer " + this.token }, body: JSON.stringify(args), cache: "no-store" });
    const j = (await r.json().catch(() => ({}))) as { result?: unknown; error?: string };
    if (!r.ok || j.error) throw new HubError(503, "保存先に接続できません");
    return j.result;
  }
  async get<T>(k: string) {
    const v = await this.cmd("GET", "devhub:" + k);
    return v == null ? null : (JSON.parse(String(v)) as T);
  }
  async set(k: string, v: unknown, ttl?: number) {
    await this.cmd("SET", "devhub:" + k, JSON.stringify(v), ...(ttl ? ["EX", ttl] : []));
  }
  async del(k: string) {
    await this.cmd("DEL", "devhub:" + k);
  }
  async add(k: string, v: unknown, ttl: number) {
    return (await this.cmd("SET", "devhub:" + k, JSON.stringify(v), "NX", "EX", ttl)) === "OK";
  }
  async incr(k: string, by: number, ttl: number) {
    const v = Number(await this.cmd("INCRBYFLOAT", "devhub:" + k, by));
    await this.cmd("EXPIRE", "devhub:" + k, ttl);
    return v;
  }
  async keys(prefix: string) {
    let cursor = "0";
    const out: string[] = [];
    do {
      const [next, list] = (await this.cmd("SCAN", cursor, "MATCH", "devhub:" + prefix + "*", "COUNT", 500)) as [string, string[]];
      cursor = String(next);
      out.push(...list.map((s) => s.slice(7)));
    } while (cursor !== "0");
    return [...new Set(out)];
  }
}

class Files implements Store {
  private dir: string;
  constructor(dir: string) {
    this.dir = dir;
  }
  private file(k: string) {
    // 大きいキーや記号があっても安全なファイル名にする
    return path.join(this.dir, createHash("sha256").update(k).digest("hex") + ".json");
  }
  private async read(k: string) {
    try {
      const j = JSON.parse(await readFile(this.file(k), "utf8")) as { k: string; v: unknown; exp?: number };
      return j.exp && j.exp < Date.now() ? null : j;
    } catch {
      return null;
    }
  }
  async get<T>(k: string) {
    return ((await this.read(k))?.v as T) ?? null;
  }
  async set(k: string, v: unknown, ttl?: number) {
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    const tmp = this.file(k) + "." + randomUUID();
    await writeFile(tmp, JSON.stringify({ k, v, ...(ttl && { exp: Date.now() + ttl * 1000 }) }), { mode: 0o600 });
    await rename(tmp, this.file(k));
  }
  async del(k: string) {
    await rm(this.file(k), { force: true });
  }
  async add(k: string, v: unknown, ttl: number) {
    await mkdir(this.dir, { recursive: true, mode: 0o700 });
    if (!(await this.read(k))) await this.del(k); // 期限切れを片付ける
    try {
      const f = await open(this.file(k), "wx", 0o600);
      await f.writeFile(JSON.stringify({ k, v, exp: Date.now() + ttl * 1000 }));
      await f.close();
      return true;
    } catch {
      return false;
    }
  }
  private chain: Promise<unknown> = Promise.resolve();
  incr(k: string, by: number, ttl: number) {
    const p = this.chain.then(async () => {
      const v = Number((await this.get<number>(k)) || 0) + by;
      await this.set(k, v, ttl);
      return v;
    });
    this.chain = p.catch(() => {});
    return p;
  }
  async keys(prefix: string) {
    const names = await readdir(this.dir).catch(() => [] as string[]);
    const all = await Promise.all(
      names
        .filter((n) => n.endsWith(".json"))
        .map(async (n) => {
          try {
            const j = JSON.parse(await readFile(path.join(this.dir, n), "utf8")) as { k: string; exp?: number };
            return j.exp && j.exp < Date.now() ? "" : j.k;
          } catch {
            return "";
          }
        }),
    );
    return all.filter((k) => k.startsWith(prefix));
  }
}

const slot = globalThis as unknown as { __devhubStore?: Store };
export function store(): Store {
  if (slot.__devhubStore) return slot.__devhubStore;
  const { url, token } = env.kv();
  if (url && token) return (slot.__devhubStore = new Redis(url, token));
  if (env.onVercel()) throw new HubError(503, "保存先（Upstash Redis）が未設定です");
  return (slot.__devhubStore = new Files(env.dataDir()));
}
export const storeKind = () => (env.kv().url ? "Upstash Redis" : env.onVercel() ? "未設定" : "このPCのファイル");

/** 同じ鍵の処理を1つずつにする */
export async function withLock<T>(key: string, fn: () => Promise<T>, ttl = 60, waitMs = 10_000): Promise<T> {
  const s = store();
  const me = randomUUID();
  const until = Date.now() + waitMs;
  while (!(await s.add("lock:" + key, me, ttl))) {
    if (Date.now() > until) throw new HubError(409, "ほかの処理が終わるのを待っています。少し後にもう一度お試しください");
    await new Promise((r) => setTimeout(r, 120));
  }
  try {
    return await fn();
  } finally {
    if ((await s.get("lock:" + key)) === me) await s.del("lock:" + key);
  }
}
