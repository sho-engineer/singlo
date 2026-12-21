// 音程補正（TD-PSOLA）: 声の周期ごとに波形を切り出し、目標の音程の間隔で並べ直す。
// 目標は「キーの音階で一番近い音」。strength=1 で完全に合わせ、0.5 なら半分だけ寄せる。
import { yin } from "../sound.js";
import { hann } from "./dsp.js";
export function correctPitch(samples, sampleRate, { scale = [0, 2, 4, 5, 7, 9, 11], strength = 1, target = null, onProgress } = {}) {
  const hop = Math.round(sampleRate * 0.01),
    size = 2048,
    n = samples.length,
    marks = [];
  // 10ms ごとの音程（無声部分はそのまま残す）
  const pitchAt = [];
  for (let at = 0; at < n; at += hop) {
    const f = samples.subarray(Math.max(0, at - size / 2), Math.max(0, at - size / 2) + size);
    pitchAt.push(f.length === size ? yin(f, sampleRate).pitch : undefined);
  }
  const snap = (p, t) => {
    if (target) {
      const q = target(t);
      if (Number.isFinite(q)) {
        let e = p - q;
        e -= 12 * Math.round(e / 12);
        return p - e;
      }
    }
    const pc = ((p % 12) + 12) % 12;
    let best = 0,
      bd = 99;
    for (const s of scale)
      for (const k of [-12, 0, 12]) {
        const d = Math.abs(s + k - pc);
        if (d < bd) [bd, best] = [d, s + k - pc];
      }
    return p + best;
  };
  const out = new Float32Array(n),
    weight = new Float32Array(n);
  let amark = 0, // 元の音の周期の目印（分析位置）
    dst = 0; // 出力の目印（合成位置）
  while (dst < n) {
    const k = Math.min(pitchAt.length - 1, Math.floor(dst / hop)),
      p = pitchAt[k];
    if (!Number.isFinite(p)) {
      // 無声: 10ms ずつそのまま写す
      for (let i = 0; i < hop && dst + i < n; i++) {
        out[Math.floor(dst) + i] += samples[Math.floor(dst) + i] || 0;
        weight[Math.floor(dst) + i] += 1;
      }
      dst = Math.floor(dst) + hop;
      amark = dst;
      continue;
    }
    const period = sampleRate / (440 * 2 ** ((p - 69) / 12)),
      goal = p + (snap(p, dst / sampleRate) - p) * strength,
      newPeriod = sampleRate / (440 * 2 ** ((goal - 69) / 12)),
      half = Math.round(period),
      w = hann(half * 2);
    // 出力位置に一番近い「元の周期の目印」から2周期分を取り出して重ねる
    while (amark + period / 2 < dst) amark += period;
    const a = Math.round(amark),
      o = Math.round(dst);
    for (let i = 0; i < half * 2; i++) {
      const si = a - half + i,
        oi = o - half + i;
      if (si < 0 || si >= n || oi < 0 || oi >= n) continue;
      out[oi] += samples[si] * w[i];
      weight[oi] += w[i];
    }
    dst += newPeriod;
    marks.push(dst);
    if (onProgress && marks.length % 500 === 0) onProgress(dst / n);
  }
  for (let i = 0; i < n; i++) if (weight[i] > 0.05) out[i] /= weight[i];
  onProgress?.(1);
  return out;
}
