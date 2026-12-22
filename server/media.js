// 録音の保存と共有、非同期デュエット。
// 録音は「原音（raw）」と「加工後（processed：エコー・補正など）」を区別して保存する。
import { mkdirSync, writeFileSync, rmSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { id, fail, now, VIS } from "./core.js";
import { songInfo } from "./commerce.js";

const MIME = ["audio/wav", "audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg"];
export { DATA_DIR } from "./env.js";
import { DATA_DIR } from "./env.js";

export function media(c, deps) {
  const { db } = c;
  const dir = join(DATA_DIR, "uploads");
  mkdirSync(dir, { recursive: true });
  const view = (m) => ({
    id: m.id,
    kind: m.kind,
    song_key: m.song_key,
    processed: !!m.processed,
    source: m.source,
    visibility: m.visibility,
    share_token: m.share_token,
    bytes: m.bytes,
    mime: m.mime,
    created: m.created,
    url: "/api/v1/media/" + m.id + "/audio" + (m.visibility === "unlisted" ? "?token=" + m.share_token : ""),
  });

  function duet(d, viewer) {
    const name = (uid) => uid && db.prepare("SELECT name, display FROM users WHERE id = ?").get(uid);
    const part = (mid) => {
      const m = mid && db.prepare("SELECT * FROM media WHERE id = ?").get(mid);
      return m && !m.hidden ? { id: m.id, url: "/api/v1/media/" + m.id + "/audio?duet=" + d.share_token } : null;
    };
    return {
      id: d.id,
      token: d.share_token,
      song_key: d.song_key,
      song: songInfo(d.song_key)?.title,
      visibility: d.visibility,
      a: { user: name(d.owner_a), part: part(d.part_a) },
      b: d.part_b ? { user: name(d.owner_b), part: part(d.part_b) } : null,
      complete: !!d.part_b,
      mine: !!viewer && (viewer.id === d.owner_a || viewer.id === d.owner_b),
      created: d.created,
    };
  }

  function routes(r, wrap, raw) {
    r.post(
      "/media",
      raw,
      wrap((req) => {
        const u = c.need(req);
        if (u.guest) fail(403, "録音の保存はアカウント登録後に使えます");
        deps.commerce.quota(u, "upload", "uploadsPerDay");
        const mime = String(req.headers["content-type"] || "").split(";")[0];
        if (!MIME.includes(mime)) fail(415, "対応していない音声形式です");
        const body = req.body;
        if (!Buffer.isBuffer(body) || body.length < 100) fail(400, "音声が空です");
        const key = String(req.headers["x-song"] || "");
        if (!songInfo(key) && !/^u:[\w-]{4,40}$/.test(key)) fail(400, "曲が不明です");
        const plan = deps.commerce.plan(u);
        const used = db.prepare("SELECT coalesce(sum(bytes),0) b FROM media WHERE owner = ?").get(u.id).b;
        if (used + body.length > plan.limits.storageMB * 1e6) fail(402, "保存容量の上限です。古い録音を消すかプランを上げてください");
        const kind = ["recording", "duet"].includes(req.headers["x-kind"]) ? req.headers["x-kind"] : "recording";
        const processed = req.headers["x-processed"] === "1" ? 1 : 0;
        const source = String(req.headers["x-source"] || "").slice(0, 40) || null;
        const vis = VIS.includes(req.headers["x-visibility"]) ? req.headers["x-visibility"] : "private";
        const mid = id(10);
        const path = join(dir, mid);
        writeFileSync(path, body);
        db.prepare("INSERT INTO media VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)").run(
          mid,
          u.id,
          kind,
          key,
          processed,
          source,
          vis,
          id(10),
          path,
          body.length,
          mime,
          now(),
        );
        c.count(u.id, "upload");
        return view(db.prepare("SELECT * FROM media WHERE id = ?").get(mid));
      }),
    );
    r.get(
      "/media",
      wrap((req) => ({
        media: db.prepare("SELECT * FROM media WHERE owner = ? ORDER BY created DESC").all(c.need(req).id).map(view),
      })),
    );
    r.put(
      "/media/:id",
      wrap((req) => {
        const u = c.need(req);
        if (!VIS.includes(req.body?.visibility)) fail(400);
        const ch = db.prepare("UPDATE media SET visibility = ? WHERE id = ? AND owner = ?").run(req.body.visibility, req.params.id, u.id).changes;
        if (!ch) fail(404);
        return view(db.prepare("SELECT * FROM media WHERE id = ?").get(req.params.id));
      }),
    );
    r.delete(
      "/media/:id",
      wrap((req) => {
        const u = c.need(req);
        const m = db.prepare("SELECT * FROM media WHERE id = ? AND owner = ?").get(req.params.id, u.id);
        if (!m) fail(404);
        if (db.prepare("SELECT 1 FROM duets WHERE part_a = ? OR part_b = ?").get(m.id, m.id))
          db.prepare("UPDATE duets SET part_b = NULL, owner_b = NULL WHERE part_b = ?").run(m.id);
        db.prepare("DELETE FROM duets WHERE part_a = ?").run(m.id);
        rmSync(m.path, { force: true });
        db.prepare("DELETE FROM media WHERE id = ?").run(m.id);
        return { ok: true };
      }),
    );
    // 音声の配信: 本人・公開・共有リンク・そのデュエットの参加者/リンク所持者だけ
    r.get("/media/:id/audio", (req, res, next) => {
      try {
        const m = db.prepare("SELECT * FROM media WHERE id = ?").get(req.params.id);
        const viewer = c.user(req);
        let ok = m && !m.hidden && c.canSee(viewer, m.owner, m.visibility, req.query.token, m.share_token);
        if (m && !ok && req.query.duet) {
          const d = db.prepare("SELECT * FROM duets WHERE share_token = ? AND (part_a = ? OR part_b = ?)").get(String(req.query.duet), m.id, m.id);
          ok = !!d && !m.hidden && !(viewer && c.blocked(viewer.id, m.owner));
        }
        if (!ok) return res.status(404).end();
        c.count(m.owner, "egress_bytes", statSync(m.path).size);
        res.setHeader("Cache-Control", "private, max-age=300");
        res.type(m.mime).sendFile(m.path);
      } catch (e) {
        next(e);
      }
    });
    // デュエット: A が自分のパートを録って募集 → B がそれを聴きながら残りを録って合わせる
    r.post(
      "/duets",
      wrap((req) => {
        const u = c.need(req);
        const m = db.prepare("SELECT * FROM media WHERE id = ? AND owner = ?").get(String(req.body?.part_a), u.id);
        if (!m) fail(404, "自分の録音を選んでください");
        if (!songInfo(m.song_key) || !deps.commerce.playable(m.song_key, u.country || "JP", "duet")) fail(403, "この曲はデュエットに使えません");
        const vis = ["public", "unlisted"].includes(req.body?.visibility) ? req.body.visibility : "unlisted";
        const d = { id: id(8), token: id(10) };
        db.prepare("INSERT INTO duets VALUES(?, ?, ?, NULL, ?, NULL, ?, ?, ?)").run(d.id, m.song_key, m.id, u.id, vis, d.token, now());
        return duet(db.prepare("SELECT * FROM duets WHERE id = ?").get(d.id), u);
      }),
    );
    r.get(
      "/duets",
      wrap((req) => {
        const u = c.user(req);
        const mine = u ? db.prepare("SELECT * FROM duets WHERE owner_a = ? OR owner_b = ? ORDER BY created DESC").all(u.id, u.id) : [];
        const open = db
          .prepare("SELECT d.* FROM duets d JOIN users u ON u.id = d.owner_a WHERE d.visibility = 'public' AND d.part_b IS NULL AND u.banned = 0 ORDER BY d.created DESC LIMIT 30")
          .all()
          .filter((d) => !u || (d.owner_a !== u.id && !c.blocked(u.id, d.owner_a)));
        return { mine: mine.map((d) => duet(d, u)), open: open.map((d) => duet(d, u)) };
      }),
    );
    r.get(
      "/duets/:token",
      wrap((req) => {
        const d = db.prepare("SELECT * FROM duets WHERE share_token = ?").get(req.params.token);
        const u = c.user(req);
        if (!d || (u && (c.blocked(u.id, d.owner_a) || (d.owner_b && c.blocked(u.id, d.owner_b))))) fail(404);
        return duet(d, u);
      }),
    );
    r.post(
      "/duets/:token/join",
      wrap((req) => {
        const u = c.need(req);
        const d = db.prepare("SELECT * FROM duets WHERE share_token = ?").get(req.params.token);
        if (!d || c.blocked(u.id, d.owner_a)) fail(404);
        if (d.owner_a === u.id) fail(400, "自分の募集には参加できません");
        const m = db.prepare("SELECT * FROM media WHERE id = ? AND owner = ?").get(String(req.body?.part_b), u.id);
        if (!m || m.song_key !== d.song_key) fail(400, "同じ曲の自分の録音を選んでください");
        const ch = db.prepare("UPDATE duets SET part_b = ?, owner_b = ? WHERE id = ? AND part_b IS NULL").run(m.id, u.id, d.id).changes;
        if (!ch) fail(409, "すでに相手が決まっています");
        deps.game.achieve(u.id, "duet");
        deps.game.achieve(d.owner_a, "duet");
        return duet(db.prepare("SELECT * FROM duets WHERE id = ?").get(d.id), u);
      }),
    );
  }
  return { routes, view };
}
