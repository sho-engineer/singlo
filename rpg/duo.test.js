// ふたりで歌う: 交代の区切り・サビはいっしょに・バトン・結果でくらべない
import assert from "node:assert/strict";
import { BATON, FRIEND, JOIN, Relay, goodOf, label, pairOf, partsOf, passesOf } from "./duo.js";
import { CLASSICS } from "./songbook.js";
import { SONGS } from "./songs.js";
import { pagesOf } from "../phrase.js";
for (const s of [...CLASSICS, ...Object.values(SONGS)]) {
  const secs = pagesOf(s).map((p) => ((p.b - p.a) * 60) / s.bpm), who = partsOf(secs), say = s.title + " " + who.join("");
  assert.equal(who.length, secs.length); assert.equal(who[0], 0, say); assert(who.includes(1), "ともだちの番がある " + say); assert.equal(who.at(-1), JOIN, "さいごは、ふたりで " + say);
  const runs = who.reduce((a, w, i) => (i && w === who[i - 1] ? (a.at(-1)[1] += secs[i]) : a.push([w, secs[i]]), a), []); assert.equal(runs.length - 1, passesOf(who)); assert(runs.every(([, t]) => t >= Math.min(4, secs.reduce((a, b) => a + b) / 5)), "あわただしい交代はしない " + say + runs.map((x) => x[1].toFixed(1)));
  assert(runs.slice(0, -1).every(([w], i) => w === i % 2), "ひとりずつ順番に " + say);
}
assert.deepEqual(partsOf([4.6, 4.6, 4.6, 4.6]), [0, 1, 2, 2]); assert.deepEqual(partsOf(Array(8).fill(4)), [0, 0, 1, 1, 0, 0, 2, 2]); assert.deepEqual(partsOf([3, 3, 3]), [0, 1, 2]);
// サビだけ: ひとり → ともだち → さいごまでふたり
const sing = (r, sec) => { for (let i = 0; i < sec * 20; i++) r.sing(0.05); };
const a = new Relay(); assert.equal(a.join(), null, "サビだけなら、サビに入っても、まだひとり"); sing(a, 5); assert(!a.soon && !a.due); sing(a, 1); assert(a.soon && !a.due); sing(a, 2.1); assert(a.due); assert.equal(a.next, 1); assert.equal(a.pass(), 1); assert(!a.due); sing(a, 8.1); assert.equal(a.pass(), JOIN); sing(a, 90); assert(!a.due, "ふたりになったら、さいごまで"); assert.equal(a.passes, 2);
// はじめから: 交代 → サビはふたり → また交代
const b = new Relay({ long: true }); sing(b, 14.1); assert.equal(b.pass(), 1); sing(b, 3); assert.equal(b.join(), JOIN); assert.equal(b.join(), null); sing(b, 16.1); assert(b.due); assert.equal(b.pass(), 0, "サビの前に歌っていなかった人から"); sing(b, 14.1); assert.equal(b.pass(), 1);
// バトン: 交代のすぐあとの1回だけ
assert(!new Relay().land(true)); const c = new Relay(); c.pass(); assert.equal(c.land(false), false); assert.equal(c.land(true), false); c.pass(); assert(c.land(true)); assert(!c.land(true)); assert.deepEqual([c.passes, c.made], [2, 1]); assert(BATON > 1 && BATON < 1.5);
const team = pairOf({ hero: "hero_f", name: "" }); assert.deepEqual(team.map((x) => x.hero), ["hero_f", "hero_m"]); assert.equal(team[0].name, "ハル"); assert.equal(team[1].name, FRIEND, "ともだちは、物語の人物として出さない"); assert.equal(label(team, 1), FRIEND); assert.equal(label(team, JOIN), "ふたりで");
assert.deepEqual(goodOf([{ who: 0, score: 0.5, word: "a" }, { who: 0, score: 0.9, word: "b" }, { who: 2, score: 1, word: "c" }, { who: 1, score: null, word: "d" }]), ["b", null]);
console.log("duo: ok");
