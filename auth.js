// アカウント機能: 登録・ログイン・ログアウトと、ユーザーごとの設定・履歴の保存
import express from "express";
import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
  createPublicKey,
  verify as verifySignature,
} from "node:crypto";

const DAYS = 30,
  COOKIE = "singlo_session",
  NAME = /^[\p{L}\p{N}_.-]{3,20}$/u;

const hash = (pw, salt) => scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
const digest = (t) => createHash("sha256").update(t).digest("hex");

function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

export function auth(app, db) {
  db.exec(`CREATE TABLE IF NOT EXISTS users(
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    salt BLOB NOT NULL,
    hash BLOB NOT NULL,
    data TEXT,
    created INTEGER NOT NULL)`);
  db.exec(`CREATE TABLE IF NOT EXISTS sessions(
    token TEXT PRIMARY KEY,
    user INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires INTEGER NOT NULL)`);
  db.prepare("DELETE FROM sessions WHERE expires < ?").run(Date.now());
  // Googleログイン用: Googleの利用者ID（sub）のハッシュだけを保存する列
  if (
    !db
      .prepare("PRAGMA table_info(users)")
      .all()
      .some((c) => c.name === "google")
  )
    db.exec("ALTER TABLE users ADD COLUMN google TEXT");
  db.exec("CREATE UNIQUE INDEX IF NOT EXISTS users_google ON users(google)");

  const q = {
    byName: db.prepare("SELECT * FROM users WHERE name = ?"),
    byGoogle: db.prepare("SELECT * FROM users WHERE google = ?"),
    addGoogle: db.prepare(
      "INSERT INTO users(name, salt, hash, google, created) VALUES(?, ?, ?, ?, ?)",
    ),
    remove: db.prepare("DELETE FROM users WHERE id = ?"),
    removeSessions: db.prepare("DELETE FROM sessions WHERE user = ?"),
    add: db.prepare(
      "INSERT INTO users(name, salt, hash, created) VALUES(?, ?, ?, ?)",
    ),
    open: db.prepare("INSERT INTO sessions VALUES(?, ?, ?)"),
    find: db.prepare(
      "SELECT users.id, users.name FROM sessions JOIN users ON users.id = sessions.user WHERE token = ? AND expires > ?",
    ),
    close: db.prepare("DELETE FROM sessions WHERE token = ?"),
    read: db.prepare("SELECT data FROM users WHERE id = ?"),
    write: db.prepare("UPDATE users SET data = ? WHERE id = ?"),
  };

  // 総当たり対策: IPごとに15分で20回まで失敗を許す
  const fails = new Map();
  const blocked = (ip) => {
    const f = fails.get(ip);
    if (f && f.until < Date.now()) fails.delete(ip);
    return (fails.get(ip)?.n || 0) >= 20;
  };
  const failed = (ip) => {
    const f = fails.get(ip) || { n: 0, until: Date.now() + 15 * 60 * 1000 };
    f.n++;
    fails.set(ip, f);
  };

  function user(req) {
    const t = cookies(req)[COOKIE];
    return t ? q.find.get(digest(t), Date.now()) : undefined;
  }
  function start(req, res, id) {
    const t = randomBytes(32).toString("base64url");
    q.open.run(digest(t), id, Date.now() + DAYS * 864e5);
    res.setHeader(
      "Set-Cookie",
      `${COOKIE}=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS * 86400}` +
        (req.secure || req.headers["x-forwarded-proto"] === "https"
          ? "; Secure"
          : ""),
    );
  }
  const router = express.Router();
  router.use(express.json({ limit: "512kb" }));
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    // 他サイトからの書き込み要求を拒否
    if (req.method !== "GET" && req.headers["sec-fetch-site"] !== "same-origin")
      return res.sendStatus(403);
    next();
  });

  router.get("/me", (req, res) => {
    const u = user(req);
    res.json({ user: u ? { name: u.name } : null });
  });

  router.post("/signup", (req, res) => {
    const { name, password } = req.body || {};
    if (blocked(req.ip))
      return res
        .status(429)
        .json({ error: "しばらく待ってから再度お試しください" });
    if (typeof name !== "string" || !NAME.test(name))
      return res
        .status(400)
        .json({
          error: "ユーザー名は3〜20文字（文字・数字・_ . -）にしてください",
        });
    if (
      typeof password !== "string" ||
      password.length < 8 ||
      password.length > 128
    )
      return res
        .status(400)
        .json({ error: "パスワードは8〜128文字にしてください" });
    if (q.byName.get(name)) {
      failed(req.ip);
      return res.status(409).json({ error: "このユーザー名は使われています" });
    }
    const salt = randomBytes(16);
    const { lastInsertRowid } = q.add.run(
      name,
      salt,
      hash(password, salt),
      Date.now(),
    );
    start(req, res, Number(lastInsertRowid));
    res.json({ user: { name }, data: null });
  });

  router.post("/login", (req, res) => {
    const { name, password } = req.body || {};
    if (blocked(req.ip))
      return res
        .status(429)
        .json({ error: "しばらく待ってから再度お試しください" });
    const u = typeof name === "string" && q.byName.get(name);
    const ok =
      u &&
      typeof password === "string" &&
      password.length <= 128 &&
      timingSafeEqual(hash(password, u.salt), u.hash);
    if (!ok) {
      failed(req.ip);
      return res
        .status(401)
        .json({ error: "ユーザー名かパスワードが違います" });
    }
    start(req, res, u.id);
    res.json({
      user: { name: u.name },
      data: u.data ? JSON.parse(u.data) : null,
    });
  });

  // Googleログイン: IDトークンの署名・発行元・宛先・期限を確かめ、sub（利用者ID）だけを使う。
  // メールアドレス・名前・顔写真は読み取らず保存もしない。
  router.get("/config", (req, res) => {
    res.json({ google: process.env.GOOGLE_CLIENT_ID?.trim() || null });
  });
  router.post("/google", async (req, res) => {
    const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
    if (!clientId) return res.sendStatus(503);
    if (blocked(req.ip))
      return res
        .status(429)
        .json({ error: "しばらく待ってから再度お試しください" });
    const sub = await googleSubject(req.body?.credential, clientId);
    if (!sub) {
      failed(req.ip);
      return res
        .status(401)
        .json({ error: "Googleでのログインを確認できませんでした" });
    }
    const key = digest("google:" + sub);
    let u = q.byGoogle.get(key);
    if (!u) {
      let name;
      do name = "user-" + randomBytes(4).toString("hex");
      while (q.byName.get(name));
      const { lastInsertRowid } = q.addGoogle.run(
        name,
        randomBytes(16),
        randomBytes(64),
        key,
        Date.now(),
      );
      u = { id: Number(lastInsertRowid), name, data: null };
    }
    start(req, res, u.id);
    res.json({
      user: { name: u.name },
      data: u.data ? JSON.parse(u.data) : null,
    });
  });

  // アカウント削除: 利用者の行・保存データ・ログイン状態をすべて消す
  router.delete("/account", (req, res) => {
    const u = user(req);
    if (!u) return res.sendStatus(401);
    q.removeSessions.run(u.id);
    q.remove.run(u.id);
    res.setHeader(
      "Set-Cookie",
      `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    );
    res.json({ ok: true });
  });

  router.post("/logout", (req, res) => {
    const t = cookies(req)[COOKIE];
    if (t) q.close.run(digest(t));
    res.setHeader(
      "Set-Cookie",
      `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`,
    );
    res.json({ ok: true });
  });

  router.get("/data", (req, res) => {
    const u = user(req);
    if (!u) return res.sendStatus(401);
    const row = q.read.get(u.id);
    res.json({ data: row?.data ? JSON.parse(row.data) : null });
  });

  router.put("/data", (req, res) => {
    const u = user(req);
    if (!u) return res.sendStatus(401);
    const d = req.body;
    if (!d || typeof d !== "object" || Array.isArray(d))
      return res.sendStatus(400);
    for (const [k, v] of Object.entries(d))
      if (typeof k !== "string" || typeof v !== "string")
        return res.sendStatus(400);
    q.write.run(JSON.stringify(d), u.id);
    res.json({ ok: true });
  });

  app.use("/api/auth", router);
}

// Googleの公開鍵（1時間キャッシュ）
let keys = { at: 0, list: [] };
async function googleKeys() {
  if (Date.now() - keys.at < 3600e3 && keys.list.length) return keys.list;
  const r = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error("jwks");
  keys = { at: Date.now(), list: (await r.json()).keys || [] };
  return keys.list;
}
export async function googleSubject(token, clientId) {
  try {
    if (typeof token !== "string" || token.length > 4096) return null;
    const [h, p, sig] = token.split(".");
    const header = JSON.parse(Buffer.from(h, "base64url"));
    const body = JSON.parse(Buffer.from(p, "base64url"));
    if (header.alg !== "RS256") return null;
    const jwk = (await googleKeys()).find((k) => k.kid === header.kid);
    if (!jwk) return null;
    const ok = verifySignature(
      "RSA-SHA256",
      Buffer.from(h + "." + p),
      createPublicKey({ key: jwk, format: "jwk" }),
      Buffer.from(sig, "base64url"),
    );
    const now = Date.now() / 1000;
    if (
      !ok ||
      !["accounts.google.com", "https://accounts.google.com"].includes(
        body.iss,
      ) ||
      body.aud !== clientId ||
      !(body.exp > now) ||
      (body.iat && body.iat > now + 300) ||
      typeof body.sub !== "string" ||
      !body.sub
    )
      return null;
    return body.sub;
  } catch {
    return null;
  }
}
