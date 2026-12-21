// API 共通: ログイン中の利用者、書き込み保護、回数制限、監査ログ、日付の区切り
import { randomBytes, scryptSync, createHash } from "node:crypto";
import { COOKIE, DAYS, digest } from "../authcore.js";
import { week as isoWeek } from "../rank.js";

export const now = () => Date.now();
export const day = (t = Date.now()) => new Date(t).toISOString().slice(0, 10);
export const month = (t = Date.now()) => new Date(t).toISOString().slice(0, 7);
export const week = (t = Date.now()) => isoWeek(new Date(t));
export const id = (n = 12) => randomBytes(n).toString("base64url");
export const passwordHash = (pw, salt) =>
  scryptSync(pw, salt, 64, { N: 16384, r: 8, p: 1 });
export const hashIp = (ip) =>
  createHash("sha256").update("ip:" + ip).digest("hex").slice(0, 16);
export const VIS = ["public", "unlisted", "private"];
export const COUNTRIES =
  "JP US GB KR TW CN HK SG MY ID PH TH VN IN AU NZ CA MX BR AR FR DE IT ES NL SE NO FI DK PL PT IE CH AT BE".split(
    " ",
  );

export class HttpError extends Error {
  constructor(status, message) {
    super(message || String(status));
    this.status = status;
  }
}
export const fail = (status, message) => {
  throw new HttpError(status, message);
};

function cookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || "").split(";")) {
    const i = part.indexOf("=");
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}

const admins = () => (process.env.ADMIN_USERS || "").split(",").map((s) => s.trim()).filter(Boolean);
export function core(db) {
  const findSession = db.prepare(
    "SELECT users.* FROM sessions JOIN users ON users.id = sessions.user WHERE token = ? AND expires > ?",
  );
  const auditStmt = db.prepare(
    "INSERT INTO audit(actor, action, target, detail, created) VALUES(?, ?, ?, ?, ?)",
  );
  const markActive = db.prepare("INSERT OR IGNORE INTO activity VALUES(?, ?)");
  const buckets = new Map();
  const c = {
    db,
    user(req) {
      if (req._user !== undefined) return req._user;
      const t = cookies(req)[COOKIE];
      const u = t ? findSession.get(digest(t), Date.now()) : null;
      req._user = u && !u.banned ? u : null;
      if (req._user) {
        markActive.run(req._user.id, day());
        // ADMIN_USERS に名前がある人は、起動後に登録した場合でも管理者にする
        if (req._user.role !== "admin" && !req._user.guest && admins().includes(req._user.name)) {
          db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(req._user.id);
          req._user.role = "admin";
        }
      }
      return req._user;
    },
    need(req) {
      const u = c.user(req);
      if (!u) fail(401, "ログインが必要です");
      return u;
    },
    admin(req) {
      const u = c.need(req);
      if (u.role !== "admin") fail(403, "管理者だけが使えます");
      return u;
    },
    // 新しいログイン状態を作り、Cookie を返す（authcore.js と同じ方式）
    session(req, res, userId) {
      const t = randomBytes(32).toString("base64url");
      db.prepare("INSERT INTO sessions VALUES(?, ?, ?)").run(
        digest(t),
        userId,
        Date.now() + DAYS * 864e5,
      );
      res.setHeader(
        "Set-Cookie",
        `${COOKIE}=${t}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${DAYS * 86400}` +
          (req.secure || req.headers["x-forwarded-proto"] === "https"
            ? "; Secure"
            : ""),
      );
    },
    audit(actor, action, target, detail) {
      auditStmt.run(
        actor ?? null,
        action,
        target == null ? null : String(target),
        detail == null ? null : JSON.stringify(detail),
        Date.now(),
      );
    },
    // 回数制限（トークンバケツ）: key ごとに per 秒あたり n 回
    limit(key, n, perSec) {
      const t = Date.now();
      const b = buckets.get(key) || { tokens: n, at: t };
      b.tokens = Math.min(n, b.tokens + ((t - b.at) / 1000) * (n / perSec));
      b.at = t;
      if (b.tokens < 1) {
        buckets.set(key, b);
        fail(429, "操作が多すぎます。少し待ってください");
      }
      b.tokens -= 1;
      buckets.set(key, b);
      if (buckets.size > 20000) buckets.clear();
    },
    byName(name) {
      return db.prepare("SELECT * FROM users WHERE name = ?").get(String(name || ""));
    },
    blocked(a, b) {
      return !!db
        .prepare(
          "SELECT 1 FROM blocks WHERE (user = ? AND target = ?) OR (user = ? AND target = ?)",
        )
        .get(a, b, b, a);
    },
    friends(a, b) {
      return !!db
        .prepare(
          "SELECT 1 FROM friends WHERE status = 'accepted' AND ((requester = ? AND addressee = ?) OR (requester = ? AND addressee = ?))",
        )
        .get(a, b, b, a);
    },
    // 公開範囲: public は誰でも、unlisted は共有リンクを知っている人、private は本人だけ
    canSee(viewer, ownerId, visibility, token, shareToken) {
      if (viewer && viewer.id === ownerId) return true;
      if (viewer && c.blocked(viewer.id, ownerId)) return false;
      if (visibility === "public") return true;
      if (visibility === "unlisted") return !!token && token === shareToken;
      return false;
    },
    count(user, metric, n = 1) {
      db.prepare(
        "INSERT INTO usage_counters VALUES(?, ?, ?, ?) ON CONFLICT(user, day, metric) DO UPDATE SET n = n + excluded.n",
      ).run(user ?? 0, day(), metric, n);
    },
    used(user, metric, since = day()) {
      return (
        db
          .prepare(
            "SELECT sum(n) n FROM usage_counters WHERE user = ? AND metric = ? AND day >= ?",
          )
          .get(user ?? 0, metric, since).n || 0
      );
    },
    setting(key, fallback) {
      const r = db.prepare("SELECT value FROM settings WHERE key = ?").get(key);
      return r ? JSON.parse(r.value) : fallback;
    },
    setSetting(key, value) {
      db.prepare(
        "INSERT INTO settings VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
      ).run(key, JSON.stringify(value));
    },
  };
  return c;
}

// 公開してよい利用者情報（メール等はそもそも持たない）
export function publicUser(u, level) {
  if (!u) return null;
  let avatar = null;
  try {
    avatar = u.avatar ? JSON.parse(u.avatar) : null;
  } catch {}
  return {
    name: u.name,
    display: u.display || u.name,
    country: u.country || null,
    avatar,
    bio: u.bio || "",
    guest: !!u.guest,
    level: level ?? undefined,
  };
}
