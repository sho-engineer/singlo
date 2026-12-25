// 話のおわりに流す、自分の歌声。メモリーの中だけに置く。どこにも送らず、保存もしない（画面を閉じれば消える）
import { echoOf } from "./lolo.js";
export const SPAN = 13; // 流す長さ（秒）
const kept = {}; // { 話の番号: { blob, end, title } }
let turn = {};
// 同じ話では、あとの戦いの声を使う（いちばん最後が、ボスの歌になる）
export function keepVoice(ep, take) { if (ep && take?.blob) kept[ep] = take; }
export function dropVoice(ep, take) { if (!take || kept[ep] === take) delete kept[ep]; }
export const hasVoice = (ep) => !!kept[ep];
// いちばん心地よかったフレーズが、終わり近くに来るように切りとる。頭と終わりは、声のない所まで広げる
export function clipOf(x, rate, end, sec = SPAN) {
  const all = x.length / rate, len = Math.min(sec, all), to = Math.min(all, Math.max(len, (end ?? all) + 0.6)), hop = Math.round(rate * 0.02);
  let a = Math.round((to - len) * rate), b = Math.round(to * rate);
  const loud = (i) => { let s = 0; for (let k = i; k < i + hop; k++) s += (x[k] || 0) ** 2; return Math.sqrt(s / hop); };
  let top = 0; for (let i = a; i + hop < b; i += hop) top = Math.max(top, loud(i));
  if (top < 0.003) return null; // 声が入っていない
  for (let n = 0; n < 75 && a > hop && loud(a) > top * 0.12; n++) a -= hop; // 歌の途中から始めない（1.5秒まで）
  return { from: a, to: b, top };
}
// 流す大きさ。歌っている間の平均でそろえ、題の曲から急に大きくならないようにする。いちばん大きい所は、いままでの上限まで
export function level(x, rate, { from, to, top }) {
  const hop = Math.round(rate * 0.02); let sum = 0, n = 0;
  for (let i = from; i + hop <= to; i += hop) { let s = 0; for (let k = i; k < i + hop; k++) s += x[k] ** 2; if (Math.sqrt(s / hop) > top * 0.15) { sum += s; n += hop; } }
  return Math.min(9, 0.2 / top, n ? 0.08 / Math.sqrt(sum / n) : 9);
}
// 画面の線に使う、声の大きさ（0〜1）
export const wave = (x, from, to, top, n = 64) => Array.from({ length: n }, (_, i) => { const a = from + Math.floor(((to - from) * i) / n), b = from + Math.floor(((to - from) * (i + 1)) / n); let s = 0; for (let k = a; k < b; k++) s += x[k] ** 2; return Math.min(1, Math.sqrt(s / Math.max(1, b - a)) / top); });
// 流せる形にする。録音が読めない・声が入っていないときは null
export const takeOf = (ep) => kept[ep] || null;
export const openMine = (ep, ctx) => openTake(kept[ep], ctx);
export async function openTake(take, ctx) {
  if (!take || !ctx) return null;
  try {
    if (!take.ready) {
      const buf = await ctx.decodeAudioData(await (await take.blob).arrayBuffer()), x = buf.getChannelData(0), c = clipOf(x, buf.sampleRate, take.end);
      if (!c) return null;
      take.ready = { buf, at: c.from / buf.sampleRate, sec: (c.to - c.from) / buf.sampleRate, gain: level(x, buf.sampleRate, c), wave: wave(x, c.from, c.to, c.top) };
    }
    return { ...take.ready, title: take.title };
  } catch { return null; }
}
// 少しだけ部屋の響きをつけて流す。戻り値は、止める関数
export function playMine(ctx, out, m) {
  stopMine();
  const s = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain(), wet = ctx.createGain(), room = echoOf(ctx), t = ctx.currentTime + 0.05;
  s.buffer = m.buf; low.type = "highpass"; low.frequency.value = 90; wet.gain.value = 0.55;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(m.gain, t + 0.35); g.gain.setValueAtTime(m.gain, t + Math.max(0.4, m.sec - 1.1)); g.gain.linearRampToValueAtTime(0, t + m.sec);
  s.connect(low).connect(g); g.connect(out); g.connect(room).connect(wet).connect(out); s.start(t, m.at, m.sec + 0.05);
  turn = { stop: () => { const n = ctx.currentTime; g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, 0.06); try { s.stop(n + 0.4); } catch { /* もう終わっている */ } } };
  return stopMine;
}
export function stopMine() { turn.stop?.(); turn = {}; }
