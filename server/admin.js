// 管理画面の API: 利用者・通報・採点（不正確認）・楽曲カタログと権利・大会・原価・KPI・監査ログ・ジョブ・エラー・バックアップ
import { ALGOS, CURRENT } from "../algos.js";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { id, fail, now, publicUser } from "./core.js";
import { USES } from "./commerce.js";
import { songInfo } from "./commerce.js";
import { DATA_DIR } from "./media.js";

export function admin(c, deps) {
  const { db } = c;
  function routes(r, wrap) {
    r.get(
      "/admin/overview",
      wrap((req) => {
        c.admin(req);
        return { kpi: deps.commerce.kpi(), costs: deps.commerce.costs() };
      }),
    );
    r.get(
      "/admin/users",
      wrap((req) => {
        c.admin(req);
        const q = "%" + String(req.query.q || "") + "%";
        return {
          users: db
            .prepare("SELECT id, name, display, country, role, plan, guest, banned, created FROM users WHERE name LIKE ? OR display LIKE ? ORDER BY created DESC LIMIT 100")
            .all(q, q),
        };
      }),
    );
    r.post(
      "/admin/users/:id/ban",
      wrap((req) => {
        const a = c.admin(req);
        const ban = req.body?.ban ? 1 : 0;
        const t = db.prepare("SELECT * FROM users WHERE id = ?").get(Number(req.params.id));
        if (!t) fail(404);
        if (t.role === "admin") fail(400, "管理者は停止できません");
        db.prepare("UPDATE users SET banned = ? WHERE id = ?").run(ban, t.id);
        if (ban) db.prepare("DELETE FROM sessions WHERE user = ?").run(t.id);
        c.audit(a.id, ban ? "admin.ban" : "admin.unban", t.id, { reason: req.body?.reason || null });
        return { ok: true };
      }),
    );
    r.get(
      "/admin/reports",
      wrap((req) => {
        c.admin(req);
        return {
          reports: db
            .prepare("SELECT r.*, u.name reporter_name FROM reports r JOIN users u ON u.id = r.reporter ORDER BY r.status = 'open' DESC, r.created DESC LIMIT 200")
            .all(),
        };
      }),
    );
    r.post(
      "/admin/reports/:id/resolve",
      wrap((req) => {
        const a = c.admin(req);
        const rep = db.prepare("SELECT * FROM reports WHERE id = ?").get(req.params.id);
        if (!rep) fail(404);
        const action = req.body?.action;
        if (!["dismiss", "hide", "ban"].includes(action)) fail(400);
        if (action === "hide") {
          const table = { score: "scores", media: "media" }[rep.target_type];
          if (table) db.prepare(`UPDATE ${table} SET hidden = 1 WHERE id = ?`).run(rep.target_id);
          if (rep.target_type === "duet") db.prepare("UPDATE duets SET visibility = 'private' WHERE id = ?").run(rep.target_id);
        }
        if (action === "ban" && rep.target_type === "user") {
          const t = c.byName(rep.target_id);
          if (t && t.role !== "admin") {
            db.prepare("UPDATE users SET banned = 1 WHERE id = ?").run(t.id);
            db.prepare("DELETE FROM sessions WHERE user = ?").run(t.id);
          }
        }
        db.prepare("UPDATE reports SET status = 'resolved', resolution = ?, resolved_by = ? WHERE id = ?").run(action, a.id, rep.id);
        c.audit(a.id, "admin.report." + action, rep.id, { target: rep.target_type + ":" + rep.target_id });
        return { ok: true };
      }),
    );
    r.get(
      "/admin/scores",
      wrap((req) => {
        c.admin(req);
        const flagged = req.query.flagged !== "0";
        return {
          scores: db
            .prepare(`SELECT s.*, u.name FROM scores s JOIN users u ON u.id = s.user ${flagged ? "WHERE s.flagged = 1" : ""} ORDER BY s.created DESC LIMIT 200`)
            .all()
            .map((s) => ({ ...deps.scores.shape(s), user: s.name, hidden: !!s.hidden, song: songInfo(s.song_key)?.title })),
        };
      }),
    );
    r.post(
      "/admin/scores/:id",
      wrap((req) => {
        const a = c.admin(req);
        const b = req.body || {};
        const s = db.prepare("SELECT * FROM scores WHERE id = ?").get(req.params.id);
        if (!s) fail(404);
        if ("hidden" in b) db.prepare("UPDATE scores SET hidden = ? WHERE id = ?").run(b.hidden ? 1 : 0, s.id);
        // 確認の結果、問題なしと判断したらランキングに戻す
        if (b.approve) db.prepare("UPDATE scores SET flagged = 0, flag_reason = ? WHERE id = ?").run("approved: " + (s.flag_reason || ""), s.id);
        c.audit(a.id, "admin.score", s.id, b);
        return { ok: true };
      }),
    );
    r.get(
      "/admin/catalog",
      wrap((req) => {
        c.admin(req);
        return {
          uses: USES,
          songs: db.prepare("SELECT * FROM catalog ORDER BY song_key").all().map((x) => ({ ...x, regions: JSON.parse(x.regions), permissions: JSON.parse(x.permissions) })),
        };
      }),
    );
    r.put(
      "/admin/catalog/:key",
      wrap((req) => {
        const a = c.admin(req);
        const old = db.prepare("SELECT * FROM catalog WHERE song_key = ?").get(req.params.key);
        if (!old) fail(404, "カタログにない曲です（音源・歌詞・採点データの権利が確認できたものだけ登録します）");
        const b = req.body || {};
        const regions = Array.isArray(b.regions) ? b.regions.map(String).filter((x) => x === "*" || /^[A-Z]{2}$/.test(x)) : JSON.parse(old.regions);
        const perms = b.permissions && typeof b.permissions === "object" ? Object.fromEntries(USES.map((u) => [u, b.permissions[u] === true])) : JSON.parse(old.permissions);
        const status = ["active", "suspended"].includes(b.status) ? b.status : old.status;
        const vf = b.valid_from === null ? null : Number(b.valid_from) || old.valid_from;
        const vt = b.valid_to === null ? null : Number(b.valid_to) || old.valid_to;
        const tier = ["free", "plus", "pro", "family"].includes(b.plan) ? b.plan : old.plan;
        db.prepare("UPDATE catalog SET rights_holder = ?, license = ?, regions = ?, permissions = ?, status = ?, valid_from = ?, valid_to = ?, plan = ?, updated = ? WHERE song_key = ?").run(
          String(b.rights_holder ?? old.rights_holder).slice(0, 200),
          String(b.license ?? old.license).slice(0, 80),
          JSON.stringify(regions),
          JSON.stringify(perms),
          status,
          vf,
          vt,
          tier,
          now(),
          old.song_key,
        );
        c.audit(a.id, "admin.catalog", old.song_key, { regions, status, vf, vt, plan: tier });
        return { ok: true };
      }),
    );
    r.post(
      "/admin/tournaments",
      wrap((req) => {
        const a = c.admin(req);
        const b = req.body || {};
        if (!songInfo(b.song_key)) fail(400, "曲を選んでください");
        const starts = Number(b.starts) || now(),
          ends = Number(b.ends) || now() + 7 * 864e5;
        if (ends <= starts) fail(400);
        const tid = id(8);
        db.prepare("INSERT INTO tournaments VALUES(?, ?, ?, ?, ?, ?, ?)").run(tid, String(b.title || "SINGLO カップ").slice(0, 60), b.song_key, ALGOS[b.algo] ? b.algo : CURRENT, starts, ends, a.id);
        c.audit(a.id, "admin.tournament", tid, b);
        return { id: tid };
      }),
    );
    r.get(
      "/admin/costs",
      wrap((req) => {
        c.admin(req);
        return deps.commerce.costs(req.query.from);
      }),
    );
    r.put(
      "/admin/costs",
      wrap((req) => {
        const a = c.admin(req);
        const clean = Object.fromEntries(Object.entries(req.body || {}).filter(([, v]) => Number.isFinite(v) && v >= 0));
        c.setSetting("costs", clean);
        c.audit(a.id, "admin.costs", null, clean);
        return deps.commerce.costs();
      }),
    );
    r.get(
      "/admin/audit",
      wrap((req) => {
        c.admin(req);
        return { audit: db.prepare("SELECT a.*, u.name actor_name FROM audit a LEFT JOIN users u ON u.id = a.actor ORDER BY a.id DESC LIMIT 300").all() };
      }),
    );
    r.get(
      "/admin/jobs",
      wrap((req) => {
        c.admin(req);
        return { jobs: db.prepare("SELECT * FROM jobs ORDER BY created DESC LIMIT 100").all().map(deps.jobs.view) };
      }),
    );
    r.get(
      "/admin/errors",
      wrap((req) => {
        c.admin(req);
        return { errors: db.prepare("SELECT * FROM errors ORDER BY id DESC LIMIT 200").all() };
      }),
    );
    // バックアップ: SQLite の一貫したコピーを data/backups に作る
    r.post(
      "/admin/backup",
      wrap((req) => {
        const a = c.admin(req);
        const file = backup(db);
        c.audit(a.id, "admin.backup", file);
        return { file };
      }),
    );
  }
  return { routes };
}

export function backup(db, dir = join(DATA_DIR, "backups")) {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, "singlo-" + new Date().toISOString().replace(/[:.]/g, "-") + ".sqlite");
  db.exec("VACUUM INTO '" + file.replace(/'/g, "''") + "'");
  return file;
}
