// 戦いのせりふ: 測れたことだけで選ばれ、重ならず、しゃべりすぎないこと
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.localStorage = {};
const { Talk, afterword, mateOf } = await import("./words.js");
const src = readFileSync(new URL("./words.js", import.meta.url), "utf8"), ids = ["b1", "b2", "b3", "boss", "e2b1", "e2b2", "e2boss", "e3b1", "e3b2", "e3boss"], quiet = () => 0;
// 帯におさまる長さ
for (const [, t] of src.matchAll(/(?:open|match|again|kept|broke|half): "([^"]+)"/g)) assert(t.length <= 20, t);
for (const [, l] of src.matchAll(/(?:steady|long|yure|land|just|peril|stand|alone): \[([^\]]+)\]/g)) for (const [, t] of l.matchAll(/"([^"]+)"/g)) assert(t.length <= 22, t);
// どの戦いにも、第一声・つないだ・とぎれた がある。気持ちに合う歌・前に歌った歌では、第一声が変わる
for (const id of [...ids, "free", undefined]) {
  const first = (o) => new Talk({ id, rnd: quiet, ...o }).view(0, true), a = first({}), b = first({ again: true });
  assert(a.text && a.who === null && a.text !== b.text, id);
  for (const k of ["kept", "broke"]) assert(new Talk({ id }).hear(k), id + k);
}
assert.notEqual(new Talk({ id: "b1", match: true }).view(0, true).text, new Talk({ id: "b1", again: true }).view(0, true).text);
// ほかの大事な文が出ている間は出ない。読めないうちに消えたら言いなおす。読めたら、言いなおさない
{ const t = new Talk({ id: "b1" }); assert.equal(t.view(0, false), null); const a = t.view(100, true); assert.equal(t.view(600, true), a); assert.equal(t.view(700, false), null); assert.equal(t.view(1200, true).text, a.text); assert.equal(t.view(2900, false), null); assert.equal(t.view(4000, true), null); }
// 一戦で話すのは4つまで（ボスは6つまで）。ほめるのは1つ（ボスは2つ）。同じことは二度言わない
for (const [boss, most, praise] of [[false, 4, 1], [true, 6, 2]]) {
  const t = new Talk({ id: "b1", boss }), said = [];
  for (let now = 0; now < 200e3; now += 100) { if (now % 5000 === 0) { t.praiseFor({ long: true, steady: true, land: true, techs: ["vibrato"] }, now); t.hear("kept", now); t.hear("broke", now); t.hear("half", now); t.hear("peril", now); t.hear("stand", now); } const x = t.view(now, true); if (x && x.id !== said.at(-1)?.id) said.push(x); }
  assert(said.length >= 3 && said.length <= most, said.length + ""); assert.equal(new Set(said.map((x) => x.text)).size, said.length);
  assert(said.every((x, i) => !i || x.at - said[i - 1].at >= 5000), "間をあける"); assert(t.praise >= -1e3 && Object.keys(t.used).filter((k) => ["steady", "long", "yure", "land"].includes(k)).length <= praise);
}
// 測れなかったことは、ほめない
assert.equal(new Talk({ id: "b1" }).praiseFor({ techs: [], long: false, steady: false }, 0), false);
{ const t = new Talk({ id: "e3b1" }); t.view(0, true); t.praiseFor({ long: true }, 9000); assert.match(t.view(9000, true).text, /息/); assert.equal(t.now.who, "藍"); }
// 歌い終わり: 前よりよくなった所だけを言う。下がったことは言わない
const ax = (o) => ({ settle: 0.5, smooth: 0.5, mood: 0.5, land: 0.5, ...o });
assert.equal(afterword({ id: "b1", count: 3, was: ax(), axes: ax({ land: 0.7 }) }).text, "3回目だね。前より、終わりがやさしいよ。");
assert(!/前より/.test(afterword({ id: "b1", count: 3, was: ax({ land: 0.9 }), axes: ax() }).text));
assert.match(afterword({ id: "b1", count: 2, acc: 0.8, wasAcc: 0.6 }).text, /2回目.*前より/); assert(!/前より/.test(afterword({ id: "b1", count: 2, acc: 0.6, wasAcc: 0.8 }).text));
assert.equal(afterword({ id: "b1", count: 1 }), null); assert(afterword({ id: "b1", count: 1, kept: [2, 2] }).text);
for (const id of ids) for (const k of ["settle", "smooth", "mood", "land"]) for (const count of [1, 2]) { const w = afterword({ id, count, was: count > 1 ? ax() : null, axes: ax({ [k]: 0.9 }) }); assert(w.text.length <= 32 && w.who === mateOf(id).name && w.face, w.text); if (w.who === "藍") assert(/(です|ました|でした)。$/.test(w.text), w.text); if (w.who === "陸") assert(!/よ。$|ね。$/.test(w.text), w.text); }
console.log("words: ok");
