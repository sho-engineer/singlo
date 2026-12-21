// node auth.vercel.test.js: Vercel用 /api/auth 関数を、Upstash互換の偽Redisにつないで確かめる
import assert from "node:assert/strict";
import http from "node:http";
import { generateKeyPairSync, sign } from "node:crypto";
import fn from "./api/auth.js";
import rankFn from "./api/rank.js";

// --- 偽 Upstash（REST /pipeline だけ） ---
const kv = new Map(), ttl = new Map();
const alive = (k) => { if (ttl.has(k) && ttl.get(k) < Date.now()) { kv.delete(k); ttl.delete(k); } return kv.has(k); };
const run = ([c, k, ...a]) => {
  c = c.toUpperCase();
  if (c === "GET") return alive(k) ? kv.get(k) : null;
  if (c === "SET") {
    if (a.includes("NX") && alive(k)) return null;
    kv.set(k, String(a[0])); ttl.delete(k);
    const i = a.indexOf("EX"); if (i > 0) ttl.set(k, Date.now() + a[i + 1] * 1000);
    return "OK";
  }
  if (c === "DEL") return [k, ...a].filter((x) => { const had = alive(x); kv.delete(x); ttl.delete(x); return had; }).length;
  if (c === "INCR") { const n = Number(alive(k) ? kv.get(k) : 0) + 1; kv.set(k, String(n)); return n; }
  if (c === "EXPIRE") { if (!alive(k) || (a[1] === "NX" && ttl.has(k))) return 0; ttl.set(k, Date.now() + a[0] * 1000); return 1; }
  if (c === "HSET") { const h = alive(k) ? kv.get(k) : {}; for (let i = 0; i < a.length; i += 2) h[a[i]] = String(a[i + 1]); kv.set(k, h); return a.length / 2; }
  if (c === "HGET") return alive(k) ? kv.get(k)[a[0]] ?? null : null;
  if (c === "HGETALL") return alive(k) ? Object.entries(kv.get(k)).flat() : [];
  if (c === "SADD") { const s = alive(k) ? kv.get(k) : new Set(); a.forEach((x) => s.add(x)); kv.set(k, s); return a.length; }
  if (c === "SREM") { if (alive(k)) a.forEach((x) => kv.get(k).delete(x)); return 1; }
  if (c === "SMEMBERS") return alive(k) ? [...kv.get(k)] : [];
  if (c === "ZINCRBY") { const z = alive(k) ? kv.get(k) : new Map(); z.set(a[1], (z.get(a[1]) || 0) + Number(a[0])); kv.set(k, z); return String(z.get(a[1])); }
  if (c === "ZREVRANGE") return alive(k) ? [...kv.get(k)].sort((x, y) => y[1] - x[1]).slice(a[0], a[1] + 1).flatMap(([m, n]) => [m, String(n)]) : [];
  throw Error("unknown " + c);
};
const redis = http.createServer(async (req, res) => {
  let b = ""; for await (const c of req) b += c;
  assert.equal(req.headers.authorization, "Bearer kv-token");
  assert.equal(req.url, "/pipeline");
  res.end(JSON.stringify(JSON.parse(b).map((cmd) => ({ result: run(cmd) }))));
}).listen(0);

// --- 関数を普通のHTTPサーバーとして動かす（vercel.json の書き換えも再現） ---
const app = http.createServer((req, res) => {
  const m = req.url.match(/^\/api\/auth\/([^?]*)/);
  if (m) req.url = "/api/auth?path=" + m[1];
  req.headers["x-forwarded-proto"] = "https";
  (req.url.startsWith("/api/rank") ? rankFn : fn)(req, res);
}).listen(0);
const url = "http://localhost:" + app.address().port;
const H = { "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin" };
const call = (path, { method = "GET", body, cookie, headers = {} } = {}) =>
  fetch(url + "/api/auth/" + path, { method, headers: { ...H, ...(cookie ? { cookie } : {}), ...headers }, body: body && JSON.stringify(body) });

const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const realFetch = globalThis.fetch;
globalThis.fetch = (u, o) => String(u).startsWith("https://www.googleapis.com/oauth2/v3/certs")
  ? Promise.resolve(Response.json({ keys: [{ ...publicKey.export({ format: "jwk" }), kid: "k1", alg: "RS256" }] }))
  : realFetch(u, o);
const CLIENT = "test.apps.googleusercontent.com";
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
const jwt = (body) => { const h = b64({ alg: "RS256", kid: "k1" }), p = b64(body); return h + "." + p + "." + sign("RSA-SHA256", Buffer.from(h + "." + p), privateKey).toString("base64url"); };
const now = Math.floor(Date.now() / 1000);

