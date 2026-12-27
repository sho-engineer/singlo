// node google.test.js: Googleログイン（IDトークン検証）とアカウント削除の試験。Googleには接続せず、試験用の鍵で署名する
import assert from "node:assert/strict";
import express from "express";
import { DatabaseSync } from "node:sqlite";
import { generateKeyPairSync, sign } from "node:crypto";
import { auth } from "./auth.js";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: "jwk" }), kid: "test", alg: "RS256", use: "sig" };
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, o) =>
  String(url).startsWith("https://www.googleapis.com/oauth2/v3/certs") ? Response.json({ keys: [jwk] }) : realFetch(url, o);
const CLIENT = "test-client.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_ID = CLIENT;
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
function token(body, key = privateKey) {
  const head = b64({ alg: "RS256", kid: "test", typ: "JWT" }), pay = b64(body);
  return head + "." + pay + "." + sign("RSA-SHA256", Buffer.from(head + "." + pay), key).toString("base64url");
}
const now = Math.floor(Date.now() / 1000);
const good = { iss: "https://accounts.google.com", aud: CLIENT, sub: "1234567890", exp: now + 600, iat: now, email: "someone@example.com", name: "Someone" };
const db = new DatabaseSync(":memory:"), app = express();
app.set("trust proxy", "loopback");
auth(app, db);
const server = app.listen(0), url = "http://localhost:" + server.address().port;
const H = { "Content-Type": "application/json", "Sec-Fetch-Site": "same-origin" };
const post = (path, body, extra = {}) => realFetch(url + "/api/auth/" + path, { method: "POST", headers: { ...H, ...extra }, body: JSON.stringify(body) });
try {
  assert.equal((await (await realFetch(url + "/api/auth/config")).json()).google, CLIENT);
  process.env.GOOGLE_CLIENT_ID = "125808736704-x.apps.googleusercontent.com"; assert.equal((await (await realFetch(url + "/api/auth/config")).json()).google, null, "いまの住所で使えないIDのときは、ボタンを出さない"); process.env.GOOGLE_CLIENT_ID = CLIENT;
  let r = await post("google", { credential: token(good) });
  assert.equal(r.status, 200);
  const first = await r.json(), cookie = r.headers.get("set-cookie").split(";")[0];
  assert.match(first.user.name, /^user-[0-9a-f]{8}$/);
  // 個人情報（メール・名前・sub そのもの）を保存していない
  const dump = JSON.stringify(db.prepare("SELECT * FROM users").all(), (k, v) => (v instanceof Uint8Array ? "" : v));
  assert(!/someone|Someone|1234567890/.test(dump), dump);
  // 同じGoogleアカウントは同じ利用者
  assert.equal((await (await post("google", { credential: token(good) })).json()).user.name, first.user.name);
  // 不正なトークンは拒否
  for (const bad of [
    token({ ...good, aud: "other" }),
    token({ ...good, exp: now - 10 }),
    token({ ...good, iss: "https://evil.example" }),
    token(good, generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey),
    token(good).slice(0, -4) + "AAAA",
    "not-a-token",
  ])
    assert.equal((await post("google", { credential: bad })).status, 401);
  assert.equal((await post("google", { credential: token(good) }, { "Sec-Fetch-Site": "cross-site" })).status, 403);
  // アカウント削除
  r = await realFetch(url + "/api/auth/account", { method: "DELETE", headers: { cookie, "Sec-Fetch-Site": "same-origin" } });
  assert.equal(r.status, 200);
  assert.equal(db.prepare("SELECT count(*) n FROM users").get().n, 0);
  assert.equal((await (await realFetch(url + "/api/auth/me", { headers: { cookie } })).json()).user, null);
  console.log("Google ID token login, no personal data stored, rejection, account deletion OK");
} finally {
  server.close();
}
