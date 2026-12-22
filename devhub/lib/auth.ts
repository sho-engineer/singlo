// 管理者1人だけのログイン。SINGLO 本体のアカウントとは、利用者・鍵・Cookie のすべてが別。
import { createHmac, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { env } from "./config.ts";
import { store } from "./store.ts";
import { HubError } from "./types.ts";

export const COOKIE = () => (env.production() ? "__Host-devhub" : "devhub");
const DAY = 86400;
export const SESSION_SEC = DAY / 2;

const same = (a: string, b: string) => {
  const x = Buffer.from(a),
    y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};
const derive = (pw: string, salt: Buffer, N = 1 << 16) => new Promise<Buffer>((res, rej) => scrypt(pw, salt, 32, { N, r: 8, p: 1, maxmem: 256 * 1024 * 1024 }, (e, k) => (e ? rej(e) : res(k))));

export async function hashPassword(pw: string) {
  if (pw.length < 12) throw new Error("パスワードは12文字以上にしてください");
  const salt = randomBytes(16);
  return `scrypt.${salt.toString("base64url")}.${(await derive(pw, salt)).toString("base64url")}`;
}
async function checkPassword(pw: string, stored: string) {
  const [kind, salt, hash] = stored.split(".");
  const ok = kind === "scrypt" && !!salt && !!hash;
  const key = await derive(pw, ok ? Buffer.from(salt!, "base64url") : Buffer.alloc(16)); // 未設定でも同じ時間をかける
  return ok && same(key.toString("base64url"), hash!);
}

/** 登録済みのハッシュ。パスワードで登録されているときは、比べる前に同じ形にそろえる */
let made: { pw: string; hash: Promise<string> } | undefined;
function storedHash() {
  if (env.passwordHash()) return Promise.resolve(env.passwordHash());
  const pw = env.password();
  if (made?.pw !== pw) made = { pw, hash: hashPassword(pw) };
  return made!.hash;
}

/** 認証アプリの6桁（RFC 6238） */
export function totpAt(secret: string, step: number) {
  const bits = [...secret.replace(/[\s=]/g, "").toUpperCase()].map((c) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from((bits.match(/.{8}/g) || []).map((b) => parseInt(b, 2)));
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", key).update(msg).digest();
  const o = h[19]! & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1e6).padStart(6, "0");
}

const sign = (body: string) => createHmac("sha256", env.secret()).update("session:" + body).digest("base64url");

/** 署名と期限だけを見る（入口の判定用）。無効化の確認は requireAdmin が行う */
export function readToken(token: string | undefined): { epoch: number; exp: number; nonce: string } | null {
  if (!token) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac || !same(mac, sign(body))) return null;
  try {
    const d = JSON.parse(Buffer.from(body, "base64url").toString());
    return d.exp > Date.now() ? d : null;
  } catch {
    return null;
  }
}

export async function login(input: { user?: unknown; password?: unknown; code?: unknown }, ip: string) {
  if (!env.adminReady()) throw new HubError(503, "管理者のログイン情報が未設定です");
  const s = store();
  const slot = Math.floor(Date.now() / 900_000);
  // 接続元ごとと、全体の両方で総当たりを止める
  const tries = await Promise.all([s.incr(`try:${slot}:${ip}`, 1, 1800), s.incr(`try:${slot}:all`, 1, 1800)]);
  if (tries[0] > 8 || tries[1] > 60) throw new HubError(429, "試行回数が多すぎます。15分ほど待ってからお試しください");
  const okPw = await checkPassword(String(input.password ?? "").slice(0, 200), await storedHash());
  const okUser = same(String(input.user ?? ""), env.adminUser());
  let okCode = !env.totp();
  if (env.totp()) {
    const now = Math.floor(Date.now() / 30_000);
    for (const d of [-1, 0, 1]) if (same(String(input.code ?? ""), totpAt(env.totp(), now + d)) && okPw && okUser) okCode = await s.add(`totp:${now + d}`, 1, 120); // 同じ番号は1回だけ
  }
  if (!okPw || !okUser || !okCode) throw new HubError(401, "ログインできませんでした");
  const body = Buffer.from(JSON.stringify({ epoch: (await s.get<number>("epoch")) || 0, exp: Date.now() + SESSION_SEC * 1000, nonce: randomBytes(9).toString("base64url") })).toString("base64url");
  return body + "." + sign(body);
}

/** すべての端末のログインを無効にする */
export async function revokeAll() {
  const s = store();
  await s.set("epoch", ((await s.get<number>("epoch")) || 0) + 1);
}

export async function requireAdmin(token: string | undefined) {
  const t = readToken(token);
  if (!t || t.epoch !== ((await store().get<number>("epoch")) || 0)) throw new HubError(401, "ログインが必要です");
}
