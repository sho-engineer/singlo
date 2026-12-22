// アカウント拡張・交流: ゲスト利用、プロフィール、フレンド、ブロック、プレイリスト、通報、同意、データの書き出しと削除
import { randomBytes } from "node:crypto";
import { rmSync } from "node:fs";
import { id, fail, now, VIS, COUNTRIES, publicUser } from "./core.js";
import { digest } from "../authcore.js";
import { levelOf } from "./game.js";

export const LEGAL = { terms: "2026-12-21", privacy: "2026-12-21" };
const AVATAR = {
  body: ["round", "tall", "chibi"],
  skin: ["#f6d7c3", "#e8b896", "#c68a62", "#8d5a3b"],
  hair: ["short", "bob", "long", "bun", "spiky"],
  hairColor: ["#1d1b2e", "#6b4a2f", "#c9a46b", "#b7a4ff", "#45f0c2"],
  outfit: ["tee", "hoodie", "jacket"],
  color: ["#45f0c2", "#b7a4ff", "#7657ff", "#ff9ec7", "#ffd27a"],
};
export function cleanAvatar(a) {
  if (!a || typeof a !== "object") return null;
  const out = {};
  for (const [k, list] of Object.entries(AVATAR)) out[k] = list.includes(a[k]) ? a[k] : list[0];
  return out;
}
const friendCode = () => randomBytes(5).toString("hex").toUpperCase();

