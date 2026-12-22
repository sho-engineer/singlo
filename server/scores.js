// 採点の受け付け・ランキング・非同期対戦・大会。
// 不正対策: ①歌い始めにサーバーが発行する走行トークン（1回限り・経過時間を確認）②同じ版の配点で検算
// ③重複送信は採点 ID で1件にまとめる ④怪しいものは flagged にしてランキングから外す（消さずに管理画面で確認）
import { ALGOS, CURRENT, verify } from "../algos.js";
import { songInfo } from "./commerce.js";
import { day, week, month, id, fail, now, VIS, publicUser } from "./core.js";
import { levelOf } from "./game.js";

export function scores(c, commerce, game) {
  const { db } = c;

  function submit(u, b) {
    if (typeof b?.id !== "string" || !/^[\w-]{8,64}$/.test(b.id)) fail(400, "採点 ID が不正です");
    const prev = db.prepare("SELECT * FROM scores WHERE id = ?").get(b.id);
    if (prev) {
      if (prev.user !== u.id) fail(409);
      return { score: shape(prev, u), duplicate: true }; // 通信の再送は同じ結果を返す
    }
    const info = songInfo(b.song_key);
    if (!info) fail(400, "カタログにない曲は記録できません");
    if (!commerce.playable(b.song_key, u.country || "JP", "score")) fail(403, "この地域では採点できない曲です");
    const locked = !u.guest && c.access.songMissing(u, b.song_key);
    if (locked) fail(402, "この曲は今のプランの対象外です");
    if (!ALGOS[b.algo]) fail(400, "採点の版が不明です");
    const guest = !!u.guest;
    const mode = guest ? "trial" : ["normal", "practice", "battle", "tournament", "duet", "family"].includes(b.mode) ? b.mode : "normal";
    // 家族プロフィール: 自分のアカウントのプロフィールだけ
    let profile = null;
    if (b.profile) {
      if (c.access.missing(u, "profiles")) fail(402, "複数プロフィールは Family プランで使えます");
      profile = db.prepare("SELECT id FROM profiles WHERE id = ? AND owner = ?").get(String(b.profile), u.id)?.id;
      if (!profile) fail(404, "プロフィールが見つかりません");
    }
    const s = {
      items: b.items,
      bonus: b.bonus || 0,
      total: Number(b.total),
      duration: Number(b.duration),
      voiced: Number(b.voiced),
      mode,
    };
    const problem = verify(b.algo, s, info);
    // 形の壊れた送信は拒否、時間が短いなど「ありえなくはないが怪しい」ものは記録して確認待ちにする
    const broken =
      problem &&
      (["unknown algorithm", "item count", "total mismatch", "bonus range", "duration"].includes(problem) ||
        problem.startsWith("item range"));
    if (broken) fail(400, problem);
    let flagged = problem ? 1 : 0,
      reason = problem || null;
    // 走行トークン: 同じ人・同じ曲・未使用で、実際に歌えるだけの時間が経っていること
    const run = db.prepare("SELECT * FROM runs WHERE token = ?").get(String(b.run || ""));
    if (!run || run.user !== u.id || run.song_key !== b.song_key || run.algo !== b.algo) {
      // ゲストは指定曲の走行トークンが必須（対象外の曲の記録を作らせない）
      if (guest) fail(403, "歌い始めの確認ができないため記録できません");
      flagged = 1;
      reason ||= "no valid run token";
    } else {
      if (run.used) fail(409, "この歌唱はすでに記録済みです");
      db.prepare("UPDATE runs SET used = 1 WHERE token = ?").run(run.token);
      const elapsed = (now() - run.started) / 1000;
      const speed = Math.min(2, Math.max(0.5, Number(b.speed) || 1));
      if (elapsed + 2 < s.duration / speed) {
        flagged = 1;
        reason ||= "finished faster than the song";
      }
    }
    // 同じ人の短時間の連続記録は抑える
    c.limit("score:" + u.id, 6, 60);
    const vis = guest ? "private" : VIS.includes(b.visibility) ? b.visibility : "public";
    const t = now();
    db.prepare(
      "INSERT INTO scores(id, user, song_key, algo, total, items, duration, voiced, key_shift, speed, mode, visibility, flagged, flag_reason, hidden, country, created, week, month, profile) VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?)",
    ).run(
      b.id,
      u.id,
      b.song_key,
      b.algo,
      s.total,
      JSON.stringify({ items: s.items, bonus: s.bonus, quality: b.quality || null }),
      s.duration,
      s.voiced,
      Math.round(Number(b.key_shift) || 0),
      Number(b.speed) || 1,
      mode,
      vis,
      flagged,
      reason,
      u.country || null,
      t,
      week(t),
      month(t),
      profile,
    );
    if (flagged) c.audit(u.id, "score.flagged", b.id, { reason });
    const row = db.prepare("SELECT * FROM scores WHERE id = ?").get(b.id);
    // ゲストの成長は保存しない（登録後に本人が引き継いだときに計算する）
    const progress = guest ? null : game.award(u, { ...row, items: s.items });
    return { score: shape(row, u), progress, temporary: guest };
  }

  // viewer を渡すと、そのプランで見られる範囲だけにする（6項目の内訳は詳細採点）
  function shape(r, viewer) {
    const extra = JSON.parse(r.items);
    if (viewer && c.access.missing(viewer, "detail")) extra.items = null;
    return {
      id: r.id,
      song_key: r.song_key,
      algo: r.algo,
      total: r.total,
      items: extra.items,
      bonus: extra.bonus,
      duration: r.duration,
      voiced: r.voiced,
      key_shift: r.key_shift,
      speed: r.speed,
      mode: r.mode,
      visibility: r.visibility,
      profile: r.profile,
      flagged: !!r.flagged,
      flag_reason: r.flag_reason,
      created: r.created,
    };
  }

  // ランキング: 公開・検算済み・非表示でない・停止されていない利用者の「自己ベスト」を並べる
  function ranking({ song, algo = CURRENT, period = "all", country, scope = "world" }, viewer) {
    const where = ["s.visibility = 'public'", "s.flagged = 0", "s.hidden = 0", "u.banned = 0", "u.guest = 0", "s.algo = ?"];
    const args = [algo];
    if (song) {
      where.push("s.song_key = ?");
      args.push(song);
    }
    if (period === "week") {
      where.push("s.week = ?");
      args.push(week());
    } else if (period === "month") {
      where.push("s.month = ?");
      args.push(month());
    }
    if (scope === "country" && country) {
      where.push("s.country = ?");
      args.push(country);
    }
    if (scope === "friends" && viewer) {
      where.push(
        "(s.user = ? OR s.user IN (SELECT addressee FROM friends WHERE requester = ? AND status = 'accepted' UNION SELECT requester FROM friends WHERE addressee = ? AND status = 'accepted'))",
      );
      args.push(viewer.id, viewer.id, viewer.id);
    }
    if (viewer) {
      where.push("s.user NOT IN (SELECT target FROM blocks WHERE user = ? UNION SELECT user FROM blocks WHERE target = ?)");
      args.push(viewer.id, viewer.id);
    }
    const rows = db
      .prepare(
        `SELECT s.user, max(s.total) total, s.song_key, u.name, u.display, u.country, u.avatar, u.guest
         FROM scores s JOIN users u ON u.id = s.user WHERE ${where.join(" AND ")}
         GROUP BY s.user ${song ? "" : ", s.song_key"} ORDER BY total DESC LIMIT 100`,
      )
      .all(...args);
    return rows.map((r, i) => ({
      rank: i + 1,
      user: publicUser(r),
      total: r.total,
      song_key: r.song_key,
      song: songInfo(r.song_key)?.title,
    }));
  }

  function routes(r, wrap) {
    r.post(
      "/runs",
      wrap((req) => {
        const u = c.need(req);
        const key = req.body?.song_key;
        if (!songInfo(key)) fail(400);
        c.access.song(req, key, req.body?.mode == null ? undefined : String(req.body.mode));
        if (!commerce.playable(key, u.country || "JP", "score")) fail(403, "この地域では採点できない曲です");
        const algo = ALGOS[req.body?.algo] ? req.body.algo : CURRENT;
        c.limit("run:" + u.id, 20, 60);
        const token = id(16);
        db.prepare("INSERT INTO runs VALUES(?, ?, ?, ?, ?, 0)").run(token, u.id, key, algo, now());
        db.prepare("DELETE FROM runs WHERE started < ?").run(now() - 6 * 3600e3);
        return { run: token, algo, serverTime: now() };
      }),
    );
    r.post("/scores", wrap((req) => submit(c.need(req), req.body)));
    r.get(
      "/scores/mine",
      wrap((req) => {
        const u = c.access.need(req, "history");
        return {
          scores: db
            .prepare("SELECT * FROM scores WHERE user = ? ORDER BY created DESC LIMIT 500")
            .all(u.id)
            .map((x) => shape(x, u)),
        };
      }),
    );
    r.put(
      "/scores/:id",
      wrap((req) => {
        const u = c.access.need(req, "ranking");
        if (!VIS.includes(req.body?.visibility)) fail(400);
        const ch = db
          .prepare("UPDATE scores SET visibility = ? WHERE id = ? AND user = ?")
          .run(req.body.visibility, req.params.id, u.id).changes;
        if (!ch) fail(404);
        return { ok: true };
      }),
    );
    r.get(
      "/rankings",
      wrap((req) => {
        const viewer = c.user(req);
        const q = req.query;
        const scope = ["world", "country", "friends"].includes(q.scope) ? q.scope : "world";
        if (scope === "friends" && !viewer) fail(401);
        return {
          scope,
          period: ["all", "week", "month"].includes(q.period) ? q.period : "all",
          song: q.song || null,
          algo: ALGOS[q.algo] ? q.algo : CURRENT,
          country: scope === "country" ? q.country || viewer?.country || "JP" : null,
          week: week(),
          month: month(),
          entries: ranking(
            {
              song: q.song && songInfo(q.song) ? q.song : null,
              algo: ALGOS[q.algo] ? q.algo : CURRENT,
              period: q.period,
              scope,
              country: q.country || viewer?.country || "JP",
            },
            viewer,
          ),
        };
      }),
    );

    // --- 非同期対戦: 同じ曲・同じ採点の版・同じキー/速さで、相手が後から歌って比べる ---
    r.post(
      "/battles",
      wrap((req) => {
        const u = c.access.need(req, "battle");
        const s = db.prepare("SELECT * FROM scores WHERE id = ? AND user = ?").get(String(req.body?.score_id), u.id);
        if (!s) fail(404, "自分の採点を選んでください");
        if (s.flagged) fail(400, "確認中の採点では挑戦状を出せません");
        let opponent = null;
        if (req.body?.opponent) {
          const o = c.byName(req.body.opponent);
          if (!o || o.banned) fail(404, "相手が見つかりません");
          if (c.blocked(u.id, o.id)) fail(403);
          opponent = o.id;
        }
        const b = id(8);
        db.prepare("INSERT INTO battles VALUES(?, ?, ?, ?, ?, ?, ?, ?, NULL, 'open', ?, ?)").run(
          b,
          s.song_key,
          s.algo,
          s.key_shift,
          s.speed,
          u.id,
          s.id,
          opponent,
          now(),
          now() + 7 * 864e5,
        );
        return battle(b, u);
      }),
    );
    r.get(
      "/battles",
      wrap((req) => {
        const u = c.access.need(req, "battleJoin");
        const rows = db
          .prepare(
            "SELECT id FROM battles WHERE creator = ? OR opponent = ? OR (opponent IS NULL AND status = 'open' AND expires > ?) ORDER BY created DESC LIMIT 50",
          )
          .all(u.id, u.id, now());
        return { battles: rows.map((x) => battle(x.id, u)).filter(Boolean) };
      }),
    );
    r.get("/battles/:id", wrap((req) => battle(req.params.id, c.user(req)) || fail(404)));
    r.post(
      "/battles/:id/answer",
      wrap((req) => {
        const u = c.access.need(req, "battleJoin");
        const b = db.prepare("SELECT * FROM battles WHERE id = ?").get(req.params.id);
        if (!b || b.status !== "open" || b.expires < now()) fail(404, "受け付けが終わった対戦です");
        if (b.creator === u.id) fail(400, "自分の挑戦状には答えられません");
        if (b.opponent && b.opponent !== u.id) fail(403);
        if (c.blocked(u.id, b.creator)) fail(403);
        const s = db.prepare("SELECT * FROM scores WHERE id = ? AND user = ?").get(String(req.body?.score_id), u.id);
        if (!s) fail(404);
        if (s.song_key !== b.song_key || s.algo !== b.algo || s.key_shift !== b.key_shift || s.speed !== b.speed)
          fail(400, "同じ曲・同じキー・同じ速さ・同じ採点の版で歌ってください");
        if (s.created < b.created) fail(400, "挑戦状より後に歌った採点を使ってください");
        if (s.flagged) fail(400, "確認中の採点は使えません");
        const ch = db
          .prepare("UPDATE battles SET opponent = ?, opponent_score = ?, status = 'done' WHERE id = ? AND status = 'open'")
          .run(u.id, s.id, b.id).changes;
        if (!ch) fail(409);
        const out = battle(b.id, u);
        if (out.winner) {
          const w = c.byName(out.winner);
          if (w) game.achieve(w.id, "battle");
        }
        return out;
      }),
    );

    // --- 大会（世界大会・国別対抗）: 期間中の対象曲の自己ベストで競う ---
    r.get(
      "/tournaments",
      wrap(() => {
        const rows = db.prepare("SELECT * FROM tournaments WHERE ends > ? ORDER BY starts").all(now() - 7 * 864e5);
        return { tournaments: rows.map(tournament) };
      }),
    );
  }

  function battle(bid, viewer) {
    const b = db.prepare("SELECT * FROM battles WHERE id = ?").get(bid);
    if (!b) return null;
    const one = (sid) => sid && db.prepare("SELECT total FROM scores WHERE id = ?").get(sid)?.total;
    const name = (uid) => uid && db.prepare("SELECT name, display FROM users WHERE id = ?").get(uid);
    const a = one(b.creator_score),
      o = one(b.opponent_score);
    const creator = name(b.creator),
      opp = name(b.opponent);
    return {
      id: b.id,
      song_key: b.song_key,
      song: songInfo(b.song_key)?.title,
      algo: b.algo,
      key_shift: b.key_shift,
      speed: b.speed,
      status: b.status,
      expires: b.expires,
      creator: creator && { name: creator.name, display: creator.display || creator.name, total: a },
      opponent: opp ? { name: opp.name, display: opp.display || opp.name, total: o ?? null } : null,
      winner: b.status === "done" ? (a === o ? null : a > o ? creator.name : opp.name) : undefined,
      draw: b.status === "done" && a === o,
      mine: !!viewer && (viewer.id === b.creator || viewer.id === b.opponent),
    };
  }

  function tournament(t) {
    const rows = db
      .prepare(
        `SELECT s.user, max(s.total) total, u.name, u.display, u.country FROM scores s JOIN users u ON u.id = s.user
         WHERE s.song_key = ? AND s.algo = ? AND s.created BETWEEN ? AND ? AND s.flagged = 0 AND s.hidden = 0 AND u.banned = 0 AND s.visibility = 'public'
         GROUP BY s.user ORDER BY total DESC LIMIT 200`,
      )
      .all(t.song_key, t.algo, t.starts, t.ends);
    // 国別対抗: 各国の上位5人の平均（人数の多い国が有利になりすぎないように）
    const byCountry = {};
    for (const r of rows) if (r.country) (byCountry[r.country] ||= []).push(r.total);
    const countries = Object.entries(byCountry)
      .map(([k, v]) => ({ country: k, players: v.length, score: v.slice(0, 5).reduce((s, x) => s + x, 0) / Math.min(5, v.length) }))
      .sort((a, b) => b.score - a.score);
    return {
      id: t.id,
      title: t.title,
      song_key: t.song_key,
      song: songInfo(t.song_key)?.title,
      algo: t.algo,
      starts: t.starts,
      ends: t.ends,
      status: now() < t.starts ? "upcoming" : now() > t.ends ? "finished" : "live",
      players: rows.slice(0, 50).map((r, i) => ({ rank: i + 1, user: publicUser(r), total: r.total })),
      countries,
    };
  }

  return { routes, submit, ranking, shape, tournament };
}
