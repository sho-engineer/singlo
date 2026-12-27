// まねっこのお手本。ロロの声ではなく、やわらかい笛の音で、ひとふしだけ鳴らす
import { hz } from "../sound.js";
import { echoOf } from "./lolo.js";
// notes: { t: 拍, len: 拍, p: 高さ }。at = はじめる時刻（秒）、sec = 1拍の秒数。戻り値は、止める関数
export function flute(ctx, out, notes, { at, sec, gain = 0.5 }) {
  const bus = ctx.createGain(), wet = ctx.createGain(), wave = ctx.createPeriodicWave(new Float32Array(5), Float32Array.of(0, 1, 0.16, 0.09, 0.02)), end = at + (notes.at(-1).t + notes.at(-1).len) * sec;
  bus.gain.value = gain; wet.gain.value = 0.3; bus.connect(out); bus.connect(echoOf(ctx)).connect(wet).connect(out);
  const on = notes.map((n) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), v = ctx.createOscillator(), d = ctx.createGain(), a = at + n.t * sec, len = Math.max(0.12, n.len * sec * 0.96), f = hz(n.p);
    o.setPeriodicWave(wave); o.frequency.setValueAtTime(f * 0.985, a); o.frequency.exponentialRampToValueAtTime(f, a + 0.05);
    v.frequency.value = 5.2; d.gain.setValueAtTime(0, a); if (len > 0.45) d.gain.linearRampToValueAtTime(f * 0.006, a + Math.min(len, 0.7)); v.connect(d).connect(o.frequency); // のばす音だけ、少しゆらす
    g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(0.5, a + 0.04); g.gain.linearRampToValueAtTime(0.38, a + Math.min(len * 0.6, 0.4)); g.gain.setTargetAtTime(0.0001, a + len - 0.05, 0.03);
    o.connect(g).connect(bus); o.start(a); v.start(a); o.stop(a + len + 0.2); v.stop(a + len + 0.2);
    return [o, v];
  });
  return () => { const now = ctx.currentTime; if (now > end + 0.3) return; bus.gain.setTargetAtTime(0, now, 0.03); for (const x of on.flat()) try { x.stop(now + 0.15); } catch { /* 停止済み */ } };
}
