// 外の音で戦う: 伴奏は聴かず、マイクに入る自分の歌声だけを測る。正解のメロディがないので「原曲どおりか」は判定しない
import { STEP, voiceParts, segments, tuning } from "../freescore.js";
import { detect } from "../technique.js";
const unit = (x) => Math.max(0, Math.min(1, x));

// 歌う前の数秒（伴奏だけ）から、声とみなす大きさを決める。
// 伴奏が大きすぎて声と分けられないときは clear: false（測定不能として扱い、対策を案内する）
export const CALIBRATE = 5; // 秒
export function calibrate(frames) {
  const level = frames.map((f) => f.rms).sort((a, b) => a - b), top = level[Math.floor(level.length * 0.95)] || 0,
    pitched = frames.filter((f) => Number.isFinite(f.pitch)).length / (frames.length || 1);
  const gate = Math.max(0.012, top * 1.8);
  return { gate, clear: gate < 0.09, leak: pitched > 0.15 };
}

// 1フレーズの点（0〜1）。簡易採点（freescore.js）と同じ物差し・同じ配点に、音の動きの少なさを引いて出す。
// 同じ高さで声を出し続けるだけでは強い攻撃にならない
export const MIN = 1.2; // 秒。これより短い声は測定不能
export function phraseScore(frames, tuned) {
  const v = voiceParts(frames, tuned), seconds = v.voiced.length * STEP;
  if (seconds < MIN || !v.segs.length) return { score: null, seconds };
  const base = 0.4 * v.accuracy + 0.2 * v.stability + 0.15 * v.sustain + 0.15 * v.dynamics + 0.1 * v.coverage;
  const keys = v.segs.map((s) => Math.round([...s.p].sort((a, b) => a - b)[s.p.length >> 1])), kinds = new Set(keys).size, move = [0, 0.4, 0.7][kinds] ?? 1;
  return { score: unit(base * move), base, move, seconds, notes: v.segs.length, kinds, span: Math.max(...keys) - Math.min(...keys), steady: v.accuracy >= 0.8 && v.stability >= 0.6, long: Math.max(...v.segs.map((s) => s.p.length)) * STEP >= 0.8,
    techs: [...new Set(detect([...frames, { pitch: NaN }].map((f, i) => ({ t: i * STEP, p: f.pitch }))).map((e) => e.type))] };
}

// 歌声を息つぎごとに区切る。前奏・間奏のように歌っていない時間は、どちらも攻撃しない
export class Phraser {
  constructor(gate = 0.012) {
    this.gate = gate;
    this.all = [];
    this.cur = [];
    this.voiced = this.quiet = 0;
    this.off = 0;
  }
  // 1フレーム（STEP 秒）を足す。フレーズが終わったら、その結果を返す
  add({ pitch, rms }) {
    const f = { pitch: Number.isFinite(pitch) && rms >= this.gate ? pitch : NaN, rms: rms || 0 }, on = Number.isFinite(f.pitch);
    this.all.push(f);
    if (!on && !this.voiced) return null;
    this.cur.push(f);
    if (on) (this.voiced += STEP), (this.quiet = 0);
    else this.quiet += STEP;
    const end = (this.voiced >= 1.8 && this.quiet >= 0.42) || this.voiced >= 6.5 || this.quiet >= 1.8;
    return end ? this.close() : null;
  }
  close() {
    const frames = this.cur;
    this.cur = [];
    this.voiced = this.quiet = 0;
    if (!frames.length) return null;
    if (this.all.length % 5 === 0 || !this.off) this.off = tuning(segments(this.all.slice(-1500)).flatMap((s) => s.p)); // 伴奏のチューニングのずれを、歌全体から推定
    const r = phraseScore(frames, this.off);
    return r.score == null ? null : r; // 短すぎる声は、攻撃にも失敗にも数えない
  }
}

// 敵は倒すたびに次が来る。弱点を突くと1.25倍
export const WAVES = [
  { id: "plain", name: "はぐれノイズ", weak: "正しい高さで、まっすぐ", hit: (r) => r.steady },
  { id: "guard", name: "殻のノイズ", weak: "のばす音で、殻が割れる", hit: (r) => r.long },
  { id: "swift", name: "早口のノイズ", weak: "音を切らさず、いくつもつなぐ", hit: (r) => r.notes >= 6 },
  { id: "wide", name: "うねりのノイズ", weak: "高い音と低い音を行き来する", hit: (r) => r.span >= 7 },
];
export const LEVELS = { easy: ["やさしい", 0.7], normal: ["ふつう", 1], hard: ["むずかしい", 1.35] };
export const waveAt = (i, level) => ({ ...WAVES[i % WAVES.length], hp: Math.round((210 + 35 * i) * LEVELS[level][1]), attack: Math.round((11 + i * 2) * LEVELS[level][1]) });
// 報酬は、測れた歌声だけで決まる。伴奏が何か（YouTubeか、楽器か、アカペラか）では変わらず、動画の視聴時間も使わない
export function openReward(scores, beaten) {
  const xp = Math.min(150, Math.round(scores.reduce((s, x) => s + x * 7, 0) + beaten * 8));
  return { xp, coin: Math.round(xp * 0.5) };
}