export function social(c, deps) {
  const { db } = c;
  const levelFor = (uid) => levelOf(db.prepare("SELECT xp FROM game WHERE user = ?").get(uid)?.xp || 0);
  const ensureCode = (u) => {
    if (u.friend_code) return u.friend_code;
    const code = friendCode();
    db.prepare("UPDATE users SET friend_code = ? WHERE id = ?").run(code, u.id);
    return code;
  };
  const me = (u) => ({
    ...publicUser(u, levelFor(u.id)),
    friendCode: ensureCode(u),
    locale: u.locale || "ja",
    visibility: u.visibility,
    role: u.role,
    plan: deps.commerce.plan(u).id,
    consent: { version: u.consent_version, at: u.consent_at, required: LEGAL },
    needsConsent: u.consent_version !== LEGAL.terms + "/" + LEGAL.privacy,
  });

  function deleteUser(uid) {
    const files = db.prepare("SELECT path FROM media WHERE owner = ?").all(uid);
    for (const f of files) rmSync(f.path, { force: true });
    const tx = [
      "DELETE FROM sessions WHERE user = ?",
      "DELETE FROM friends WHERE requester = ? OR addressee = ?",
      "DELETE FROM blocks WHERE user = ? OR target = ?",
      "DELETE FROM playlists WHERE owner = ?",
      "DELETE FROM runs WHERE user = ?",
      "DELETE FROM scores WHERE user = ?",
      "DELETE FROM battles WHERE creator = ? OR opponent = ?",
      "DELETE FROM media WHERE owner = ?",
      "DELETE FROM duets WHERE owner_a = ?",
      "UPDATE duets SET part_b = NULL, owner_b = NULL WHERE owner_b = ?",
      "DELETE FROM reports WHERE reporter = ?",
      "DELETE FROM subscriptions WHERE user = ?",
      "DELETE FROM usage_counters WHERE user = ?",
      "DELETE FROM activity WHERE user = ?",
      "DELETE FROM jobs WHERE user = ?",
      "DELETE FROM game WHERE user = ?",
      "DELETE FROM missions WHERE user = ?",
      "DELETE FROM achievements WHERE user = ?",
      "DELETE FROM xp_log WHERE user = ?",
      "DELETE FROM guild_members WHERE user = ?",
      "DELETE FROM raid_hits WHERE user = ?",
      "DELETE FROM guest_claims WHERE guest = ?",
      "DELETE FROM profiles WHERE owner = ?",
      "DELETE FROM family_battles WHERE owner = ?",
      "UPDATE users SET family_owner = NULL WHERE family_owner = ?",
      "DELETE FROM users WHERE id = ?",
    ];
    db.exec("BEGIN");
    try {
      for (const sql of tx) {
        const n = (sql.match(/\?/g) || []).length;
        db.prepare(sql).run(...Array(n).fill(uid));
      }
      db.exec("COMMIT");
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }

  // 引き継がれなかったゲストは7日で消す
  function sweepGuests(t = now()) {
    const old = db.prepare("SELECT id FROM users WHERE guest = 1 AND created < ?").all(t - 7 * 864e5);
    old.forEach((x) => deleteUser(x.id));
    return old.length;
  }

  // 書き出し: この人について保存しているものをすべて JSON で返す
  function exportData(uid) {
    const all = (sql, ...a) => db.prepare(sql).all(...a);
    const u = db.prepare("SELECT id, name, display, country, avatar, bio, locale, role, plan, guest, visibility, consent_version, consent_at, created, data FROM users WHERE id = ?").get(uid);
    return {
      exported: new Date().toISOString(),
      note: "SINGLO が保存しているあなたのデータの全件です。パスワードはハッシュのため含みません。",
      user: { ...u, data: u?.data ? JSON.parse(u.data) : null },
      friends: all("SELECT * FROM friends WHERE requester = ? OR addressee = ?", uid, uid),
      blocks: all("SELECT * FROM blocks WHERE user = ?", uid),
      playlists: all("SELECT * FROM playlists WHERE owner = ?", uid),
      scores: all("SELECT * FROM scores WHERE user = ?", uid),
      battles: all("SELECT * FROM battles WHERE creator = ? OR opponent = ?", uid, uid),
      media: all("SELECT id, kind, song_key, processed, source, visibility, bytes, mime, created FROM media WHERE owner = ?", uid),
      duets: all("SELECT * FROM duets WHERE owner_a = ? OR owner_b = ?", uid, uid),
      reports: all("SELECT * FROM reports WHERE reporter = ?", uid),
      subscription: all("SELECT * FROM subscriptions WHERE user = ?", uid),
      usage: all("SELECT * FROM usage_counters WHERE user = ?", uid),
      game: all("SELECT * FROM game WHERE user = ?", uid),
      missions: all("SELECT * FROM missions WHERE user = ?", uid),
      achievements: all("SELECT * FROM achievements WHERE user = ?", uid),
      guild: all("SELECT * FROM guild_members WHERE user = ?", uid),
      profiles: all("SELECT * FROM profiles WHERE owner = ?", uid),
      familyBattles: all("SELECT * FROM family_battles WHERE owner = ?", uid),
    };
  }

  function friendsOf(u) {
    const rows = db
      .prepare(
        `SELECT f.*, a.name an, a.display ad, a.country ac, a.avatar aa, b.name bn, b.display bd, b.country bc, b.avatar ba
         FROM friends f JOIN users a ON a.id = f.requester JOIN users b ON b.id = f.addressee
         WHERE f.requester = ? OR f.addressee = ?`,
      )
      .all(u.id, u.id);
    const other = (r) =>
      r.requester === u.id
        ? publicUser({ name: r.bn, display: r.bd, country: r.bc, avatar: r.ba }, levelFor(r.addressee))
        : publicUser({ name: r.an, display: r.ad, country: r.ac, avatar: r.aa }, levelFor(r.requester));
    return {
      friends: rows.filter((r) => r.status === "accepted").map(other),
      incoming: rows.filter((r) => r.status === "pending" && r.addressee === u.id).map(other),
      outgoing: rows.filter((r) => r.status === "pending" && r.requester === u.id).map(other),
    };
  }

  function routes(r, wrap) {
    // ゲスト（登録せずに試す）: 名前もパスワードもなしで指定曲を歌える。採点は一時的に預かり、7日で消す
    r.post(
      "/guest",
      wrap((req, res) => {
        c.limit("guest:" + req.ip, 30, 3600);
        if (c.access.member(c.user(req))) fail(400, "すでにログインしています");
        sweepGuests();
        let name;
        do name = "guest-" + randomBytes(4).toString("hex");
        while (c.byName(name));
        const salt = randomBytes(16);
        const { lastInsertRowid } = db
          .prepare("INSERT INTO users(name, salt, hash, created, guest, visibility) VALUES(?, ?, ?, ?, 1, 'private')")
          .run(name, salt, randomBytes(64), now());
        c.session(req, res, Number(lastInsertRowid));
        c.audit(Number(lastInsertRowid), "user.guest");
        return { user: { name, guest: true } };
      }),
    );
    // 登録・ログインの直前に受け取る引き継ぎ用の合言葉（1回だけ・1日有効）。採点結果の数も返す
    r.post(
      "/guest/ticket",
      wrap((req) => {
        const u = c.need(req);
        if (!u.guest) fail(400, "ゲストではありません");
        const token = id(24);
        db.prepare("DELETE FROM guest_claims WHERE guest = ? OR expires < ?").run(u.id, now());
        db.prepare("INSERT INTO guest_claims VALUES(?, ?, ?)").run(digest(token), u.id, now() + 864e5);
        return { ticket: token, scores: db.prepare("SELECT count(*) n FROM scores WHERE user = ?").get(u.id).n };
      }),
    );
    // ログイン後: 本人が同意したときだけ採点結果を移す。同意しなければ消す。どちらでもゲストの記録は残さない
    r.post(
      "/guest/claim",
      wrap((req) => {
        const u = c.access.login(req);
        if (typeof req.body?.consent !== "boolean") fail(400, "引き継ぐかどうかを選んでください");
        const key = digest(String(req.body.ticket || ""));
        const row = db.prepare("SELECT * FROM guest_claims WHERE token = ? AND expires > ?").get(key, now());
        if (!row) fail(404, "引き継ぎの期限が切れたか、すでに使われています");
        db.prepare("DELETE FROM guest_claims WHERE token = ?").run(key);
        const g = db.prepare("SELECT * FROM users WHERE id = ? AND guest = 1").get(row.guest);
        let moved = 0;
        if (g && req.body.consent) {
          const list = db.prepare("SELECT * FROM scores WHERE user = ? ORDER BY created").all(g.id);
          for (const s of list) {
            // ランキングには出さない（非公開で移す。公開は本人が選ぶ）
            db.prepare("UPDATE scores SET user = ?, visibility = 'private', country = ? WHERE id = ?").run(u.id, u.country || null, s.id);
            deps.award?.(u, { ...s, items: JSON.parse(s.items).items });
            moved++;
          }
        }
        if (g) deleteUser(g.id);
        c.audit(u.id, "guest.claim", null, { consent: req.body.consent, moved });
        return { moved };
      }),
    );
    r.get("/me", wrap((req) => ({ me: c.user(req) ? me(c.user(req)) : null })));
    r.put(
      "/me/profile",
      wrap((req) => {
        const u = c.access.need(req, "friends");
        const b = req.body || {};
        const display = b.display == null ? u.display : String(b.display).trim().slice(0, 24) || null;
        const country = b.country == null ? u.country : COUNTRIES.includes(b.country) ? b.country : null;
        const avatar = b.avatar == null ? u.avatar : JSON.stringify(cleanAvatar(b.avatar));
        const bio = b.bio == null ? u.bio : String(b.bio).slice(0, 160);
        const locale = ["ja", "en"].includes(b.locale) ? b.locale : u.locale;
        const visibility = VIS.includes(b.visibility) ? b.visibility : u.visibility;
        db.prepare("UPDATE users SET display = ?, country = ?, avatar = ?, bio = ?, locale = ?, visibility = ? WHERE id = ?").run(
          display,
          country,
          avatar,
          bio,
          locale,
          visibility,
          u.id,
        );
        return { me: me(db.prepare("SELECT * FROM users WHERE id = ?").get(u.id)) };
      }),
    );
    r.post(
      "/me/consent",
      wrap((req) => {
        const u = c.need(req);
        if (req.body?.terms !== LEGAL.terms || req.body?.privacy !== LEGAL.privacy) fail(400, "最新の規約に同意してください");
        db.prepare("UPDATE users SET consent_version = ?, consent_at = ? WHERE id = ?").run(LEGAL.terms + "/" + LEGAL.privacy, now(), u.id);
        c.audit(u.id, "user.consent", null, LEGAL);
        return { ok: true };
      }),
    );
    r.get("/legal", wrap(() => LEGAL));
    r.get(
      "/users/:name",
      wrap((req) => {
        const viewer = c.user(req);
        const u = c.byName(req.params.name);
        if (!u || u.banned) fail(404);
        if (viewer && c.blocked(viewer.id, u.id)) fail(404);
        const self = viewer?.id === u.id,
          friend = viewer && c.friends(viewer.id, u.id);
        if (!self && u.visibility === "private" && !friend) return { user: { name: u.name, private: true } };
        const scoresVis = self ? "('public','unlisted','private')" : friend ? "('public','unlisted')" : "('public')";
        const best = db
          .prepare(
            `SELECT song_key, max(total) total FROM scores WHERE user = ? AND flagged = 0 AND hidden = 0 AND visibility IN ${scoresVis} GROUP BY song_key ORDER BY total DESC LIMIT 10`,
          )
          .all(u.id);
        const badges = db.prepare("SELECT code FROM achievements WHERE user = ?").all(u.id).map((a) => a.code);
        return { user: { ...publicUser(u, levelFor(u.id)), best, badges, friend: !!friend, self } };
      }),
    );
    // フレンド
    r.get("/friends", wrap((req) => ({ ...friendsOf(c.access.need(req, "friends")), code: ensureCode(c.access.need(req, "friends")) })));
    r.post(
      "/friends/request",
      wrap((req) => {
        const u = c.access.need(req, "friends");
        c.limit("friend:" + u.id, 20, 3600);
        const code = String(req.body?.code || "").trim().toUpperCase();
        const t = code
          ? db.prepare("SELECT * FROM users WHERE friend_code = ?").get(code)
          : c.byName(req.body?.name);
        // ブロック関係や存在の有無を区別させない（相手を特定させない）
        if (!t || t.banned || t.id === u.id || c.blocked(u.id, t.id)) fail(404, "相手が見つかりません");
        const back = db.prepare("SELECT * FROM friends WHERE requester = ? AND addressee = ?").get(t.id, u.id);
        if (back) {
          db.prepare("UPDATE friends SET status = 'accepted' WHERE requester = ? AND addressee = ?").run(t.id, u.id);
        } else {
          db.prepare("INSERT OR IGNORE INTO friends VALUES(?, ?, 'pending', ?)").run(u.id, t.id, now());
        }
        return friendsOf(u);
      }),
    );
    r.post(
      "/friends/accept",
      wrap((req) => {
        const u = c.access.need(req, "friends");
        const t = c.byName(req.body?.name);
        if (!t) fail(404);
        const ch = db.prepare("UPDATE friends SET status = 'accepted' WHERE requester = ? AND addressee = ? AND status = 'pending'").run(t.id, u.id).changes;
        if (!ch) fail(404);
        return friendsOf(u);
      }),
    );
    r.post(
      "/friends/remove",
      wrap((req) => {
        const u = c.access.need(req, "friends");
        const t = c.byName(req.body?.name);
        if (t) db.prepare("DELETE FROM friends WHERE (requester = ? AND addressee = ?) OR (requester = ? AND addressee = ?)").run(u.id, t.id, t.id, u.id);
        return friendsOf(u);
      }),
    );
    // ブロック: フレンドを解除し、ランキング・プロフィール・対戦・デュエットで互いに見えなくする
    r.get(
      "/blocks",
      wrap((req) => ({
        blocks: db.prepare("SELECT users.name FROM blocks JOIN users ON users.id = blocks.target WHERE blocks.user = ?").all(c.access.need(req, "friends").id).map((x) => x.name),
      })),
    );
    r.post(
      "/blocks",
      wrap((req) => {
        const u = c.access.need(req, "friends");
        const t = c.byName(req.body?.name);
        if (!t || t.id === u.id) fail(404);
        db.prepare("INSERT OR IGNORE INTO blocks VALUES(?, ?, ?)").run(u.id, t.id, now());
        db.prepare("DELETE FROM friends WHERE (requester = ? AND addressee = ?) OR (requester = ? AND addressee = ?)").run(u.id, t.id, t.id, u.id);
        return { ok: true };
      }),
    );
    r.delete(
      "/blocks/:name",
      wrap((req) => {
        const u = c.access.need(req, "friends");
        const t = c.byName(req.params.name);
        if (t) db.prepare("DELETE FROM blocks WHERE user = ? AND target = ?").run(u.id, t.id);
        return { ok: true };
      }),
    );
    // プレイリスト（クラウド保存・公開範囲つき）
    r.get(
      "/playlists",
      wrap((req) => ({
        playlists: db
          .prepare("SELECT * FROM playlists WHERE owner = ? ORDER BY updated DESC")
          .all(c.access.need(req, "library").id)
          .map((p) => ({ ...p, songs: JSON.parse(p.songs) })),
      })),
    );
    r.put(
      "/playlists/:id",
      wrap((req) => {
        const u = c.access.need(req, "library");
        const b = req.body || {};
        const name = String(b.name || "").trim().slice(0, 40);
        if (!name) fail(400, "名前を入れてください");
        const list = Array.isArray(b.songs) ? b.songs.filter((k) => typeof k === "string" && k.length < 120).slice(0, 200) : [];
        const vis = VIS.includes(b.visibility) ? b.visibility : "private";
        if (!/^[\w-]{6,40}$/.test(req.params.id)) fail(400);
        const old = db.prepare("SELECT * FROM playlists WHERE id = ?").get(req.params.id);
        if (old && old.owner !== u.id) fail(403);
        const token = old?.share_token || id(10);
        db.prepare(
          "INSERT INTO playlists VALUES(?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, songs = excluded.songs, visibility = excluded.visibility, updated = excluded.updated",
        ).run(req.params.id, u.id, name, JSON.stringify(list), vis, token, now());
        return { id: req.params.id, share_token: token };
      }),
    );
    r.delete(
      "/playlists/:id",
      wrap((req) => {
        db.prepare("DELETE FROM playlists WHERE id = ? AND owner = ?").run(req.params.id, c.access.need(req, "library").id);
        return { ok: true };
      }),
    );
    r.get(
      "/playlists/shared/:token",
      wrap((req) => {
        const p = db.prepare("SELECT * FROM playlists WHERE share_token = ?").get(req.params.token);
        if (!p || !c.canSee(c.user(req), p.owner, p.visibility, req.params.token, p.share_token)) fail(404);
        return { name: p.name, songs: JSON.parse(p.songs) };
      }),
    );
    // 通報
    r.post(
      "/reports",
      wrap((req) => {
        const u = c.access.login(req);
        c.limit("report:" + u.id, 10, 3600);
        const type = req.body?.target_type;
        if (!["user", "score", "media", "duet", "guild"].includes(type)) fail(400);
        const reason = String(req.body?.reason || "").trim().slice(0, 500);
        if (!reason) fail(400, "理由を書いてください");
        const rid = id(8);
        db.prepare("INSERT INTO reports(id, reporter, target_type, target_id, reason, created) VALUES(?, ?, ?, ?, ?, ?)").run(
          rid,
          u.id,
          type,
          String(req.body.target_id).slice(0, 80),
          reason,
          now(),
        );
        return { id: rid };
      }),
    );
    // データの書き出し・退会（すべて削除）
    r.get(
      "/me/export",
      wrap((req, res) => {
        const u = c.need(req);
        c.audit(u.id, "user.export");
        res.setHeader("Content-Disposition", 'attachment; filename="singlo-export.json"');
        return exportData(u.id);
      }),
    );
    r.delete(
      "/me",
      wrap((req, res) => {
        const u = c.need(req);
        if (req.body?.confirm !== u.name) fail(400, "確認のためユーザー名を入力してください");
        c.audit(u.id, "user.delete", u.id);
        deleteUser(u.id);
        res.setHeader("Set-Cookie", "singlo_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0");
        return { ok: true };
      }),
    );
    // ファミリー: Family プランの持ち主が最大5人を招待
    r.post(
      "/family/add",
      wrap((req) => {
        const u = c.access.need(req, "profiles");
        const t = c.byName(req.body?.name);
        if (!t || t.id === u.id || !c.friends(u.id, t.id)) fail(404, "フレンドの中から選んでください");
        const n = db.prepare("SELECT count(*) n FROM users WHERE family_owner = ?").get(u.id).n;
        const max = deps.commerce.plan(u).limits.family;
        if (deps.commerce.ownPlan(u.id) !== "family") fail(402, "Family プランの契約者だけが招待できます");
        if (n + 1 >= max) fail(409, `ファミリーは${max}人までです`);
        db.prepare("UPDATE users SET family_owner = ? WHERE id = ?").run(u.id, t.id);
        return { members: db.prepare("SELECT name FROM users WHERE family_owner = ?").all(u.id).map((x) => x.name) };
      }),
    );
  }
  return { routes, deleteUser, sweepGuests, exportData, me };
}
