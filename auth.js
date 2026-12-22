// 手元のサーバー用アカウント機能: 保存先は SQLite。処理の本体は authcore.js
import express from "express";
import { authHandler, googleSubject } from "./authcore.js";
export { googleSubject };

// onRemove: 退会時に、ほかの表（採点・録音・交流など）もまとめて消す処理（server/social.js の deleteUser）
export function sqliteStore(db, onRemove) {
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
  // ゲスト（登録せずに試す）はログイン扱いにしない。guest 列は server/db.js が後から足すので、あるかどうかを都度確かめる
  let guestColumn = false;
  const isGuest = (id) => {
    guestColumn ||= db
      .prepare("PRAGMA table_info(users)")
      .all()
      .some((c) => c.name === "guest");
    return (
      guestColumn && !!db.prepare("SELECT guest FROM users WHERE id = ?").get(id)?.guest
    );
  };

  const q = {
    byName: db.prepare("SELECT * FROM users WHERE name = ?"),
    byGoogle: db.prepare("SELECT * FROM users WHERE google = ?"),
    add: db.prepare(
      "INSERT INTO users(name, salt, hash, google, created) VALUES(?, ?, ?, ?, ?)",
    ),
    remove: db.prepare("DELETE FROM users WHERE id = ?"),
    removeSessions: db.prepare("DELETE FROM sessions WHERE user = ?"),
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
  return {
    async byName(name) {
      return q.byName.get(name) || null;
    },
    async byGoogle(key) {
      return q.byGoogle.get(key) || null;
    },
    async create({ name, salt, hash, google = null }) {
      try {
        return Number(
          q.add.run(name, salt, hash, google, Date.now()).lastInsertRowid,
        );
      } catch (e) {
        if (/UNIQUE/.test(e.message)) return null;
        throw e;
      }
    },
    async remove(id) {
      if (onRemove) return onRemove(id);
      q.removeSessions.run(id);
      q.remove.run(id);
    },
    async open(token, id, expires) {
      q.open.run(token, id, expires);
    },
    async find(token) {
      const u = q.find.get(token, Date.now());
      return u && !isGuest(u.id) ? u : null;
    },
    async close(token) {
      q.close.run(token);
    },
    async read(id) {
      return q.read.get(id)?.data || null;
    },
    async write(id, data) {
      q.write.run(data, id);
    },
    async blocked(ip) {
      const f = fails.get(ip);
      if (f && f.until < Date.now()) fails.delete(ip);
      return (fails.get(ip)?.n || 0) >= 20;
    },
    async failed(ip) {
      const f = fails.get(ip) || { n: 0, until: Date.now() + 15 * 60 * 1000 };
      f.n++;
      fails.set(ip, f);
    },
  };
}

export function auth(app, db, { onRemove } = {}) {
  const handle = authHandler(sqliteStore(db, onRemove));
  const router = express.Router();
  router.use(express.json({ limit: "512kb" }));
  router.use(async (req, res, next) => {
    try {
      const out = await handle({
        method: req.method,
        path: req.path,
        headers: req.headers,
        ip: req.ip,
        secure: req.secure,
        body: req.body,
      });
      res.set("Cache-Control", "no-store");
      if (out.cookie) res.setHeader("Set-Cookie", out.cookie);
      res.status(out.status || 200);
      out.json ? res.json(out.json) : res.end();
    } catch (e) {
      next(e);
    }
  });
  app.use("/api/auth", router);
}
