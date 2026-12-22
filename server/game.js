// Vocal Adventure: 経験値・レベル・能力値・ミッション・実績・ギルドレイドは、
// サーバーが検算して受け付けた「実際の採点結果」からだけ増える（ボタン連打や自己申告では増えない）。
import { day, week, id, fail, now } from "./core.js";
import { ALGOS } from "../algos.js";

export const levelOf = (xp) => Math.floor(Math.sqrt(xp / 50)) + 1; // 50, 200, 450 … で次のレベル
export const xpFor = (level) => 50 * (level - 1) ** 2;
export const OUTFITS = [
  { id: "cap-mint", name: "ミントキャップ", price: 0 },
  { id: "hoodie-lav", name: "ラベンダーパーカー", price: 120 },
  { id: "headset", name: "スタジオヘッドセット", price: 200 },
  { id: "jacket-navy", name: "ネイビージャケット", price: 320 },
  { id: "star-pin", name: "スターピン", price: 80 },
];
export const MISSIONS = [
  { code: "sing2", label: "2曲歌う", goal: 2 },
  { code: "pitch80", label: "音程点を満点の80%以上にする", goal: 1 },
  { code: "longtone", label: "ロングトーンを満点の70%以上にする", goal: 1 },
  { code: "voice60", label: "合計60秒以上声を出す", goal: 60 },
];
export const ACHIEVEMENTS = {
  first: "はじめての採点",
  ten: "10曲歌った",
  ninety: "90点の壁を越えた",
  streak7: "7日連続で練習",
  duet: "はじめてのデュエット",
  battle: "対戦に勝った",
  guild: "ギルドに参加",
};
// 難易度: 判定の幅（画面の PERFECT など）が変わる。難しいほど経験値を多く得る。採点そのものは難易度で変えない
const DIFF = { easy: 0.85, normal: 1, hard: 1.2 };

