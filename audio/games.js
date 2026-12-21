// ミニゲームの判定（実際のマイク入力・タップ時刻から計算する）
// 音程ゲーム: 目標の音の ±tolerance セント以内に入っていた時間の割合
export function pitchGame(samples, target, { tolerance = 50, hold = 2 } = {}) {
  const voiced = samples.filter((s) => Number.isFinite(s.p));
  if (!voiced.length) return { measured: false, reason: "声が検出できませんでした" };
  let inside = 0,
    best = 0,
    run = 0;
  const hop = samples.length > 1 ? samples[1].t - samples[0].t : 0.04;
  for (const s of samples) {
    let e = Number.isFinite(s.p) ? (s.p - target) * 100 : NaN;
    if (Number.isFinite(e)) e -= 1200 * Math.round(e / 1200);
    if (Math.abs(e) <= tolerance) {
      inside++;
      run += hop;
      best = Math.max(best, run);
    } else run = 0;
  }
  const errs = voiced.map((s) => {
    let e = (s.p - target) * 100;
    return Math.abs(e - 1200 * Math.round(e / 1200));
  });
  return { measured: true, hitRatio: inside / samples.length, longestHold: best, cleared: best >= hold, meanError: errs.reduce((a, b) => a + b, 0) / errs.length };
}
// リズムゲーム: 拍の時刻とタップ（または声の立ち上がり）時刻の差で判定。遅延補正は呼び出し側の latency（秒）
export function rhythmGame(beats, taps, { latency = 0, windows = [0.045, 0.09, 0.15] } = {}) {
  const used = new Set();
  const judge = beats.map((b) => {
    let best = null;
    taps.forEach((t, i) => {
      if (used.has(i)) return;
      const d = t - latency - b;
      if (Math.abs(d) <= windows[2] && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, i };
    });
    if (!best) return { beat: b, grade: "MISS" };
    used.add(best.i);
    const a = Math.abs(best.d);
    return { beat: b, offset: best.d, grade: a <= windows[0] ? "PERFECT" : a <= windows[1] ? "GREAT" : "GOOD" };
  });
  const pts = { PERFECT: 3, GREAT: 2, GOOD: 1, MISS: 0 };
  const hits = judge.filter((j) => j.grade !== "MISS");
  return {
    judge,
    score: Math.round((judge.reduce((s, j) => s + pts[j.grade], 0) / (beats.length * 3 || 1)) * 100),
    meanOffsetMs: hits.length ? Math.round((hits.reduce((s, j) => s + j.offset, 0) / hits.length) * 1000) : null,
    extraTaps: taps.length - used.size,
  };
}
