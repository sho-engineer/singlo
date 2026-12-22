// node rpg/engine.test.js: 育成・歌唱力の記録・曲から戦いを作る仕組み
import assert from "node:assert/strict";
import { songs } from "../music.js";
import { SONGS } from "./songs.js";
import { generateBattle, boostOf, sectionsOf, DIFFICULTY, FOES } from "../engine/songbattle.js";
import { levelOf, need, statsOf, power, purePower, reward, WEIGHT, ITEMS, damageTaken } from "./hero.js";
import { strike } from "./core.js";
import { measure, better, compare, current, advise, AXES } from "./voice.js";

const all = [...songs, ...Object.values(SONGS)], types = new Set();
for (const s of all) for (const d of Object.keys(DIFFICULTY)) {
  const a = generateBattle(s, d), b = generateBattle(structuredClone(s), d);
  assert.deepEqual(a, b, s.title + ": 同じ条件なら同じ戦い");
  assert.equal(a.plan.length, new Set(a.plan.map((p) => p.k)).size);
  assert(a.hp > 0 && a.plan.some((p) => p.kind === "chorus") && a.plan.filter((p) => p.burst).length === 1, s.title);
  types.add(a.foe.id);
  // 目安のレベルで7割合えば勝てる。3割では勝てない
  const dmg = (acc) => a.plan.reduce((x, p) => x + strike({ acc, grade: "x", hero: { level: a.rec, rec: a.rec }, boost: boostOf(p) }).damage, 0);
  if (d !== "hard") assert(dmg(0.75) > a.hp, `${s.title} ${d}: ${dmg(0.75)} / ${a.hp}`);
}
assert(types.size >= 4, "曲によって敵の型が変わる: " + [...types]);
assert(generateBattle(songs[0], "hard").hp > generateBattle(songs[0], "easy").hp);
assert.equal(sectionsOf(SONGS.yoakeFull).guessed, false);
assert.equal(sectionsOf(songs[0]).guessed, true, "推定した区間は、推定と残す");
assert(FOES.every((f) => !/大声|高音/.test(f.weak)), "大声や無理な高音を攻略条件にしない");

assert(Math.abs(Object.values(WEIGHT).reduce((a, b) => a + b, 0) - 1) < 1e-9);
assert.equal(levelOf(0).level, 1);
assert.equal(levelOf(need(1)).level, 2);
assert.equal(levelOf(1e9).level, 50);
assert(statsOf(500, { mic: "mic1" }).atk > statsOf(500).atk);
const p = (o) => power({ acc: 0.6, level: 3, rec: 3, ...o }).total;
assert(p({ acc: 0.9 }) > p() && p({ level: 8 }) > p() && p({ better: 0.9 }) > p() && p({ equip: { mic: "mic1" } }) > p());
assert.equal(p({ better: null }), p({ better: 0.5 }), "初回は損も得もしない");
assert.equal(purePower(0.6), 0.6, "歌唱対戦では育成を使わない");
assert.equal(damageTaken(0.7, 10, 8), 0);
assert(damageTaken(0.2, 10, 8) > damageTaken(0.2, 10, 40));
const ph = (acc) => Array(4).fill({ acc });
assert.equal(reward({ base: 50, won: false, phrases: ph(null), first: true }).xp, 0, "無音では経験値が入らない");
assert(reward({ base: 50, won: true, phrases: ph(0.6), first: true }).xp > reward({ base: 50, won: true, phrases: ph(0.6), first: false }).xp);
assert(Object.values(ITEMS).every((i) => i.cost || i.from || /0$/.test(Object.keys(ITEMS).find((k) => ITEMS[k] === i))));

// 歌唱力: 測った値だけ
const song = songs[0], take = (err) => song.notes.flatMap((n) => Array.from({ length: Math.round(n.len * 12) }, (_, i) => ({ t: n.t + i / 12, n, e: err, rms: 0.1 + 0.02 * Math.sin(i) })));
assert.equal(measure(song, take(NaN), []), null, "無音は記録しない");
const good = measure(song, take(5), []), bad = measure(song, take(120), []);
assert(good.axes.acc > bad.axes.acc && good.low === 60 && good.high === 69);
assert(AXES.every(([k]) => good.axes[k] >= 0 && good.axes[k] <= 1));
const log = (list) => list.map((acc, i) => ({ ...good, at: i * 1000, axes: { ...good.axes, acc } }));
assert.equal(better(log([0.5, 0.6, 0.7]), song.id, 0, "solo"), null, "記録が足りないうちは出さない");
assert(better(log([0.5, 0.5, 0.5, 0.7, 0.7]), song.id, 0, "solo") > 0.6);
assert(better(log([0.8, 0.8, 0.1, 0.1, 0.8, 0.8]), song.id, 0, "solo") <= 0.51, "わざと低い記録を残しても、改善にならない");
assert.equal(better(log([0.5, 0.5, 0.5, 0.7]), song.id, 2, "solo"), null, "違うキーとは比べない");
assert.equal(compare(log([0.5, 0.6]), song.id, 0, null), null);
assert(compare(log([0.4, 0.4, 0.4, 0.7, 0.7, 0.7]), song.id, 0, null)[0].now > 0.6);
assert.equal(current([]), null);
assert(advise(log([0.1])).lesson[0]);
console.log("rpg engine: ok", [...types].join(" "));
