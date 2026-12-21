// 歌声と伴奏の簡易分離（ステレオの「中央に定位した音」を歌声とみなす方式）。
// 機械学習の分離ではないため、中央に置かれた楽器（ベース・キックなど）も歌声側に残る。画面でもそう表示する。
import { fft, hann } from "./dsp.js";
export function separate(left, right, { size = 2048, onProgress } = {}) {
  if (!right) throw Error("ステレオの音源が必要です（モノラルは分離できません）");
  const n = left.length,
    hop = size / 4,
    win = hann(size),
    vocal = new Float32Array(n + size),
    accL = new Float32Array(n + size),
    accR = new Float32Array(n + size),
    norm = new Float32Array(n + size);
  const lr = new Float64Array(size),
    li = new Float64Array(size),
    rr = new Float64Array(size),
    ri = new Float64Array(size);
  const vr = new Float64Array(size),
    vi = new Float64Array(size);
  const total = Math.ceil(n / hop);
  for (let at = -size + hop, k = 0; at < n; at += hop, k++) {
    for (let i = 0; i < size; i++) {
      const j = at + i,
        w = win[i];
      lr[i] = j >= 0 && j < n ? left[j] * w : 0;
      rr[i] = j >= 0 && j < n ? right[j] * w : 0;
      li[i] = ri[i] = 0;
    }
    fft(lr, li);
    fft(rr, ri);
    for (let b = 0; b < size; b++) {
      // 左右が同じ大きさ・同じ位相ほど「中央」。その度合いを 0〜1 のマスクにする
      const cross = lr[b] * rr[b] + li[b] * ri[b],
        power = lr[b] ** 2 + li[b] ** 2 + rr[b] ** 2 + ri[b] ** 2 + 1e-12,
        m = Math.max(0, (2 * cross) / power) ** 4;
      vr[b] = ((lr[b] + rr[b]) / 2) * m;
      vi[b] = ((li[b] + ri[b]) / 2) * m;
      lr[b] -= vr[b];
      li[b] -= vi[b];
      rr[b] -= vr[b];
      ri[b] -= vi[b];
    }
    fft(vr, vi, true);
    fft(lr, li, true);
    fft(rr, ri, true);
    for (let i = 0; i < size; i++) {
      const j = at + i;
      if (j < 0 || j >= n) continue;
      vocal[j] += vr[i] * win[i];
      accL[j] += lr[i] * win[i];
      accR[j] += rr[i] * win[i];
      norm[j] += win[i] * win[i];
    }
    if (onProgress && k % 64 === 0) onProgress(k / total);
  }
  for (let j = 0; j < n; j++) {
    const g = norm[j] > 1e-6 ? 1 / norm[j] : 0;
    vocal[j] *= g;
    accL[j] *= g;
    accR[j] *= g;
  }
  onProgress?.(1);
  return { vocal: vocal.subarray(0, n), accompaniment: [accL.subarray(0, n), accR.subarray(0, n)], method: "center-channel-mask" };
}
