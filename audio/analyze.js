// 音声ファイル・歌声の分析: 音程の軌跡、旋律（音符）、テンポ、キー、音域、そして歌唱の6観点
// （音程・リズム・安定性・抑揚・ロングトーン・ビブラート）。すべて実際の波形から計算する。
import { yin } from "../sound.js";
import { rms, median, quantile } from "./dsp.js";

// 一定間隔で音程を測る。pitch は MIDI 番号（小数）、無声・無音は NaN
export function pitchTrack(samples, sampleRate, { hop = 0.02, size = 2048, gate = 0.009 } = {}) {
  const step = Math.round(hop * sampleRate),
    out = [];
  for (let at = 0; at + size <= samples.length; at += step) {
    const frame = samples.subarray(at, at + size),
      r = rms(frame),
      { pitch } = yin(frame, sampleRate, gate);
    out.push({ t: (at + size / 2) / sampleRate, p: Number.isFinite(pitch) && pitch > 30 && pitch < 100 ? pitch : NaN, rms: r });
  }
  return out;
}

// 軌跡を音符に分ける（半音のずれが続いたら別の音、0.08秒未満は捨てる）
export function segmentNotes(track, { minDur = 0.08 } = {}) {
  const notes = [];
  let cur = null;
  const close = () => {
    if (cur && cur.end - cur.start >= minDur) notes.push({ start: cur.start, dur: cur.end - cur.start, p: Math.round(median(cur.ps)) });
    cur = null;
  };
  const hop = track.length > 1 ? track[1].t - track[0].t : 0.02;
  for (const f of track) {
    if (!Number.isFinite(f.p)) {
      close();
      continue;
    }
    if (cur && Math.abs(f.p - median(cur.ps.slice(-5))) < 0.7) {
      cur.ps.push(f.p);
      cur.end = f.t + hop;
    } else {
      close();
      cur = { start: f.t, end: f.t + hop, ps: [f.p] };
    }
  }
  close();
  return notes;
}

// テンポ: 音量の立ち上がり（onset）の周期を自己相関で探す（60〜200 BPM）
export function estimateTempo(samples, sampleRate) {
  const hop = Math.round(sampleRate * 0.01),
    env = [];
  for (let at = 0; at + hop <= samples.length; at += hop) env.push(rms(samples, at, at + hop));
  const flux = env.map((x, i) => Math.max(0, x - (env[i - 1] ?? x)));
  const mean = flux.reduce((s, x) => s + x, 0) / (flux.length || 1);
  const f = flux.map((x) => x - mean);
  let best = null;
  for (let bpm = 60; bpm <= 200; bpm += 0.5) {
    const lag = 6000 / bpm; // 10ms 単位
    let s = 0;
    for (let i = 0; i + lag * 2 < f.length; i++) {
      const a = f[i],
        b = f[Math.round(i + lag)],
        c = f[Math.round(i + lag * 2)];
      s += a * b + a * c * 0.5;
    }
    if (!best || s > best.s) best = { bpm, s };
  }
  if (!best || best.s <= 0) return { bpm: null, confidence: 0 };
  let bpm = best.bpm;
  while (bpm < 70) bpm *= 2;
  while (bpm > 180) bpm /= 2;
  return { bpm: Math.round(bpm * 10) / 10, confidence: Math.min(1, best.s / (f.reduce((s, x) => s + x * x, 0) || 1)) };
}

