// node feedback.test.js: ご意見箱の送信・制限・閲覧の鍵
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { feedbackHandler, sqliteBox, redisBox } from "./feedback.js";
import { memoryCount } from "./listen.js";
import fn from "./api/feedback.js";
const KEY = "in", door = async (x) => (x.authorization === "Bearer " + KEY ? 0 : 401), box = sqliteBox(new DatabaseSync(":memory:")), h = feedbackHandler(box, memoryCount(), door), S = { "sec-fetch-site": "same-origin" };
const post = (body, ip = "a", headers = S) => h({ method: "POST", headers, ip, body }), read = (a, ip = "r", f = h) => f({ method: "GET", headers: a ? { authorization: a, "x-office": "1" } : {}, ip });
assert.equal((await read()).json.enabled, true);
assert.equal((await post({ kind: "good", text: "よ".repeat(2000) + "\u0007" })).status, 200);
assert.equal((await post({ kind: "x", text: "a" })).status, 400);
assert.equal((await post({ kind: "bug", text: "  " })).status, 400);
assert.equal((await post({ kind: "bug", text: "a" }, "a", {})).status, 403);
for (let i = 0; i < 4; i++) assert.equal((await post({ kind: "wish", text: "<b>" + i, step: "b1", extra: "secret" })).status, 200);
assert.equal((await post({ kind: "wish", text: "6" })).status, 429);
assert.equal((await read("Bearer no")).status, 401);
const out = (await read("Bearer " + KEY)).json.items;
assert(out.length === 5 && out[0].text === "<b>3" && out[4].text.length === 1000 && Object.keys(out[0]).join() === "at,kind,text,step,lang", "余計な項目やIPを残さない");
assert.equal((await read("", "q", feedbackHandler(null, null, door))).json.enabled, false);
// 質問と返事
const own = { "x-office": "1", authorization: "Bearer " + KEY, ...S }, q1 = (await post({ kind: "ask", text: "いつ遊べますか" }, "k")).json.id; assert.match(q1, /^[0-9a-f]{24}$/);
const look = async (q) => (await h({ method: "GET", headers: {}, ip: "k", query: { q } })).json.answers; assert.deepEqual(await look(q1), {});
assert.equal((await post({ reply: q1, text: "まだです" }, "k", { ...S, "x-office": "1", authorization: "Bearer no" })).status, 401); assert.equal((await post({ reply: "x", text: "a" }, "o", own)).status, 400); assert.equal((await post({ reply: q1, text: "まだです" }, "o", own)).status, 200);
assert.deepEqual(await look(q1 + ",zz," + "0".repeat(24)), { [q1]: "まだです" }); assert.equal((await read(own.authorization, "o")).json.items[0].reply, "まだです");
// 第1話のあとのアンケート
assert.equal((await post({ kind: "poll", pick: [0, 3, 4], text: " 好き ", ip: "secret" }, "p")).status, 200); for (const pick of [[0, 3], [0, 3, 5], [0, -1, 0], [0, "1", 0], [0, 1.5, 0], "012", null]) assert.equal((await post({ kind: "poll", pick }, "p")).status, 400);
const p = (await read(own.authorization, "o")).json.polls; assert.deepEqual(p.map((x) => ({ ...x, at: 0 })), [{ at: 0, pick: [0, 3, 4], text: "好き" }]);
for (let i = 0; i < 60; i++) await post({ kind: "poll", pick: [1, 1, 1] }, "p2"); assert.equal((await post({ kind: "poll", pick: [1, 1, 1] }, "p2")).status, 429);
// ことばの赤ペン
assert.equal((await post({ kind: "words", lang: "tl", ok: ["caps.0", "<x>", 3], fix: [{ key: "caps.1", was: "a", text: "b", ip: "secret" }, { key: "bad key", text: "x" }] }, "w")).status, 200); assert.equal((await post({ kind: "words", ok: [], fix: "x" }, "w")).status, 400);
const w = (await read(own.authorization, "o")).json.words; assert.deepEqual({ ...w[0], at: 0 }, { at: 0, lang: "tl", ok: ["caps.0"], fix: [{ key: "caps.1", was: "a", text: "b" }] });
const c = []; await redisBox(async (x) => (c.push(...x), [1, 1])).add("{}"); assert.deepEqual(c.map((x) => x[0]), ["LPUSH", "LTRIM"]);
for (const k of ["KV_REST_API_URL", "UPSTASH_REDIS_REST_URL"]) delete process.env[k];
const res = { setHeader() {}, end(b) { this.body = b; } };
await fn({ method: "GET", headers: {} }, res);
assert.deepEqual(JSON.parse(res.body), { enabled: false });
console.log("feedback: ok");
