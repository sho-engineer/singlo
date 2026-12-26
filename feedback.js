// ご意見箱: だれでも匿名で送れる。読めるのは運営の部屋（office.js）に入った端末だけ。名前・メール・IPは残さない
import { createHash, randomBytes } from "node:crypto";
import { whole } from "./rpg/poll.js";
// 質問(ask)には控えの番号を返し、その番号を持つ端末だけが返事を読める。words = ことばの赤ペン（翻訳の確認）
export const KINDS = ["good", "bug", "wish", "ask"], KEEP = 1000, WORDS = 3000;
const ID = /^[0-9a-f]{24}$/, KEY = /^[a-zA-Z0-9.]{1,60}$/;
const hash = (x) => createHash("sha256").update(x).digest(), clean = (x, n) => (typeof x === "string" ? [...x.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim()].slice(0, n).join("") : "");
// store: { add(JSON文字列), list() → JSON文字列[], addWords, words, addPoll, polls（同じ形）, reply(番号, 文), replies(番号[]) → (文|null)[] }、count(tag, 秒) → 回数（listen.js と同じ仕組み）
export function feedbackHandler(store, count, owner) {
  return async ({ method, headers, ip, body, query }) => {
    if (!store || !count) return { status: method === "GET" && !headers["x-office"] ? 200 : 503, json: { enabled: false } };
    const who = hash("fb:" + new Date().toISOString().slice(0, 10) + ":" + ip).toString("hex");
    if (method === "GET") {
      if (!headers["x-office"]) {
        if (!query?.q) return { status: 200, json: { enabled: true } };
        const ids = String(query.q).split(",").slice(0, 10).filter((x) => ID.test(x));
        if ((await count("fbq:" + who, 3600)) > 120) return { status: 429 };
        const got = ids.length ? await store.replies(ids) : [];
        return { status: 200, json: { answers: Object.fromEntries(ids.map((x, i) => [x, got[i]]).filter((x) => x[1])) } };
      }
      const no = await owner(headers);
      if (no) return { status: no };
      const [items, words, polls] = await Promise.all([store.list(), store.words(), store.polls()]), all = items.map((x) => JSON.parse(x)), ids = all.filter((x) => x.id).map((x) => x.id), got = ids.length ? await store.replies(ids) : [];
      for (const x of all) if (x.id) x.reply = got[ids.indexOf(x.id)] || "";
      return { status: 200, json: { items: all, words: words.map((x) => JSON.parse(x)), polls: polls.map((x) => JSON.parse(x)) } };
    }
    if (method !== "POST") return { status: 405 };
    if (headers["sec-fetch-site"] !== "same-origin") return { status: 403 };
    if (headers["x-office"]) {
      const no = await owner(headers), text = clean(body?.text, 1000);
      if (no) return { status: no };
      if (!ID.test(body?.reply) || !text) return { status: 400 };
      await store.reply(body.reply, text);
      return { status: 200, json: { ok: true } };
    }
    if (body?.kind === "words") {
      const ok = (Array.isArray(body.ok) ? body.ok : []).slice(0, 60).filter((x) => typeof x === "string" && KEY.test(x)), fix = (Array.isArray(body.fix) ? body.fix : []).slice(0, 12).filter((x) => typeof x?.key === "string" && KEY.test(x.key)).map((x) => ({ key: x.key, was: clean(x.was, 300), text: clean(x.text, 300) })).filter((x) => x.text);
      if (!ok.length && !fix.length) return { status: 400 };
      if ((await count("fbw:" + who, 3600)) > 80) return { status: 429 };
      await store.addWords(JSON.stringify({ at: Date.now(), lang: clean(body.lang, 5), ok, fix }));
      return { status: 200, json: { ok: true } };
    }
    if (body?.kind === "poll") { // 第1話のあとのアンケート。同じWi-Fiの友だちどうしでも送れるよう、回数はゆるめ
      if (!whole(body.pick)) return { status: 400 };
      if ((await count("fbp:" + who, 3600)) > 60) return { status: 429 };
      await store.addPoll(JSON.stringify({ at: Date.now(), pick: body.pick, text: clean(body.text, 1000) }));
      return { status: 200, json: { ok: true } };
    }
    const text = clean(body?.text, 1000);
    if (!KINDS.includes(body?.kind) || !text) return { status: 400 };
    if ((await count("fb:" + who, 3600)) > 5) return { status: 429 };
    const id = body.kind === "ask" ? randomBytes(12).toString("hex") : undefined;
    await store.add(JSON.stringify({ at: Date.now(), kind: body.kind, text, step: clean(body.step, 20), lang: clean(body.lang, 5), id }));
    return { status: 200, json: { ok: true, id } };
  };
}
export const redisBox = (pipe) => ({
  add: (x) => pipe([["LPUSH", "singlo:feedback", x], ["LTRIM", "singlo:feedback", 0, KEEP - 1]]),
  list: async () => (await pipe([["LRANGE", "singlo:feedback", 0, KEEP - 1]]))[0] || [],
  addWords: (x) => pipe([["LPUSH", "singlo:words", x], ["LTRIM", "singlo:words", 0, WORDS - 1]]),
  words: async () => (await pipe([["LRANGE", "singlo:words", 0, WORDS - 1]]))[0] || [],
  addPoll: (x) => pipe([["LPUSH", "singlo:polls", x], ["LTRIM", "singlo:polls", 0, KEEP - 1]]),
  polls: async () => (await pipe([["LRANGE", "singlo:polls", 0, KEEP - 1]]))[0] || [],
  reply: (id, x) => pipe([["HSET", "singlo:answers", id, x]]),
  replies: async (ids) => (await pipe([["HMGET", "singlo:answers", ...ids]]))[0] || [],
});
export function sqliteBox(db) {
  db.exec("CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY, x TEXT NOT NULL); CREATE TABLE IF NOT EXISTS words(id INTEGER PRIMARY KEY, x TEXT NOT NULL); CREATE TABLE IF NOT EXISTS polls(id INTEGER PRIMARY KEY, x TEXT NOT NULL); CREATE TABLE IF NOT EXISTS answers(id TEXT PRIMARY KEY, x TEXT NOT NULL)");
  return { add: async (x) => { db.prepare("INSERT INTO feedback(x) VALUES(?)").run(x); db.prepare("DELETE FROM feedback WHERE id <= (SELECT max(id) FROM feedback) - ?").run(KEEP); }, list: async () => db.prepare("SELECT x FROM feedback ORDER BY id DESC").all().map((r) => r.x),
    addWords: async (x) => { db.prepare("INSERT INTO words(x) VALUES(?)").run(x); db.prepare("DELETE FROM words WHERE id <= (SELECT max(id) FROM words) - ?").run(WORDS); }, words: async () => db.prepare("SELECT x FROM words ORDER BY id DESC").all().map((r) => r.x),
    addPoll: async (x) => { db.prepare("INSERT INTO polls(x) VALUES(?)").run(x); db.prepare("DELETE FROM polls WHERE id <= (SELECT max(id) FROM polls) - ?").run(KEEP); }, polls: async () => db.prepare("SELECT x FROM polls ORDER BY id DESC").all().map((r) => r.x),
    reply: async (id, x) => { db.prepare("INSERT INTO answers(id, x) VALUES(?, ?) ON CONFLICT(id) DO UPDATE SET x = excluded.x").run(id, x); }, replies: async (ids) => ids.map((id) => db.prepare("SELECT x FROM answers WHERE id = ?").get(id)?.x || null) };
}
