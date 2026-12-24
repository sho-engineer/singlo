// Vercel 用のアカウント保存先: Upstash Redis（REST API）。
// Vercel の Storage → Upstash for Redis でつなぐと KV_REST_API_URL / KV_REST_API_TOKEN が自動で入る。
// 保存するもの: 表示名・パスワードのハッシュ・Google IDのハッシュ・同期データ・ログイン中トークンのハッシュ。
import { randomBytes } from "node:crypto";

export function kvConfig(env = process.env) {
  const url = (env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL)?.trim();
  const token = (env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN)?.trim();
  return url && token ? { url: url.replace(/\/+$/, ""), token } : null;
}

export function kvPipe({ url, token }) {
  // 複数の命令を1往復で送る
  return async function pipe(cmds) {
    const r = await fetch(url + "/pipeline", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(cmds),
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw Error("kv " + r.status);
    const out = await r.json();
    for (const o of out) if (o.error) throw Error("kv " + o.error);
    return out.map((o) => o.result);
  };
}

export function kvStore(config) {
  const P = "singlo:";
  const pipe = kvPipe(config);
  const one = async (...cmd) => (await pipe([cmd]))[0];
  const B = (b) => Buffer.from(b).toString("base64");
  const nameKey = (name) => P + "n:" + name.toLowerCase();

  async function user(id) {
    if (!id) return null;
    const flat = await one("HGETALL", P + "u:" + id);
    if (!flat?.length) return null;
    const u = { id };
    for (let i = 0; i < flat.length; i += 2) u[flat[i]] = flat[i + 1];
    return {
      id,
      name: u.name,
      salt: Buffer.from(u.salt, "base64"),
      hash: Buffer.from(u.hash, "base64"),
      google: u.google || null,
      data: u.data || null,
    };
  }

  return {
    async byName(name) {
      return user(await one("GET", nameKey(name)));
    },
    async byGoogle(key) {
      return user(await one("GET", P + "g:" + key));
    },
    async create({ name, salt, hash, google = null }) {
      const id = randomBytes(9).toString("base64url");
      if ((await one("SET", nameKey(name), id, "NX")) !== "OK") return null;
      if (google && (await one("SET", P + "g:" + google, id, "NX")) !== "OK") {
        await one("DEL", nameKey(name));
        return null;
      }
      const fields = ["name", name, "salt", B(salt), "hash", B(hash)];
      if (google) fields.push("google", google);
      fields.push("created", String(Date.now()));
      await one("HSET", P + "u:" + id, ...fields);
      return id;
    },
    async remove(id) {
      const u = await user(id);
      const tokens = (await one("SMEMBERS", P + "us:" + id)) || [];
      const keys = [
        P + "u:" + id,
        P + "us:" + id,
        ...tokens.map((t) => P + "s:" + t),
      ];
      if (u) keys.push(nameKey(u.name));
      if (u?.google) keys.push(P + "g:" + u.google);
      await one("DEL", ...keys);
    },
    async open(token, id, expires) {
      const sec = Math.ceil((expires - Date.now()) / 1000);
      await pipe([
        ["SET", P + "s:" + token, id, "EX", sec],
        ["SADD", P + "us:" + id, token],
        ["EXPIRE", P + "us:" + id, sec],
      ]);
    },
    async find(token) {
      const id = await one("GET", P + "s:" + token);
      if (!id) return null;
      const name = await one("HGET", P + "u:" + id, "name");
      return name ? { id, name } : null;
    },
    async close(token) {
      const id = await one("GET", P + "s:" + token);
      await pipe([
        ["DEL", P + "s:" + token],
        ...(id ? [["SREM", P + "us:" + id, token]] : []),
      ]);
    },
    async read(id) {
      return (await one("HGET", P + "u:" + id, "data")) || null;
    },
    async write(id, data) {
      await one("HSET", P + "u:" + id, "data", data);
    },
    async readGame(id) { return (await one("HGET", P + "u:" + id, "game")) || null; },
    async writeGame(id, data) { await one("HSET", P + "u:" + id, "game", data); },
    // 総当たり対策: IPごとに15分で20回まで失敗を許す（IPはハッシュにして15分で消える）
    async blocked(ip) {
      return Number(await one("GET", P + "f:" + ip)) >= 20;
    },
    async failed(ip) {
      const [n] = await pipe([
        ["INCR", P + "f:" + ip],
        ["EXPIRE", P + "f:" + ip, 900, "NX"],
      ]);
      return n;
    },
  };
}