export function game(c) {
  const { db } = c;
  const row = (u) => {
    db.prepare("INSERT OR IGNORE INTO game(user) VALUES(?)").run(u);
    return db.prepare("SELECT * FROM game WHERE user = ?").get(u);
  };
  const achieve = (u, code) =>
    db
      .prepare("INSERT OR IGNORE INTO achievements VALUES(?, ?, ?)")
      .run(u, code, now()).changes > 0;
  const mission = (u, code, add, goal) => {
    db.prepare(
      "INSERT INTO missions(user, day, code, progress) VALUES(?, ?, ?, ?) ON CONFLICT(user, day, code) DO UPDATE SET progress = progress + excluded.progress",
    ).run(u, day(), code, add);
    db.prepare(
      "UPDATE missions SET done = 1 WHERE user = ? AND day = ? AND code = ? AND progress >= ?",
    ).run(u, day(), code, goal);
  };

  // 受け付けた採点1件から進行を計算する（同じ採点で二重に増えない）
  function award(user, score) {
    if (score.flagged) return { xp: 0, reason: "flagged" };
    const g = row(user.id);
    const algo = ALGOS[score.algo];
    const ratio = (i) =>
      score.items[i] == null ? null : score.items[i] / algo.max[i];
    // 声を出した時間（最大60秒分）×点数。練習モードは半分。難易度で増減。
    const base =
      score.total * Math.min(1, score.voiced / 60) * (score.mode === "practice" ? 0.5 : 1);
    const xp = Math.round(base * (DIFF[g.difficulty] || 1));
    const added = db
      .prepare("INSERT OR IGNORE INTO xp_log VALUES(?, ?, ?, ?)")
      .run(score.id, user.id, xp, now()).changes;
    if (!added) return { xp: 0, reason: "duplicate" };
    const stats = JSON.parse(g.stats || "{}");
    // 能力値: 項目ごとの割合の移動平均（実測値そのもの）
    algo.items.forEach((name, i) => {
      const r = ratio(i);
      if (r == null) return;
      stats[name] = stats[name] == null ? r : stats[name] * 0.8 + r * 0.2;
    });
    const today = day(),
      yesterday = day(now() - 864e5);
    const streak =
      g.last_day === today ? g.streak : g.last_day === yesterday ? g.streak + 1 : 1;
    db.prepare(
      "UPDATE game SET xp = xp + ?, coins = coins + ?, stats = ?, streak = ?, last_day = ? WHERE user = ?",
    ).run(xp, Math.round(xp / 5), JSON.stringify(stats), streak, today, user.id);
    // デイリーミッション
    mission(user.id, "sing2", 1, 2);
    mission(user.id, "voice60", score.voiced, 60);
    const pi = algo.items.indexOf(algo.items.includes("pitch") ? "pitch" : "accuracy");
    if (ratio(pi) >= 0.8) mission(user.id, "pitch80", 1, 1);
    const li = algo.items.indexOf(algo.items.includes("longtone") ? "longtone" : "sustain");
    if (ratio(li) >= 0.7) mission(user.id, "longtone", 1, 1);
    // 実績
    const got = [];
    const songs = db.prepare("SELECT count(*) n FROM xp_log WHERE user = ?").get(user.id).n;
    if (achieve(user.id, "first")) got.push("first");
    if (songs >= 10 && achieve(user.id, "ten")) got.push("ten");
    if (score.total >= 90 && achieve(user.id, "ninety")) got.push("ninety");
    if (streak >= 7 && achieve(user.id, "streak7")) got.push("streak7");
    // ギルドレイド: 今週のボスに与えるダメージ＝獲得経験値
    const m = db.prepare("SELECT guild FROM guild_members WHERE user = ?").get(user.id);
    if (m)
      db.prepare("INSERT OR IGNORE INTO raid_hits VALUES(?, ?, ?, ?, ?, ?)").run(
        m.guild,
        week(),
        user.id,
        score.id,
        xp,
        now(),
      );
    return { xp, achievements: got };
  }

  function state(u) {
    const g = row(u.id);
    const today = db
      .prepare("SELECT code, progress, done FROM missions WHERE user = ? AND day = ?")
      .all(u.id, day());
    const level = levelOf(g.xp);
    return {
      xp: g.xp,
      level,
      next: xpFor(level + 1),
      current: xpFor(level),
      coins: g.coins,
      outfit: g.outfit,
      owned: JSON.parse(g.owned),
      stats: JSON.parse(g.stats || "{}"),
      difficulty: g.difficulty,
      streak: g.streak,
      missions: MISSIONS.map((m) => {
        const r = today.find((x) => x.code === m.code);
        return { ...m, progress: r?.progress || 0, done: !!r?.done };
      }),
      achievements: db
        .prepare("SELECT code, at FROM achievements WHERE user = ? ORDER BY at")
        .all(u.id)
        .map((a) => ({ ...a, label: ACHIEVEMENTS[a.code] })),
      outfits: OUTFITS,
    };
  }

  function routes(r, wrap) {
    r.get("/game", wrap((req) => state(c.access.need(req, "rpg"))));
    r.post(
      "/game/outfit",
      wrap((req) => {
        const u = c.access.need(req, "rpg");
        const item = OUTFITS.find((o) => o.id === req.body?.item);
        if (!item) fail(400, "その衣装はありません");
        const g = row(u.id),
          owned = JSON.parse(g.owned);
        if (!owned.includes(item.id)) {
          if (g.coins < item.price) fail(402, "コインが足りません（歌うとたまります）");
          owned.push(item.id);
          db.prepare("UPDATE game SET coins = coins - ?, owned = ? WHERE user = ?").run(
            item.price,
            JSON.stringify(owned),
            u.id,
          );
        }
        db.prepare("UPDATE game SET outfit = ? WHERE user = ?").run(item.id, u.id);
        return state(u);
      }),
    );
    r.put(
      "/game/difficulty",
      wrap((req) => {
        const u = c.access.need(req, "rpg");
        if (!DIFF[req.body?.difficulty]) fail(400);
        row(u.id);
        db.prepare("UPDATE game SET difficulty = ? WHERE user = ?").run(req.body.difficulty, u.id);
        return state(u);
      }),
    );
    // ギルド
    r.post(
      "/guilds",
      wrap((req) => {
        const u = c.access.need(req, "rpg");
        const name = String(req.body?.name || "").trim();
        if (!/^[\p{L}\p{N} _.-]{2,24}$/u.test(name)) fail(400, "ギルド名は2〜24文字");
        if (db.prepare("SELECT 1 FROM guild_members WHERE user = ?").get(u.id))
          fail(409, "すでにギルドに入っています");
        const g = id(8);
        try {
          db.prepare("INSERT INTO guilds VALUES(?, ?, ?, ?)").run(g, name, u.id, now());
        } catch {
          fail(409, "その名前は使われています");
        }
        db.prepare("INSERT INTO guild_members VALUES(?, ?, 'owner', ?)").run(g, u.id, now());
        achieve(u.id, "guild");
        return guild(u);
      }),
    );
    r.post(
      "/guilds/:id/join",
      wrap((req) => {
        const u = c.access.need(req, "rpg");
        const g = db.prepare("SELECT * FROM guilds WHERE id = ?").get(req.params.id);
        if (!g) fail(404);
        if (c.blocked(u.id, g.owner)) fail(403);
        if (db.prepare("SELECT count(*) n FROM guild_members WHERE guild = ?").get(g.id).n >= 30)
          fail(409, "満員です");
        try {
          db.prepare("INSERT INTO guild_members VALUES(?, ?, 'member', ?)").run(g.id, u.id, now());
        } catch {
          fail(409, "すでにギルドに入っています");
        }
        achieve(u.id, "guild");
        return guild(u);
      }),
    );
    r.post(
      "/guilds/leave",
      wrap((req) => {
        const u = c.access.need(req, "rpg");
        const m = db.prepare("SELECT * FROM guild_members WHERE user = ?").get(u.id);
        if (!m) return { guild: null };
        db.prepare("DELETE FROM guild_members WHERE user = ?").run(u.id);
        const left = db.prepare("SELECT user FROM guild_members WHERE guild = ? ORDER BY joined").get(m.guild);
        if (!left) db.prepare("DELETE FROM guilds WHERE id = ?").run(m.guild);
        else if (m.role === "owner")
          db.prepare("UPDATE guild_members SET role = 'owner' WHERE guild = ? AND user = ?").run(m.guild, left.user);
        return { guild: null };
      }),
    );
    r.get("/guilds/mine", wrap((req) => guild(c.access.need(req, "rpg"))));
    r.get(
      "/guilds",
      wrap(() => ({
        guilds: db
          .prepare(
            "SELECT g.id, g.name, count(m.user) members FROM guilds g LEFT JOIN guild_members m ON m.guild = g.id GROUP BY g.id ORDER BY members DESC LIMIT 50",
          )
          .all(),
      })),
    );
  }

  function guild(u) {
    const m = db.prepare("SELECT * FROM guild_members WHERE user = ?").get(u.id);
    if (!m) return { guild: null };
    const g = db.prepare("SELECT * FROM guilds WHERE id = ?").get(m.guild);
    const members = db
      .prepare(
        "SELECT users.name, users.display, guild_members.role FROM guild_members JOIN users ON users.id = guild_members.user WHERE guild = ? ORDER BY joined",
      )
      .all(g.id);
    const w = week();
    const dmg = db
      .prepare(
        "SELECT users.name, sum(dmg) dmg FROM raid_hits JOIN users ON users.id = raid_hits.user WHERE guild = ? AND week = ? GROUP BY raid_hits.user ORDER BY dmg DESC",
      )
      .all(g.id, w);
    const hp = 800 * Math.max(1, members.length);
    const done = dmg.reduce((s, x) => s + x.dmg, 0);
    return {
      guild: { id: g.id, name: g.name, role: m.role, members },
      raid: { week: w, boss: "ノイズドラゴン", hp, damage: Math.min(hp, done), cleared: done >= hp, ranking: dmg },
    };
  }
  return { award, state, routes, achieve };
}