// キー: 音の長さで重みをつけた音名分布と Krumhansl のキープロファイルの相関
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
export const NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"];
const corr = (a, b) => {
  const ma = a.reduce((s, x) => s + x, 0) / 12,
    mb = b.reduce((s, x) => s + x, 0) / 12;
  let n = 0,
    da = 0,
    db = 0;
  for (let i = 0; i < 12; i++) {
    n += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return n / Math.sqrt(da * db || 1);
};
export function estimateKey(notes) {
  const hist = new Array(12).fill(0);
  notes.forEach((n) => (hist[((Math.round(n.p) % 12) + 12) % 12] += n.dur ?? n.len ?? 1));
  if (hist.every((x) => !x)) return null;
  let best = null;
  for (let tonic = 0; tonic < 12; tonic++)
    for (const [mode, prof] of [["major", MAJOR], ["minor", MINOR]]) {
      const r = corr(hist, prof.map((_, i) => prof[(i - tonic + 12) % 12]));
      if (!best || r > best.r) best = { tonic, mode, r };
    }
  return { tonic: best.tonic, mode: best.mode, name: NAMES[best.tonic] + (best.mode === "minor" ? "m" : ""), confidence: Math.max(0, best.r) };
}
export function scaleOf(key) {
  const steps = key?.mode === "minor" ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  return steps.map((s) => ((key?.tonic ?? 0) + s) % 12);
}

// 音域: 安定して出ている音の 5〜95% を「出せる範囲」、20〜80% を「楽に出せる範囲」とする
export function vocalRange(track) {
  const ps = track.filter((f) => Number.isFinite(f.p)).map((f) => f.p);
  if (ps.length < 25) return null;
  return { low: quantile(ps, 0.05), high: quantile(ps, 0.95), comfortLow: quantile(ps, 0.2), comfortHigh: quantile(ps, 0.8), samples: ps.length };
}

// ビブラート: 0.35秒以上続く音で、音程の揺れが 4〜8Hz・振幅 20〜150 セントなら検出
export function vibrato(track) {
  const hop = track.length > 1 ? track[1].t - track[0].t : 0.02,
    runs = [];
  let cur = [];
  for (const f of track) {
    if (Number.isFinite(f.p) && (!cur.length || Math.abs(f.p - cur.at(-1).p) < 1)) cur.push(f);
    else {
      if (cur.length) runs.push(cur);
      cur = Number.isFinite(f.p) ? [f] : [];
    }
  }
  if (cur.length) runs.push(cur);
  const found = [];
  for (const r of runs) {
    if (r.length * hop < 0.35) continue;
    // 移動平均を引いて揺れだけを取り出し、ゼロ交差から速さを求める
    const w = Math.max(3, Math.round(0.25 / hop));
    const dev = r.map((f, i) => {
      const a = r.slice(Math.max(0, i - (w >> 1)), i + (w >> 1) + 1);
      return (f.p - a.reduce((s, x) => s + x.p, 0) / a.length) * 100;
    });
    let crossings = 0;
    for (let i = 1; i < dev.length; i++) if (Math.sign(dev[i]) !== Math.sign(dev[i - 1]) && dev[i] !== 0) crossings++;
    const rate = crossings / 2 / (r.length * hop),
      extent = 2 * Math.sqrt(2) * Math.sqrt(dev.reduce((s, x) => s + x * x, 0) / dev.length);
    if (rate >= 4 && rate <= 8 && extent >= 20 && extent <= 150) found.push({ t: r[0].t, dur: r.length * hop, rate, extent });
  }
  return found;
}

// 歌声の総合分析。ref（お手本の音符: {start,dur,p} 秒・MIDI）があれば音程とリズムも測る。
// 測れない項目は null と理由を返す（推測で埋めない）。
export function analyzeVoice(track, ref = null, { latency = 0 } = {}) {
  const hop = track.length > 1 ? track[1].t - track[0].t : 0.02,
    voiced = track.filter((f) => Number.isFinite(f.p)),
    total = track.length * hop,
    reasons = {};
  const out = { duration: total, voicedSec: voiced.length * hop, items: {}, reasons };
  if (voiced.length * hop < 1) {
    for (const k of ["pitch", "rhythm", "stability", "dynamics", "longtone", "vibrato"]) {
      out.items[k] = null;
      reasons[k] = "声がほとんど入っていません（無音）";
    }
    return out;
  }
  const notes = segmentNotes(track);
  // 音程: お手本との差（オクターブ違いは同じ音として扱う）
  if (ref?.length) {
    const errs = [];
    for (const f of voiced) {
      const n = ref.find((n) => f.t - latency >= n.start && f.t - latency < n.start + n.dur);
      if (!n) continue;
      let e = (f.p - n.p) * 100;
      e -= 1200 * Math.round(e / 1200);
      errs.push(Math.abs(e));
    }
    out.items.pitch = errs.length > 10 ? Math.max(0, 1 - median(errs) / 200) : null;
    if (out.items.pitch == null) reasons.pitch = "お手本の音符と重なる歌声が少なすぎます";
    // リズム: 各お手本音符の歌い出しの遅れ（マイク遅延を引いたあと）
    const offs = [];
    for (const n of ref) {
      // 前の音から続けて歌っていても区別できるよう、「その音の高さ」で歌い始めた時刻を探す
      const first = voiced.find((f) => {
        if (f.t - latency < n.start - 0.25 || f.t - latency >= n.start + Math.min(0.5, n.dur)) return false;
        const e = (f.p - n.p) * 100;
        return Math.abs(e - 1200 * Math.round(e / 1200)) < 100;
      });
      if (first) offs.push(Math.abs(first.t - latency - n.start));
    }
    out.items.rhythm = offs.length >= 3 ? Math.max(0, 1 - median(offs) / 0.3) : null;
    if (out.items.rhythm == null) reasons.rhythm = "歌い出しを比べられる音符が3つ未満です";
  } else {
    out.items.pitch = out.items.rhythm = null;
    reasons.pitch = reasons.rhythm = "お手本（旋律）がないため測れません";
  }
  // 安定性: 各音符の中での音程のばらつき
  const spreads = notes
    .filter((n) => n.dur >= 0.2)
    .map((n) => {
      const fs = voiced.filter((f) => f.t >= n.start && f.t < n.start + n.dur).map((f) => f.p * 100);
      const m = fs.reduce((s, x) => s + x, 0) / fs.length;
      return Math.sqrt(fs.reduce((s, x) => s + (x - m) ** 2, 0) / fs.length);
    });
  out.items.stability = spreads.length ? Math.max(0, 1 - median(spreads) / 60) : null;
  if (out.items.stability == null) reasons.stability = "0.2秒以上続く音がありません";
  // 抑揚: 声の大きさの幅（dB）。雑音の床が高いと測れない
  const noise = quantile(track.filter((f) => !Number.isFinite(f.p)).map((f) => f.rms), 0.5) || 1e-4;
  const levels = voiced.map((f) => 20 * Math.log10(f.rms + 1e-9));
  const range = quantile(levels, 0.9) - quantile(levels, 0.1);
  const snr = 20 * Math.log10(quantile(voiced.map((f) => f.rms), 0.5) / noise);
  out.snr = snr;
  out.items.dynamics = snr >= 10 ? Math.min(1, range / 12) : null;
  if (out.items.dynamics == null) reasons.dynamics = `周りの雑音が大きく、声との差が ${snr.toFixed(1)}dB しかありません`;
  // ロングトーン: 1秒以上の音の中で、音程が ±30 セントに収まっている割合
  const longs = notes.filter((n) => n.dur >= 1);
  out.items.longtone = longs.length
    ? longs.reduce((s, n) => {
        const fs = voiced.filter((f) => f.t >= n.start && f.t < n.start + n.dur);
        return s + fs.filter((f) => Math.abs(f.p - n.p) * 100 <= 30).length / fs.length;
      }, 0) / longs.length
    : null;
  if (out.items.longtone == null) reasons.longtone = "1秒以上のばす音がありません";
  const vib = vibrato(track);
  out.vibrato = vib;
  out.items.vibrato = Math.min(1, vib.reduce((s, v) => s + v.dur, 0) / 3);
  out.notes = notes;
  out.range = vocalRange(track);
  out.key = estimateKey(notes);
  return out;
}
