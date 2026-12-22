// node technique.test.js: テクニック検出と加点の試験（40ms間隔の合成音高）
import assert from "node:assert/strict";
import { detect, bonus } from "./technique.js";
const dt = 0.04;
const make = (sec, f, t0 = 0) => Array.from({ length: Math.round(sec / dt) }, (_, i) => ({ t: t0 + i * dt, p: f(i * dt) }));
const count = (ev, type) => ev.filter((e) => e.type === type).length;
// 毎回同じ乱数で、500通りの声の震えを試す
let seed = 1;
const jitter = (p) => p + ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.06;
for (let i = 0; i < 500; i++) {
  const e = detect(make(1.5, (t) => (Math.abs(t - 0.72) < 0.05 ? 60.9 : jitter(60))));
  assert.deepEqual(e.map((x) => x.type), ["kobushi"], i + JSON.stringify(e));
  assert.equal(detect(make(2, () => jitter(60))).length, 0);
}
// いろいろな速さ・深さのビブラートは、震えがあっても検出する
for (const rate of [4.6, 5.5, 6.5, 7.5]) for (const depth of [0.25, 0.5, 1]) for (let i = 0; i < 20; i++) {
  const e = detect(make(2, (t) => jitter(60) + depth * Math.sin(2 * Math.PI * rate * t + i))).filter((x) => x.type === "vibrato");
  assert(e.reduce((s, x) => s + x.dur, 0) > 1, [rate, depth, i, JSON.stringify(e)].join(" "));
}
// まっすぐ
let ev = detect(make(2, () => jitter(60)));
assert.equal(ev.length, 0, JSON.stringify(ev));
// ビブラート
ev = detect(make(2, (t) => 60 + (t > 0.4 ? 0.5 * Math.sin(2 * Math.PI * 5.5 * t) : 0)));
const v = ev.filter((e) => e.type === "vibrato");
assert(v.length >= 1 && v.reduce((s, e) => s + e.dur, 0) > 1, JSON.stringify(ev));
assert.equal(count(ev, "kobushi") + count(ev, "shakuri"), 0, JSON.stringify(ev));
// しゃくり
ev = detect(make(1, (t) => (t < 0.16 ? 59 + t / 0.16 : jitter(60))));
assert.equal(count(ev, "shakuri"), 1, JSON.stringify(ev));
// こぶし
ev = detect(make(1.5, (t) => (Math.abs(t - 0.72) < 0.05 ? 60.9 : jitter(60))));
assert.equal(count(ev, "kobushi"), 1, JSON.stringify(ev));
// フォール
ev = detect(make(1.3, (t) => (t < 1 ? jitter(60) : 60 - ((t - 1) / 0.3) * 2.2)));
assert.equal(count(ev, "fall"), 1, JSON.stringify(ev));
// 音程の段差（一瞬で上がる）はしゃくりにしない
ev = detect([...make(0.6, () => jitter(60)), ...make(0.6, () => jitter(62), 0.6)]);
assert.equal(count(ev, "shakuri"), 0, JSON.stringify(ev));
// 加点
const b = bonus([{ type: "vibrato", t: 0, dur: 3, rate: 5.6, depth: 70 }, { type: "shakuri", t: 1 }, { type: "kobushi", t: 2 }, { type: "fall", t: 3 }], 20);
assert(b.total > 1.2 && b.total <= 5 && b.vibType === "標準・標準", JSON.stringify(b));
assert.equal(bonus([], 10).total, 0);
assert.equal(bonus(Array(100).fill({ type: "kobushi", t: 0 }).concat([{ type: "vibrato", t: 0, dur: 99, rate: 6, depth: 60 }], Array(50).fill({ type: "fall", t: 0 }), Array(50).fill({ type: "shakuri", t: 0 })), 100).total, 5);
console.log("vibrato, shakuri, kobushi, fall, bonus OK");
// 目標音（q）が変わる短い音符の上下はこぶしにしない
ev = detect(make(1.5, (t) => (Math.abs(t - 0.72) < 0.05 ? 60.9 : 60)).map((x) => ({ ...x, q: Math.abs(x.t - 0.72) < 0.05 ? 61 : 60 })));
assert.equal(count(ev, "kobushi"), 0, JSON.stringify(ev));
console.log("melody guard OK");
