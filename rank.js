// みんなのランキング: 曲ごとの「歌われた回数」だけを週単位で数える（誰が歌ったかは持たない）。
// 手元のサーバーは SQLite、Vercel は Redis に保存し、処理はこのファイルで共通。
import { createHash } from "node:crypto";
import { songs } from "./music.js";
import { hits } from "./hits.js";

const terms = new Set(hits.map((h) => h.term));
// 内蔵曲は "s:番号"、有名曲は "h:歌手 曲名"
export const validKey = (key) =>
  typeof key === "string" &&
  ((/^s:\d{1,3}$/.test(key) && !!songs[+key.slice(2)]) ||
    (key.startsWith("h:") && terms.has(key.slice(2))));

export function week(date = new Date()) {
  const d = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
  );
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return (
    d.getUTCFullYear() +
    "-W" +
    String(Math.ceil(((d - start) / 864e5 + 1) / 7)).padStart(2, "0")
  );
}

/*
  store（async）:
    add(week, key) / top(week, n) → [{key, count}]
    once(tag, seconds) → 初めてなら true（同じ人の連続カウントを防ぐ。tag は IP と曲のハッシュ）
*/
export function rankHandler(store) {
  return async ({ method, headers, ip, body }) => {
    if (method === "GET") {
      const now = week();
      return { json: { week: now, items: await store.top(now, 30) } };
    }
    if (method !== "POST") return { status: 405 };
    if (headers["sec-fetch-site"] !== "same-origin") return { status: 403 };
    const key = body?.key;
    if (!validKey(key)) return { status: 400 };
    // 同じ端末・同じ曲は30分に1回まで
    const tag = createHash("sha256")
      .update("rank:" + ip + ":" + key)
      .digest("hex");
    if (await store.once(tag, 1800)) await store.add(week(), key);
    return { json: { ok: true } };
  };
}

export function sqliteRank(db) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS rank2(week TEXT, key TEXT, n INTEGER NOT NULL, PRIMARY KEY(week, key))",
  );
  db.exec(
    "CREATE TABLE IF NOT EXISTS rank_seen(tag TEXT PRIMARY KEY, until INTEGER NOT NULL)",
  );
  const add = db.prepare(
      "INSERT INTO rank2 VALUES(?, ?, 1) ON CONFLICT(week, key) DO UPDATE SET n = n + 1",
    ),
    top = db.prepare(
      "SELECT key, n AS count FROM rank2 WHERE week = ? ORDER BY n DESC, key LIMIT ?",
    ),
    seen = db.prepare("SELECT until FROM rank_seen WHERE tag = ?"),
    mark = db.prepare("INSERT OR REPLACE INTO rank_seen VALUES(?, ?)"),
    sweep = db.prepare("DELETE FROM rank_seen WHERE until < ?");
  return {
    async add(w, key) {
      add.run(w, key);
    },
    async top(w, n) {
      return top.all(w, n).map((r) => ({ key: r.key, count: r.count }));
    },
    async once(tag, sec) {
      const now = Date.now();
      sweep.run(now);
      if (seen.get(tag)) return false;
      mark.run(tag, now + sec * 1000);
      return true;
    },
  };
}

export function redisRank(pipe) {
  const P = "singlo:rank2:"; // 内蔵曲の番号を振り直したので新しい入れ物にする
  return {
    async add(w, key) {
      await pipe([
        ["ZINCRBY", P + w, 1, key],
        ["EXPIRE", P + w, 60 * 86400],
      ]);
    },
    async top(w, n) {
      const [flat] = await pipe([["ZREVRANGE", P + w, 0, n - 1, "WITHSCORES"]]);
      const out = [];
      for (let i = 0; i < (flat || []).length; i += 2)
        out.push({ key: flat[i], count: Number(flat[i + 1]) });
      return out;
    },
    async once(tag, sec) {
      const [r] = await pipe([
        ["SET", P + "seen:" + tag, "1", "EX", sec, "NX"],
      ]);
      return r === "OK";
    },
  };
}
