// Family プラン: 1つのアカウントの中の複数プロフィール、家族対戦、プロフィール別の成長。
// 点数はサーバーが受け付けた採点（scores）だけを使う。本人（プロフィールなし）も1人として数える。
import { songInfo } from "./commerce.js";
import { cleanAvatar } from "./social.js";
import { CURRENT } from "../algos.js";
import { id, fail, now, publicUser } from "./core.js";

export function family(c, deps) {
  const { db } = c;
  const list = (uid) => db.prepare("SELECT id, name, avatar, created FROM profiles WHERE owner = ? ORDER BY created").all(uid).map((p) => ({ ...p, avatar: p.avatar ? JSON.parse(p.avatar) : null }));
  const people = (u) => [{ id: null, name: publicUser(u).display, self: true }, ...list(u.id)];
  const linked = (uid) => db.prepare("SELECT name, display FROM users WHERE family_owner = ?").all(uid).map((x) => ({ name: x.name, display: x.display || x.name }));

  function battle(b, u) {
    const standings = people(u)
      .map((p) => {
        const s = db
          .prepare("SELECT max(total) best, count(*) n FROM scores WHERE user = ? AND profile IS ? AND song_key = ? AND algo = ? AND flagged = 0 AND created BETWEEN ? AND ?")
          .get(u.id, p.id, b.song_key, b.algo, b.created, b.ends);
        return { ...p, best: s.best, runs: s.n };
      })
      .sort((x, y) => (y.best ?? -1) - (x.best ?? -1));
    return { id: b.id, song_key: b.song_key, song: songInfo(b.song_key)?.title, created: b.created, ends: b.ends, open: b.ends > now(), standings };
  }
  function routes(r, wrap) {
    r.get(
      "/family",
      wrap((req) => {
        const u = c.access.need(req, "profiles");
        return { max: deps.commerce.plan(u).limits.family, people: people(u), linked: linked(u.id) };
      }),
    );
    r.post(
      "/family/profiles",
      wrap((req) => {
        const u = c.access.need(req, "profiles");
        const name = String(req.body?.name || "").trim().slice(0, 16);
        if (!name) fail(400, "名前を入れてください");
        const max = deps.commerce.plan(u).limits.family;
        if (1 + list(u.id).length + linked(u.id).length >= max) fail(409, `本人を含めて${max}人までです`);
        const p = id(8);
        db.prepare("INSERT INTO profiles VALUES(?, ?, ?, ?, ?)").run(p, u.id, name, req.body?.avatar ? JSON.stringify(cleanAvatar(req.body.avatar)) : null, now());
        return { id: p, people: people(u) };
      }),
    );
    r.delete(
      "/family/profiles/:id",
      wrap((req) => {
        // プランを下げた後でも、自分のデータは消せる
        const u = c.access.login(req);
        const ch = db.prepare("DELETE FROM profiles WHERE id = ? AND owner = ?").run(req.params.id, u.id).changes;
        if (!ch) fail(404);
        const gone = db.prepare("DELETE FROM scores WHERE user = ? AND profile = ?").run(u.id, req.params.id).changes;
        return { deletedScores: gone, people: people(u) };
      }),
    );
    // プロフィール別の成長: 最初と直近（最大5回ずつ）の平均、週ごとの平均
    r.get(
      "/family/growth",
      wrap((req) => {
        const u = c.access.need(req, "familyGrowth");
        const avg = (a) => (a.length ? a.reduce((s, x) => s + x.total, 0) / a.length : null);
        return {
          growth: people(u).map((p) => {
            const rows = db.prepare("SELECT total, week FROM scores WHERE user = ? AND profile IS ? AND algo = ? AND flagged = 0 ORDER BY created").all(u.id, p.id, CURRENT);
            const k = Math.min(5, Math.floor(rows.length / 2));
            const weeks = {};
            for (const x of rows) (weeks[x.week] ||= []).push(x);
            return {
              ...p,
              runs: rows.length,
              before: k ? avg(rows.slice(0, k)) : null,
              after: k ? avg(rows.slice(-k)) : null,
              best: rows.length ? Math.max(...rows.map((x) => x.total)) : null,
              weeks: Object.entries(weeks).slice(-8).map(([w, a]) => ({ week: w, runs: a.length, average: avg(a) })),
            };
          }),
        };
      }),
    );
    r.post(
      "/family/battles",
      wrap((req) => {
        const u = c.access.need(req, "familyBattle");
        const key = String(req.body?.song_key);
        if (!songInfo(key)) fail(400, "曲を選んでください");
        c.access.song(req, key);
        const b = id(8);
        db.prepare("INSERT INTO family_battles VALUES(?, ?, ?, ?, ?, ?)").run(b, u.id, key, CURRENT, now(), now() + 864e5);
        return battle(db.prepare("SELECT * FROM family_battles WHERE id = ?").get(b), u);
      }),
    );
    r.get(
      "/family/battles",
      wrap((req) => {
        const u = c.access.need(req, "familyBattle");
        return { battles: db.prepare("SELECT * FROM family_battles WHERE owner = ? ORDER BY created DESC LIMIT 20").all(u.id).map((b) => battle(b, u)) };
      }),
    );
  }
  return { routes };
}