try {
  // 保存先なし → 503（画面はログイン欄を隠す）
  delete process.env.KV_REST_API_URL; delete process.env.UPSTASH_REDIS_REST_URL;
  assert.equal((await call("me")).status, 503);
  process.env.KV_REST_API_URL = "http://localhost:" + redis.address().port + "/";
  process.env.KV_REST_API_TOKEN = "kv-token";
  process.env.GOOGLE_CLIENT_ID = CLIENT;

  assert.deepEqual(await (await call("me")).json(), { user: null });
  assert.equal((await call("config")).headers.get("cache-control"), "no-store");
  assert.equal((await (await call("config")).json()).google, CLIENT);
  assert.equal((await call("signup", { method: "POST", body: {}, headers: { "Sec-Fetch-Site": "cross-site" } })).status, 403);
  assert.equal((await call("signup", { method: "POST", body: { name: "ab", password: "password123" } })).status, 400);

  // 登録 → 同期 → ログアウト → ログイン
  let r = await call("signup", { method: "POST", body: { name: "Taro_1", password: "password123" } });
  assert.equal(r.status, 200);
  let cookie = r.headers.get("set-cookie");
  assert.match(cookie, /HttpOnly; SameSite=Lax; Max-Age=2592000; Secure/);
  cookie = cookie.split(";")[0];
  assert.equal((await call("signup", { method: "POST", body: { name: "taro_1", password: "password123" } })).status, 409);
  assert.equal((await (await call("me", { cookie })).json()).user.name, "Taro_1");
  assert.equal((await call("data", { method: "PUT", cookie, body: { fav: "[1,2]" } })).status, 200);
  assert.equal((await call("data", { method: "PUT", cookie, body: { fav: 3 } })).status, 400);
  assert.deepEqual((await (await call("data", { cookie })).json()).data, { fav: "[1,2]" });
  await call("logout", { method: "POST", cookie });
  assert.equal((await (await call("me", { cookie })).json()).user, null);
  assert.equal((await call("login", { method: "POST", body: { name: "taro_1", password: "wrong-pass" } })).status, 401);
  r = await call("login", { method: "POST", body: { name: "taro_1", password: "password123" } });
  assert.deepEqual((await r.json()).data, { fav: "[1,2]" });
  const taro = r.headers.get("set-cookie").split(";")[0];

  // Googleログイン: 同じ人は同じアカウント、メール・名前・subは保存しない
  const good = { iss: "https://accounts.google.com", aud: CLIENT, sub: "998877", exp: now + 600, iat: now, email: "x@example.com", name: "Hanako" };
  r = await call("google", { method: "POST", body: { credential: jwt(good) } });
  assert.equal(r.status, 200);
  const g = (await r.json()).user.name, gc = r.headers.get("set-cookie").split(";")[0];
  assert.match(g, /^user-[0-9a-f]{8}$/);
  assert.equal((await (await call("google", { method: "POST", body: { credential: jwt(good) } })).json()).user.name, g);
  assert.equal((await call("google", { method: "POST", body: { credential: jwt({ ...good, aud: "x" }) } })).status, 401);
  const dump = JSON.stringify([...kv].map(([k, v]) => [k, v instanceof Set ? [...v] : v]));
  assert(!/x@example|Hanako|998877|password123/.test(dump), dump);

  // アカウント削除: そのGoogle利用者のキーがすべて消える
  const before = kv.size;
  assert.equal((await call("account", { method: "DELETE", cookie: gc })).status, 200);
  assert.equal((await (await call("me", { cookie: gc })).json()).user, null);
  assert(kv.size < before && ![...kv.keys()].some((k) => k.includes(g)));
  assert.equal((await (await call("me", { cookie: taro })).json()).user.name, "Taro_1");

  // 総当たり対策
  for (let i = 0; i < 20; i++) await call("login", { method: "POST", body: { name: "nobody", password: "xxxxxxxx" } });
  assert.equal((await call("login", { method: "POST", body: { name: "taro_1", password: "password123" } })).status, 429);
  assert.equal((await call("nothing")).status, 404);
  // みんなのランキング（Redis）
  const rank = (key, h = {}) => fetch(url + "/api/rank", { method: "POST", headers: { ...H, ...h }, body: JSON.stringify({ key }) });
  assert.equal((await rank("h:米津玄師 Lemon")).status, 200);
  assert.equal((await rank("h:米津玄師 Lemon")).status, 200);
  assert.equal((await rank("s:0", { "X-Forwarded-For": "203.0.113.9" })).status, 200);
  assert.equal((await rank("s:0", { "X-Forwarded-For": "203.0.113.10" })).status, 200);
  assert.equal((await rank("nope")).status, 400);
  const top = (await (await fetch(url + "/api/rank")).json()).items;
  assert.deepEqual(top, [{ key: "s:0", count: 2 }, { key: "h:米津玄師 Lemon", count: 1 }]);
  console.log("Vercel auth function with Redis store: signup, sync, login, Google, delete, rate limit OK");
} finally {
  app.close(); redis.close();
}
