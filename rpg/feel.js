// 聴き心地: 原曲どおりかではなく「聴いていて心地よいか」を、マイクで測れた歌声だけから求める（AIではなく端末内の計算）。
// 声の高さや大きさそのものは評価しない。重みは制作者が決めた仮の値で、人の感じ方との一致はまだ検証していない
import { STEP, voiceParts, segments, keyOf } from "../freescore.js";
import { detect } from "../technique.js";
export const FEEL_VERSION = 1;
const unit = (x) => Math.max(0, Math.min(1, x)), avg = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1),
  mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], sd = (a) => { const m = avg(a); return Math.sqrt(avg(a.map((x) => (x - m) ** 2))); };
export const AXES = { settle: "まとまり", smooth: "なめらかさ", mood: "表情", land: "語尾の余韻" };
export const PRAISE = { settle: "すっと馴染んだ", smooth: "なめらかに届いた", mood: "表情が揺さぶった", land: "余韻が残った" };
const WEIGHT = { settle: 0.35, smooth: 0.25, mood: 0.25, land: 0.15 };
export const FEELS = ["あたたまり中", "いい感じ", "心地いい", "心に残る"];
export const feelOf = (x) => (x >= 0.78 ? 3 : x >= 0.6 ? 2 : x >= 0.4 ? 1 : 0);

// 今まで歌った音の長さから、その歌がよりどころにしている7音を推定する。決めきれないときは null
export function scaleOf(frames, off) {
  const c = Array(12).fill(0), segs = segments(frames);
  for (const s of segs) c[((Math.round(mid(s.p) - off) % 12) + 12) % 12] += s.p.length;
  return segs.length >= 8 && c.filter(Boolean).length >= 4 ? keyOf(c)?.scale ?? null : null;
}
const events = (frames) => detect([...frames, { pitch: NaN }].map((f, i) => ({ t: i * STEP, p: f.pitch })));
// 揺れの周期がそろっているか: 0.7秒ごとに、ひとつの正弦波で説明できる割合（0〜1）の中央値。不規則な震えをビブラートと取り違えない
function regular(frames, e) {
  const p = frames.slice(Math.round(e.t / STEP), Math.round((e.t + e.dur) / STEP) + 1).map((f) => f.pitch).filter(Number.isFinite), N = Math.min(12, p.length), out = [];
  for (let i = 0; i + N <= p.length; i += 4) {
    const w = p.slice(i, i + N), m = avg(w), all = w.reduce((t, x) => t + (x - m) ** 2, 0) || 1;
    let best = 0;
    for (let hz = 4; hz <= 8; hz += 0.25) {
      let a = 0, b = 0;
      w.forEach((x, k) => { a += (x - m) * Math.cos(2 * Math.PI * hz * k * STEP); b += (x - m) * Math.sin(2 * Math.PI * hz * k * STEP); });
      best = Math.max(best, (2 / N) * (a * a + b * b) / all);
    }
    out.push(best);
  }
  return out.length ? mid(out) : 0;
}
export function feel(frames, { off, scale } = {}) {
  const v = voiceParts(frames, off), seconds = v.voiced.length * STEP;
  if (seconds < 1.2 || !v.segs.length) return null;
  const ev = events(frames).filter((e) => e.type !== "vibrato" || regular(frames, e) >= 0.72), vib = ev.filter((e) => e.type === "vibrato"), inVib = (s) => vib.some((e) => s.at * STEP < e.t + e.dur && (s.at + s.p.length) * STEP > e.t),
    total = v.segs.reduce((t, s) => t + s.p.length, 0), mean = (f) => v.segs.reduce((t, s) => t + f(s) * s.p.length, 0) / total;
  // まとまり: 長くいる音が、その歌の音階に落ち着いているか。揺らして歌う幅（25セント）までは減点しない
  const settle = mean((s) => {
    const p = mid(s.p) - v.off, near = Math.round(p), out = scale && !scale.includes(((near % 12) + 12) % 12);
    return unit(1 - (Math.abs(p - near) * 100 - 15) / 30) * (out ? 0.35 : 1);
  });
  // なめらかさ: 1音の中の細かな震え。ビブラートは震えに数えない。震えで音が途切れて「音」にならなかった分も下げる
  const calm = (s) => (inVib(s) ? 1 : unit(1 - (sd(s.p) * 100 - 14) / 46)), kept = unit(total / v.voiced.length / 0.85), smooth = mean(calm) * kept;
  const techs = [...new Set(ev.map((e) => e.type))].filter((t) => kept > 0.8 || t === "vibrato"); // 声が乱れている間の動きは、技に数えない
  const mood = unit(0.25 + v.dynamics * 0.75 + techs.length * 0.25);
  // 語尾: 最後の音を置いて終われたか
  const last = v.segs.at(-1), land = unit((last.p.length * STEP) / 0.5) * calm(last) * kept;
  const keys = v.segs.map((s) => Math.round(mid(s.p))), kinds = new Set(keys).size, move = [0, 0.4, 0.7][kinds] ?? 1; // 同じ高さの声だけでは弱い
  const axes = { settle, smooth, mood, land }, base = Object.entries(WEIGHT).reduce((t, [k, w]) => t + axes[k] * w, 0);
  return { score: unit(base * move), base, move, axes, best: Object.keys(axes).reduce((a, b) => (axes[b] > axes[a] + 1e-6 ? b : a)), techs, seconds, notes: v.segs.length, kinds, span: Math.max(...keys) - Math.min(...keys),
    steady: settle >= 0.8 && smooth >= 0.6, long: Math.max(...v.segs.map((s) => s.p.length)) * STEP >= 0.8 };
}
// 1曲のまとめ。歌声が10秒未満なら測定不能（null）
export function summary(phrases) {
  const sec = phrases.reduce((t, p) => t + p.seconds, 0);
  if (sec < 10) return null;
  const w = (f) => phrases.reduce((t, p) => t + f(p) * p.seconds, 0) / sec, axes = Object.fromEntries(Object.keys(AXES).map((k) => [k, w((p) => p.axes[k])])), score = w((p) => p.score);
  return { level: feelOf(score), axes, best: phrases.reduce((a, b) => (b.score > a.score ? b : a)) };
}
