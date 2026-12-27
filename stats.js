// アクセスの集計（第0話サイトと、ゲーム）。残すのは「日ごとの数」だけ。だれが何をしたかの記録、IP、ブラウザの情報、訪問者の番号は残さない
import { createHash } from "node:crypto";
import { STEPS } from "./rpg/story.js";
export const ITEMS = ["tag", "clock", "deck", "tv", "photo", "window", "remote", "dojo", "note", "lolo"];
export const STAY = ["s10", "s30", "s60", "s180", "s999"];
export const EVENTS = ["view", "move", "town", "room", "item", "voice", "end", "skip", "lit", "lit:mic", "lit:hold", "lit:tap", "note", "note:say", "note:ask", "note:words", "mute", "tune", ...ITEMS.map((x) => "item:" + x), ...STAY.map((x) => "stay:" + x)];
// ゲーム: did=その場面を終えた in=町を歩いて着いた try=曲をえらんで歌いはじめた win/lose/pass=戦いの結果
const FIGHT = STEPS.filter((s) => s.type === "battle").map((s) => s.id);
export const GAME = ["open", "new", "start", "day1", "week1", "poll", "sang", "mic:no", "yt:no", "clip", "clip:out", "clip:no", "post", "post:x", "post:fb", "post:app", "post:line", "post:copy", "post:save", "box", "wild", "duo", "shop", "shop:go", "shop:paid", "duel:send", "duel:open", "duel:go", "duel:win", "duel:next", "cold:end", "cold:skip", "cold:voice", "size:sabi", "size:one", "size:all", "song:own", "song:minna", "song:game", "song:quiet", ...STEPS.map((s) => "did:" + s.id), ...STEPS.filter((s) => s.place).map((s) => "in:" + s.id), ...["try", "win", "lose", "pass"].flatMap((k) => FIGHT.map((id) => k + ":" + id))];
const DAYS = { game: "g", err: "e" }, WHERE = new Set(["title", "town", "karaoke", "dojo", "other", ...STEPS.map((s) => s.id)]), MAKER = ["ios", "android", "chrome", "firefox", "safari"];
const DIM = { lang: ["ja", "en", "zh", "tl", "th", "ms"], dev: ["phone", "tablet", "pc"], seen: ["first", "again"] }, SRC = /^[a-z0-9_-]{1,24}$/, KEEP = 400, MOST = 4000;
export const day = (at = Date.now()) => new Date(at + 9 * 3600e3).toISOString().slice(0, 10); // 日本時間の日付
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|monitor|curl|wget|python/i;
// store: { add(日付, [項目]), read([日付]) → [{項目: 数}] }
export function statsHandler(store, count, owner, env = process.env, now = Date.now) {
  return async ({ method, headers, ip, body, query }) => {
    if (!store || !count) return { status: method === "GET" && !headers["x-office"] ? 200 : 503, json: { enabled: false } };
    const who = createHash("sha256").update("st:" + day(now()) + ":" + ip).digest("hex");
    if (method === "GET") {
      if (!headers["x-office"]) return { status: 200, json: { enabled: true } };
      const no = await owner(headers); if (no) return { status: no };
      const n = Math.min(180, Math.max(1, Math.floor(Number(query?.days)) || 30)), days = Array.from({ length: n }, (_, i) => day(now() - (n - 1 - i) * 864e5)), got = await store.read(DAYS[query?.of] ? days.map((d) => DAYS[query.of] + d) : days);
      return { status: 200, json: { days: days.map((d, i) => ({ day: d, n: got[i] })) } };
    }
    if (method !== "POST") return { status: 405 };
    if (headers["sec-fetch-site"] !== "same-origin") return { status: 403 };
    if (BOT.test(headers["user-agent"] || "") && env.STATS_TEST !== "1") return { status: 204 };
    if (body?.of === "err") { // 画面が止まった場所。文はブラウザが出したものだけを、短くして残す
      const m = typeof body.m === "string" ? body.m.replace(/https?:\/\/\S+/g, "(url)").replace(/[|\s]+/g, " ").trim().slice(0, 120) : ""; if (!m) return { status: 400 };
      if ((await count("er:" + who, 3600)) > 20) return { status: 429 };
      await store.add("e" + day(now()), [[WHERE.has(body.at) ? body.at : "other", body.kind === "stop" ? "stop" : "e", MAKER.includes(body.by) ? body.by : "other", m].join("|")]); return { status: 204 };
    }
    const game = body?.of === "game", e = [...new Set(Array.isArray(body?.e) ? body.e.slice(0, 40) : [])].filter((x) => (game ? GAME : EVENTS).includes(x)); if (!e.length) return { status: 400 };
    if ((await count("st:" + who, 3600)) > 200) return { status: 429 };
    const at = [""]; for (const k in DIM) if (!(game && k !== "dev") && DIM[k].includes(body[k])) at.push(`${k}=${body[k]}|`); at.push(`src=${typeof body.src === "string" && SRC.test(body.src) ? body.src : "other"}|`);
    await store.add((game ? "g" : "") + day(now()), at.flatMap((p) => e.map((x) => p + x)));
    return { status: 204 };
  };
}
// 1回の送信 = 1命令。項目の種類が増えすぎたら、新しい項目は足さない
const LUA = `local n = redis.call('HLEN', KEYS[1]) for i = 2, #ARGV do if n < ${MOST} or redis.call('HEXISTS', KEYS[1], ARGV[i]) == 1 then redis.call('HINCRBY', KEYS[1], ARGV[i], 1) end end redis.call('EXPIRE', KEYS[1], ARGV[1]) return 1`;
export const redisStats = (pipe) => ({
  add: (d, f) => pipe([["EVAL", LUA, 1, "singlo:stats:" + d, KEEP * 86400, ...f]]),
  read: async (days) => (await pipe(days.map((d) => ["HGETALL", "singlo:stats:" + d]))).map((r) => { const o = {}; for (let i = 0; i < (r?.length || 0); i += 2) o[r[i]] = Number(r[i + 1]); return o; }),
});
export function sqliteStats(db) {
  db.exec("CREATE TABLE IF NOT EXISTS stats(day TEXT NOT NULL, f TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY(day, f))");
  return { add: async (d, f) => { const q = db.prepare("INSERT INTO stats(day, f, n) VALUES(?, ?, 1) ON CONFLICT(day, f) DO UPDATE SET n = n + 1"); for (const x of f) q.run(d, x); db.prepare("DELETE FROM stats WHERE day < ?").run(day(Date.parse(d.slice(-10)) - KEEP * 864e5)); }, read: async (days) => days.map((d) => Object.fromEntries(db.prepare("SELECT f, n FROM stats WHERE day = ?").all(d).map((r) => [r.f, r.n]))) };
}
