import { detect, bonus } from "./technique.js";
// 正解メロディのない曲（YouTube）向けの採点
// frames: 約60msごとの { pitch: MIDI値 or NaN, rms, chroma?: 伴奏の12音の強さ, bgm?: 伴奏の音量 }
const avg = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1),
  sd = (a) => {
    const m = avg(a);
    return Math.sqrt(avg(a.map((x) => (x - m) ** 2)));
  },
  unit = (x) => Math.max(0, Math.min(1, x));

export const STEP = 0.06; // 秒
export const NAMES = ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"];

// 連続した有声音を、ほぼ同じ高さの区間（音符）に分ける
export function segments(frames) {
  const out = [];
  let cur = null,
    at = -1;
  for (const f of frames) {
    at++;
    if (!Number.isFinite(f.pitch)) {
      cur = null;
      continue;
    }
    if (cur) {
      const ref = cur.p[Math.floor(cur.p.length / 2)];
      if (Math.abs(f.pitch - ref) < 0.6) {
        cur.p.push(f.pitch);
        continue;
      }
    }
    out.push((cur = { p: [f.pitch], at }));
  }
  return out.filter((s) => s.p.length >= 3); // 0.18秒未満は経過音として除外
}

// 全体のずれ（A=440Hzからのチューニング差）を円周平均で推定
export function tuning(pitches) {
  let x = 0,
    y = 0;
  for (const p of pitches) {
    const a = 2 * Math.PI * (p - Math.round(p));
    x += Math.cos(a);
    y += Math.sin(a);
  }
  return Math.atan2(y, x) / (2 * Math.PI); // 半音単位 -0.5〜0.5
}

// 伴奏の12音の強さから調を推定（Krumhansl-Kessler）
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88],
  MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
