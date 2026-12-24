// 同じ歌なら、端末が速くても遅くても、同じ細かさで、同じ高さに測れる
import assert from "node:assert/strict"; import { Ear } from "./ear.js";
const SR = 48000, hz = (p) => 440 * 2 ** ((p - 69) / 12), tune = [[0, 60], [0.4, 64], [0.7, 67], [1.0, NaN], [1.3, 65], [1.5, 62], [2.4, 60]], at = (t) => tune.findLast((x) => x[0] <= t)?.[1] ?? NaN, wave = new Float32Array(SR * 3);
for (let i = 0, ph = 0; i < wave.length; i++) { const p = at(i / SR); if (Number.isFinite(p)) ph += (2 * Math.PI * hz(p)) / SR; wave[i] = Number.isFinite(p) ? 0.3 * Math.sin(ph) : 0; }
function sing(gaps, hop = 0.05) { // gaps = 何秒おきに読むか
  const ctx = { sampleRate: SR, currentTime: 0, createAnalyser: () => ({ getFloatTimeDomainData: (b) => { const e = Math.round(ctx.currentTime * SR); for (let i = 0; i < b.length; i++) b[i] = wave[e - b.length + i] || 0; } }), createMediaStreamSource: () => ({ connect() {} }) }, ear = new Ear(ctx, null, { hop }), all = [];
  ear.read(); for (let k = 0; ctx.currentTime < 2.9; k++) { ctx.currentTime += gaps[k % gaps.length]; all.push(...ear.read()); } return all;
}
const fast = sing([1 / 60]), slow = sing([0.25]), rough = sing([0.02, 0.31, 0.09, 0.55]), good = (l) => l.filter((s) => s.t < 2.8 && (Number.isFinite(at(s.t)) ? Math.abs(s.pitch - at(s.t)) < 0.3 : !Number.isFinite(s.pitch))).length / l.filter((s) => s.t < 2.8).length;
for (const l of [slow, rough]) for (const [i, s] of l.entries()) if (fast[i]) { assert(Math.abs(s.t - fast[i].t) < 0.001, "同じきざみ"); assert(Object.is(Number.isFinite(s.pitch), Number.isFinite(fast[i].pitch)) && !(Math.abs(s.pitch - fast[i].pitch) > 0.02), "同じ高さ " + s.t); }
assert(good(fast) > 0.85 && Math.abs(good(fast) - good(slow)) < 0.02, `合っている割合 ${good(fast)} ${good(slow)}`);
const stuck = sing([1.6]); assert(stuck.length > 20 && stuck.every((s) => s.back <= 0.66), "長く止まったら、たまっている分だけ"); // 1.6秒止まっても、壊れない
console.log("ear ok", good(fast).toFixed(3), good(slow).toFixed(3));
