// ご意見箱: だれでも匿名で送れる。読めるのは FEEDBACK_KEY を知っている運営だけ。名前・メール・IPは残さない
import { createHash, timingSafeEqual } from "node:crypto";
export const KINDS = ["good", "bug", "wish"], KEEP = 1000;
const hash = (x) => createHash("sha256").update(x).digest(), clean = (x, n) => (typeof x === "string" ? [...x.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "").trim()].slice(0, n).join("") : "");
// store: { add(JSON文字列), list() → JSON文字列[] }、count(tag, 秒) → 回数（listen.js と同じ仕組み）
export function feedbackHandler(store, count, env = process.env) {
  return async ({ method, headers, ip, body }) => {
    if (!store || !count) return { status: method === "GET" && !headers.authorization ? 200 : 503, json: { enabled: false } };
    const who = hash("fb:" + new Date().toISOString().slice(0, 10) + ":" + ip).toString("hex");
    if (method === "GET") {
      if (!headers.authorization) return { status: 200, json: { enabled: true } };
      const key = env.FEEDBACK_KEY?.trim();
      if (!key || key.length < 16) return { status: 503 };
      if ((await count("fbread:" + who, 900)) > 20) return { status: 429 };
      if (!timingSafeEqual(hash(headers.authorization), hash("Bearer " + key))) return { status: 401 };
      return { status: 200, json: { items: (await store.list()).map((x) => JSON.parse(x)) } };
    }
    if (method !== "POST") return { status: 405 };
    if (headers["sec-fetch-site"] !== "same-origin") return { status: 403 };
    const text = clean(body?.text, 1000);
    if (!KINDS.includes(body?.kind) || !text) return { status: 400 };
    if ((await count("fb:" + who, 3600)) > 5) return { status: 429 };
    await store.add(JSON.stringify({ at: Date.now(), kind: body.kind, text, step: clean(body.step, 20), lang: clean(body.lang, 5) }));
    return { status: 200, json: { ok: true } };
  };
}
export const redisBox = (pipe) => ({
  add: (x) => pipe([["LPUSH", "singlo:feedback", x], ["LTRIM", "singlo:feedback", 0, KEEP - 1]]),
  list: async () => (await pipe([["LRANGE", "singlo:feedback", 0, KEEP - 1]]))[0] || [],
});
export function sqliteBox(db) {
  db.exec("CREATE TABLE IF NOT EXISTS feedback(id INTEGER PRIMARY KEY, x TEXT NOT NULL)");
  return { add: async (x) => { db.prepare("INSERT INTO feedback(x) VALUES(?)").run(x); db.prepare("DELETE FROM feedback WHERE id <= (SELECT max(id) FROM feedback) - ?").run(KEEP); }, list: async () => db.prepare("SELECT x FROM feedback ORDER BY id DESC").all().map((r) => r.x) };
}