function corr(a, b) {
  const ma = avg(a),
    mb = avg(b);
  let n = 0,
    da = 0,
    db = 0;
  for (let i = 0; i < 12; i++) {
    n += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return n / (Math.sqrt(da * db) || 1);
}
export function keyOf(chroma) {
  let best = { r: -2 };
  for (let k = 0; k < 12; k++)
    for (const [prof, minor] of [
      [MAJOR, false],
      [MINOR, true],
    ]) {
      const r = corr(
        chroma,
        prof.map((_, i) => prof[(i - k + 12) % 12]),
      );
      if (r > best.r) best = { r, k, minor };
    }
  if (!(best.r > 0.3)) return null;
  const steps = best.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  return {
    name: NAMES[best.k] + (best.minor ? " マイナー" : " メジャー"),
    scale: steps.map((x) => (x + best.k) % 12),
  };
}
export const key = (chroma) => keyOf(chroma)?.name ?? null;

// 1フレームの「伴奏との調和」: 今鳴っている和音の音なら1、曲のキーの音階内なら0.6、それ以外は0
export function harmony(pitch, chroma, scale) {
  if (!(Math.max(...chroma) > 0)) return null;
  const pc = ((Math.round(pitch) % 12) + 12) % 12;
  const top = chroma
    .map((v, i) => [v, i])
    .sort((a, b) => b[0] - a[0])
    .slice(0, 3)
    .map((x) => x[1]);
  if (top.includes(pc)) return 1;
  return scale?.includes(pc) ? 0.6 : 0;
}
export function sumChroma(frames) {
  const c = Array(12).fill(0);
  for (const f of frames) if (f.chroma && f.bgm > 0.004) f.chroma.forEach((v, i) => (c[i] += v));
  return c;
}

// 歌声だけから測れるもの（すべて0〜1）。1曲の採点にも、1フレーズの攻撃（rpg/open.js）にも同じ物差しを使う
export function voiceParts(frames, tuned) {
  const voiced = frames.filter((f) => Number.isFinite(f.pitch)),
    segs = segments(frames),
    off = tuned ?? tuning(segs.flatMap((s) => s.p));
  // 音程の正確さ: 各音符の中央値と、最も近い半音とのずれ（全体のずれは補正）
  const centsOff = segs.map((s) => {
    const m = [...s.p].sort((a, b) => a - b)[Math.floor(s.p.length / 2)] - off;
    return Math.abs(m - Math.round(m)) * 100;
  });
  const accuracy = unit(1 - (avg(centsOff) - 8) / 30);
  // 安定: 音符内の揺れ（標準偏差）
  const wobble = avg(segs.map((s) => sd(s.p) * 100));
  const stability = unit(1 - (wobble - 10) / 50);
  // ロングトーン: 0.6秒以上まっすぐ伸ばせた時間の割合
  const longSec = segs
    .filter((s) => s.p.length * STEP >= 0.6 && sd(s.p) * 100 < 35)
    .reduce((t, s) => t + s.p.length * STEP, 0);
  const sustain = unit(longSec / (voiced.length * STEP) / 0.4);
  // 抑揚: 音量の変化
  const levels = voiced.map((f) => f.rms);
  const dynamics = unit((sd(levels) / (avg(levels) || 1)) * 3);
  // 発声: 曲のうち歌っていた時間（休符を考えて5割で満点）
  const start = frames.findIndex((f) => Number.isFinite(f.pitch));
  const coverage = unit(voiced.length / (frames.length - start) / 0.5);
  return { voiced, segs, off, accuracy, wobble, stability, longSec, sustain, dynamics, coverage };
}
export function freeScore(frames) {
  if (frames.filter((f) => Number.isFinite(f.pitch)).length * STEP < 10) return null; // 歌声が10秒未満なら採点しない
  const { voiced, off, accuracy, wobble, stability, sustain, dynamics, coverage } = voiceParts(frames);
  // 伴奏との調和（タブの音を共有したときのみ）
  const song = keyOf(sumChroma(frames));
  const h = voiced
    .filter((f) => f.chroma && f.bgm > 0.004)
    .map((f) => harmony(f.pitch, f.chroma, song?.scale))
    .filter((x) => x != null);
  const withKey = h.length >= voiced.length * 0.3;
  const fit = withKey ? unit((avg(h) - 0.3) / 0.5) : null;
  const items = withKey
    ? [
        ["伴奏との調和", fit, 30],
        ["音程の正確さ", accuracy, 20],
        ["安定", stability, 15],
        ["ロングトーン", sustain, 10],
        ["抑揚", dynamics, 15],
        ["発声", coverage, 10],
      ]
    : [
        ["音程の正確さ", accuracy, 40],
        ["安定", stability, 20],
        ["ロングトーン", sustain, 15],
        ["抑揚", dynamics, 15],
        ["発声", coverage, 10],
      ];
  const parts = items.map(([name, v, max]) => ({ name, max, value: v * max }));
  const base = parts.reduce((s, p) => s + p.value, 0);
  const extra = bonus(
    detect(frames.map((f, i) => ({ t: i * STEP, p: f.pitch }))),
    voiced.length * STEP,
  );
  return {
    total: Math.min(100, base + extra.total),
    base,
    bonus: extra,
    parts,
    mode: withKey ? "key" : "simple",
    key: withKey ? song?.name ?? null : null,
    seconds: voiced.length * STEP,
    tuningCents: Math.round(off * 100),
    wobble: Math.round(wobble),
  };
}

// 伴奏のスペクトル（dB）を12音の強さに変換する
export function chromaFrom(db, sampleRate, fftSize) {
  const c = Array(12).fill(0),
    binHz = sampleRate / fftSize;
  for (let i = Math.ceil(80 / binHz); i < Math.min(db.length, 2000 / binHz); i++) {
    const p = 69 + 12 * Math.log2((i * binHz) / 440);
    const pc = ((Math.round(p) % 12) + 12) % 12;
    c[pc] += 10 ** (db[i] / 20);
  }
  return c;
}
