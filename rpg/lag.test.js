// 遅れ合わせ: 遅れて届いた正しい歌は直り、でたらめな声・一本調子・音の外れた歌の点は甘くならない
import assert from "node:assert/strict";
import { Lag, known } from "./lag.js";
import { CLASSICS } from "./songbook.js";
let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
// late 秒遅れて届く声。how(音符, 時刻) = その人が出す高さ
const run = (song, late, how, from = 0) => {
  known.slip = from; const bps = song.bpm / 60, lag = new Lag(song, bps), first = song.notes[0].t; let moved = 0, k = 0;
  for (let s = first / bps; s < Math.min(song.end / bps, first / bps + 40); s += 0.05) {
    const t = (s - late) * bps, n = song.notes.find((x) => t >= x.t && t < x.t + x.len * 0.96); lag.add(s * bps, n ? how(n, t) : NaN);
    if (++k % 20 === 0 && lag.update()) moved++;
  }
  return { slip: lag.slip, moved, raw: lag.fit(from).rate, rate: lag.fit(lag.slip).rate };
};
const tab = [];
for (const song of CLASSICS) {
  const right = (n) => n.p + (rnd() - 0.5) * 0.3;
  for (const late of [0, 0.1, 0.2, 0.3]) {
    const r = run(song, late, right); assert(r.rate >= 0.8, `${song.title} ${late}秒 ${r.raw.toFixed(2)}→${r.rate.toFixed(2)} 直し${r.slip}`); if (!late) assert(Math.abs(r.slip) <= 0.05, song.title + " 遅れていない声は動かさない " + r.slip);
    if (late === 0.2) tab.push([r.raw, r.rate]);
  }
  // 有線に戻したら、遅れも戻る
  const back = run(song, 0, right, 0.25); assert(back.rate >= 0.8, song.title + " もどる " + JSON.stringify(back));
  // でたらめ・一本調子・いつも1音高い歌・半分だけ合っている歌: 点は上がらない（上がっても、わずか）
  const walk = []; let x = 62; for (let i = 0; i < 4000; i++) walk.push((x += (rnd() - 0.5) * 1.2));
  for (const [name, how] of [["でたらめ", () => 55 + rnd() * 14], ["ふらふら", (n, t) => walk[Math.abs(Math.floor(t * 8)) % 4000]], ["一本調子", () => song.notes[0].p], ["1音高い", (n) => n.p + 1.4], ["半分", (n) => n.p + (song.notes.indexOf(n) % 2 ? 0 : 2)]]) {
    const r = run(song, 0, how); assert(r.rate - r.raw < 0.12, `${song.title} ${name} ${r.raw.toFixed(2)}→${r.rate.toFixed(2)} 直し${r.slip}`);
  }
}
const mean = (k) => (tab.reduce((a, r) => a + r[k], 0) / tab.length).toFixed(2);
console.log(`lag ok ${CLASSICS.length}曲 0.2秒遅れ ${mean(0)}→${mean(1)}`);
