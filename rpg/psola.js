// 声の高さだけを変える（TD-PSOLA）。速さと声の色は、そのまま残る
// x: 音の波, sr: 1秒の点の数, f0(秒) → その時刻の高さ（Hz。0 = 息や間）, ratio: 高さの倍率
export function shift(x, sr, f0, ratio) {
  if (Math.abs(ratio - 1) < 0.001) return x;
  const N = x.length, IDLE = Math.round(sr * 0.006), marks = [], per = [], voiced = [];
  // 1. 声の1周期ごとに、同じ場所へ印をつける。いちばん低い音（基音）の波だけを取り出して、その山を数える
  const F = new Float32Array(N), STEP = Math.round(sr * 0.004); for (let i = 0; i < N; i++) F[i] = i % STEP ? F[i - 1] : f0(i / sr);
  const re = new Float32Array(N), im = new Float32Array(N), ph = new Float64Array(N); let p = 0;
  for (let i = 0; i < N; i++) { p += (2 * Math.PI * F[i]) / sr; ph[i] = p; re[i] = F[i] ? x[i] * Math.cos(p) : 0; im[i] = F[i] ? -x[i] * Math.sin(p) : 0; }
  for (const c of [re, im]) for (let turn = 0; turn < 2; turn++) { let v = 0; for (let i = 0; i < N; i++) c[i] = v += (c[i] - v) * Math.min(1, (F[i] || 200) / sr / 1.1); v = 0; for (let i = N - 1; i >= 0; i--) c[i] = v += (c[i] - v) * Math.min(1, (F[i] || 200) / sr / 1.1); }
  for (let i = 0, last = -IDLE, was = null; i < N; i++) {
    if (!F[i]) { was = null; if (i - last >= IDLE) { marks.push(i); per.push(IDLE); voiced.push(false); last = i; } continue; }
    const T = sr / F[i], a = ph[i] + Math.atan2(im[i], re[i]), u = a / (2 * Math.PI), k = u - Math.floor(u); // k が 1 → 0 に戻る所が、山
    if (was != null && was - k > 0.5 && i - last > T * 0.6) { marks.push(i); per.push(Math.round(T)); voiced.push(true); last = i; }
    else if (i - last > T * 1.5) { marks.push(i); per.push(Math.round(T)); voiced.push(true); last = i; }
    was = k;
  }
  // 2. 印のまわりを切り出し、新しい間隔で並べ直す
  const out = new Float32Array(N), sum = new Float32Array(N);
  for (let t = marks[0] || 0, k = 0; t < N && marks.length; ) {
    while (k + 1 < marks.length && Math.abs(marks[k + 1] - t) <= Math.abs(marks[k] - t)) k++;
    const T = per[k], c = marks[k], at = Math.round(t);
    for (let j = -T; j <= T; j++) { const a = c + j, b = at + j; if (a < 0 || a >= N || b < 0 || b >= N) continue; const w = 0.5 + 0.5 * Math.cos((Math.PI * j) / T); out[b] += x[a] * w; sum[b] += w; }
    t += voiced[k] ? T / ratio : T;
  }
  for (let i = 0; i < N; i++) out[i] /= Math.max(0.72, sum[i]);
  return out;
}
