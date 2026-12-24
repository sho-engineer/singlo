// node songcard.test.js: 歌の札（/api/song）と、AIの入り口（ai.js）
import assert from "node:assert/strict";
import { songHandler, memoryCards, redisCards, redisCardCount } from "./songcard.js";
import { asker, ready } from "./ai.js";
import { memoryCount } from "./listen.js";
const ENV = { AI_ENABLED: "1", ANTHROPIC_API_KEY: "k", AI_MODEL: "m", AI_DAILY: "5", AI_MONTHLY: "8" }, here = { "sec-fetch-site": "same-origin" };
const post = (h, title, by = "", ip = "1.1.1.1", headers = here) => h({ method: "POST", headers, ip, body: { title, by } });
// 1つでも欠けていれば動かない。何も送らない
for (const k of Object.keys(ENV)) {
  const env = { ...ENV, [k]: "" }, h = songHandler(memoryCards(), memoryCount(), env, () => assert.fail("呼ばれてはいけない"));
  assert.equal(ready(env), false, k); assert.deepEqual(await h({ method: "GET", headers: {} }), { status: 200, json: { enabled: false } }); assert.equal((await post(h, "ある歌")).status, 503);
}
assert.equal((await songHandler(null, null, ENV)({ method: "GET", headers: {} })).json.enabled, false, "数えられない所では、動かさない");
{ // 1曲につき1回だけ。だれが来ても同じ札
  let n = 0, saw; const h = songHandler(memoryCards(), memoryCount(), ENV, async (x) => { n++; saw = x; return { hue: "water", mood: "shower" }; });
  assert.deepEqual((await h({ method: "GET", headers: {} })).json, { enabled: true });
  assert.deepEqual(await post(h, "夜の窓", "だれか"), { status: 200, json: { hue: "water", mood: "shower", first: true } });
  assert.deepEqual((await post(h, "夜の 窓", "だれか", "2.2.2.2")).json, { hue: "water", mood: "shower" }); assert.equal(n, 1, "書き方が少しちがっても、同じ歌");
  assert.deepEqual(JSON.parse(saw.user), { 曲名: "夜の窓", 歌手名: "だれか" }); assert(!JSON.stringify(saw).includes("1.1.1.1"));
  for (const [t, b] of [["", ""], ["x".repeat(81), ""], ["a\nb", ""], [null, ""], ["a", 3], ["a", "y".repeat(61)]]) assert.equal((await post(h, t, b)).status, 400, JSON.stringify([t, b]));
  assert.equal((await post(h, "a", "", "1.1.1.1", {})).status, 403); assert.equal((await h({ method: "PUT", headers: here })).status, 405); assert.equal(n, 1);
  // 全員あわせた1日の上限（5回）
  for (let i = 0; i < 4; i++) assert.equal((await post(h, "歌" + i, "", "3.3.3." + i)).status, 200);
  assert.equal((await post(h, "歌9", "", "4.4.4.4")).status, 429); assert.equal(n, 5); assert.equal((await post(h, "夜の窓", "だれか")).status, 200, "決まっている歌は、上限のあとも返る");
}
{ // ひとりの上限と、1か月の上限
  const h = songHandler(memoryCards(), memoryCount(), { ...ENV, AI_DAILY: "999", AI_MONTHLY: "999" }, async () => ({ hue: "fire", mood: "ember" }));
  for (let i = 0; i < 20; i++) assert.equal((await post(h, "曲" + i)).status, 200); assert.equal((await post(h, "曲99")).status, 429); assert.equal((await post(h, "曲99", "", "5.5.5.5")).status, 200);
  const m = songHandler(memoryCards(), memoryCount(), { ...ENV, AI_DAILY: "999", AI_MONTHLY: "2" }, async () => ({ hue: "fire", mood: "ember" }));
  assert.equal((await post(m, "a")).status, 200); assert.equal((await post(m, "b")).status, 200); assert.equal((await post(m, "c")).status, 429);
}
for (const bad of [null, {}, { hue: "gold", mood: "sea" }, { hue: "fire", mood: "volcano" }, "fire"]) assert.equal((await post(songHandler(memoryCards(), memoryCount(), ENV, async () => bad), "a")).status, 502, "決めた形のほかは、使わない");
assert.equal((await post(songHandler(memoryCards(), memoryCount(), ENV, async () => { throw Error("x"); }), "a")).status, 502);
{ // 同時に来ても、先に決まったほうにそろえる
  const map = new Map(), pipe = async (cmds) => cmds.map(([c, k, v]) => (c === "GET" ? map.get(k) ?? null : c === "SET" ? (map.has(k) ? null : (map.set(k, v), "OK")) : c === "INCR" ? 1 : "OK"));
  let turn = 0; const h = songHandler(redisCards(pipe), redisCardCount(pipe), ENV, async () => { const mine = turn++ ? "wind" : "fire"; await new Promise((ok) => setTimeout(ok, 5)); return { hue: mine, mood: "sea" }; });
  const [a, b] = await Promise.all([post(h, "ふたりの歌"), post(h, "ふたりの歌", "", "2.2.2.2")]);
  assert.equal(a.json.hue, "fire"); assert.equal(b.json.hue, "fire"); assert.equal(!!a.json.first + !!b.json.first, 1);
  assert(![...map.keys()].join().includes("ふたり") && ![...map.values()].join().includes("ふたり"), "曲名は、そのまま残さない");
}
{ // AIの入り口: 頼み方と、使えない返事の扱い
  let sent, beta = false, reply; const load = async () => ({ default: class { constructor(o) { assert.equal(o.maxRetries, 0); this.messages = { create: async (b) => (sent = b, reply) }; this.beta = { messages: { create: async (b) => (sent = b, beta = true, reply) } }; } } });
  const q = { system: "s", user: "u", schema: { type: "object" } }, ok = (text, stop = "end_turn") => ({ stop_reason: stop, content: [{ type: "thinking", thinking: "" }, { type: "text", text }] });
  reply = ok('{"a":1}'); assert.deepEqual(await asker(ENV, load)(q), { a: 1 }); assert.equal(sent.model, "m"); assert.deepEqual(sent.output_config, { effort: "low", format: { type: "json_schema", schema: q.schema } });
  for (const k of ["temperature", "top_p", "thinking", "fallbacks"]) assert(!(k in sent), k); assert(!beta);
  for (const stop of ["refusal", "max_tokens", "schema_enforcement_failed"]) { reply = ok('{"a":1}', stop); assert.equal(await asker(ENV, load)(q), null, stop); }
  reply = ok("{"); assert.equal(await asker(ENV, load)(q), null); reply = { stop_reason: "end_turn", content: [] }; assert.equal(await asker(ENV, load)(q), null);
  reply = ok('{"a":2}'); assert.deepEqual(await asker({ ...ENV, AI_FALLBACKS: "1" }, load)(q), { a: 2 }); assert(beta); assert.equal(sent.fallbacks, "default");
}
console.log("songcard ok");
