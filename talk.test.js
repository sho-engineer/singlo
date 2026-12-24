// node talk.test.js: AIが考えるせりふ（/api/talk）。鍵がなければ動かず、使えない返事は出さず、同じ歌には一度しか頼まない
import assert from "node:assert/strict";
import { talkHandler, fine } from "./talk.js";
import { memoryCards } from "./songcard.js";
import { memoryCount } from "./listen.js";
import { Talk, townWord } from "./rpg/words.js";
const ENV = { AI_ENABLED: "1", AI_TALK: "1", ANTHROPIC_API_KEY: "k", AI_MODEL: "m", AI_DAILY: "50", AI_MONTHLY: "80" }, here = { "sec-fetch-site": "same-origin" }, post = (h, body, ip = "1.1.1.1", headers = here) => h({ method: "POST", headers, ip, body });
const F = { kind: "fight", id: "b1", title: "夜の窓", by: "だれか" }, LINE = { open: "……その窓、しってる", kept: "まだ、きこえる", half: "だれか、いるの？" };
for (const k of Object.keys(ENV)) { const h = talkHandler(memoryCards(), memoryCount(), { ...ENV, [k]: "" }, () => assert.fail("呼ばれてはいけない")); assert.equal((await h({ method: "GET", headers: {} })).json.enabled, false, k); assert.equal((await post(h, F)).status, 503); }
{ let n = 0, saw; const h = talkHandler(memoryCards(), memoryCount(), ENV, async (x) => { n++; saw = x; return x.schema.required[0] === "open" ? LINE : { say: "「また、聴かせてね」" }; });
  assert.deepEqual((await post(h, F)).json, LINE); assert.deepEqual((await post(h, { ...F, title: "夜の 窓" }, "2.2.2.2")).json, LINE); assert.equal(n, 1, "同じ歌・同じ敵には一度だけ");
  assert.match(saw.user, /夜の窓/); assert(!JSON.stringify(saw).includes("1.1.1.1")); assert.match(saw.system, /歌詞は、一節も書かない/);
  assert.equal((await post(h, { kind: "after", id: "e3b1", fact: "land", title: "a" })).json.say, "また、聴かせてね", "かぎかっこは外す"); assert.match(saw.user, /藍/); assert.equal((await post(h, { kind: "town", id: "riku", title: "a" })).status, 200);
  for (const b of [null, {}, { ...F, id: "x" }, { ...F, id: "constructor" }, { ...F, kind: "toString" }, { ...F, title: "" }, { ...F, title: "x".repeat(81) }, { ...F, by: 3 }, { kind: "after", id: "b1", fact: "score", title: "a" }, { kind: "town", id: "mio", title: "a" }]) assert.equal((await post(h, b)).status, 400, JSON.stringify(b));
  assert.equal((await post(h, F, "1.1.1.1", {})).status, 403); assert.equal(n, 3); }
for (const bad of [null, {}, { ...LINE, open: "" }, { ...LINE, open: "あ".repeat(30) }, { ...LINE, half: "へたくそ" }, { ...LINE, half: "80点だ" }, { ...LINE, kept: "https://a.b" }, { ...LINE, kept: "hello" }, { open: "あ", kept: "い" }]) { assert.equal(fine(bad, "fight"), null, JSON.stringify(bad)); assert.equal((await post(talkHandler(memoryCards(), memoryCount(), ENV, async () => bad), F)).status, 502); }
assert.equal((await post(talkHandler(memoryCards(), memoryCount(), ENV, async () => { throw Error(); }), F)).status, 502);
{ const h = talkHandler(memoryCards(), memoryCount(), { ...ENV, AI_DAILY: "2" }, async () => LINE); for (const [t, s] of [["a", 200], ["b", 200], ["c", 429], ["a", 200]]) assert.equal((await post(h, { ...F, title: t })).status, s, t); }
{ const h = talkHandler(memoryCards(), memoryCount(), { ...ENV, AI_DAILY: "999", AI_MONTHLY: "999" }, async () => LINE); for (let i = 0; i < 40; i++) await post(h, { ...F, title: "曲" + i }); assert.equal((await post(h, { ...F, title: "曲99" })).status, 429, "ひとり1日40まで"); }
// 画面側: まだ言っていないせりふだけが、入れかわる
{ const t = new Talk({ id: "b1" }); t.learn(LINE); const a = t.view(0, true); assert(a.text === LINE.open && a.ai); t.hear("kept", 6000); assert.equal(t.view(6000, true).text, LINE.kept); }
{ const t = new Talk({ id: "b1" }), a = t.view(0, true); assert(!a.ai); t.learn(LINE); assert.equal(t.view(500, true).text, a.text, "出ているせりふは、書きかえない"); t.learn(null); }
{ const t = new Talk({ id: "b1", again: true }), was = t.queue[0].text; t.learn(LINE); assert.equal(t.view(0, true).text, was, "前に歌った歌だと気づくせりふは、のこす"); }
// 町の人: 同じ歌には一度だけ。歌っていなければ、何も言わない
assert.match(townWord("ai", { title: "夜の窓" }, "wind"), /「夜の窓」/); assert.equal(townWord("ai", { title: "夜の窓" }, "wind"), null); assert.equal(townWord("ai", null), null); assert.equal(townWord("riku", { title: "x" }, "fire", 2), null, "まだ親しくない人は、言わない"); assert(townWord("riku", { title: "x" }, null, 10)); assert.equal(townWord("kanade", { title: "x" }, "fire", 0, "AIの言葉"), "AIの言葉");
console.log("talk: ok");
