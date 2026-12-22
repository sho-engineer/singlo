// 歌唱画面の演出（フレーズの色・加点の回数・感性メーター）に使う値を、実測した歌声だけから求める。乱数・固定値は使わない。
// ここの値は画面表示用で、点数（algos.js の版）の計算には入らない。
import { detect } from "./technique.js";

// 曲をフレーズ（1画面ぶん）に分ける。歌詞の行があれば行ごと、なければ音の切れ目で区切る。長すぎるものは分ける
const cache = new WeakMap();
const MAX = 14; // 1画面の最大の拍数
function split(notes) {
  if (notes.length < 2 || notes.at(-1).t + notes.at(-1).len - notes[0].t <= MAX) return [notes];
  // 真ん中に近く、すき間の大きい所で分ける
  const a = notes[0].t,
    span = notes.at(-1).t + notes.at(-1).len - a;
  let at = 1,
    best = -Infinity;
  for (let k = 1; k < notes.length; k++) {
    const gap = notes[k].t - (notes[k - 1].t + notes[k - 1].len),
      v = gap - Math.abs((notes[k].t - a) / span - 0.5) * 2;
    if (v > best) (best = v), (at = k);
  }
  return [...split(notes.slice(0, at)), ...split(notes.slice(at))];
}
export function pagesOf(song) {
  if (cache.has(song)) return cache.get(song);
  const groups = [],
    byLine = song.notes.every((n) => n.i != null);
  for (const n of song.notes) {
    const g = groups.at(-1),
      p = g?.at(-1);
    if (p && (byLine ? p.i === n.i : n.t - (p.t + p.len) < 1)) g.push(n);
    else groups.push([n]);
  }
  const pages = groups.flatMap(split).map((notes, k) => ({ k, notes, a: notes[0].t, b: Math.max(...notes.map((n) => n.t + n.len)) }));
  cache.set(song, pages);
  return pages;
}
export const pageAt = (pages, pos) => pages.find((p) => pos < p.b) || pages.at(-1);

// フレーズの正確さ: 音符の長さのうち、実際に合っていた割合。声がほとんどなければ null（測定不能）
export function phraseAccuracy(notes, hits) {
  let total = 0,
    good = 0,
    voiced = 0;
  for (const n of notes) {
    total += n.len;
    const list = hits.get(n) || [];
    list.forEach((s, k) => {
      const d = Math.max(0, Math.min(s.duration, (list[k + 1]?.t ?? Infinity) - s.t, n.t + n.len - s.t));
      voiced += d;
      if (s.hit) good += d;
    });
  }
  return !total || voiced / total < 0.1 ? null : Math.min(1, good / total);
}
// 高い順に 虹 → 黄 → 赤 → 青（歌い出しの一瞬は誰でも外れるので、虹は8割から）
export const GRADES = [
  ["rainbow", 0.8, "虹"],
  ["yellow", 0.6, "黄"],
  ["red", 0.35, "赤"],
  ["blue", 0, "青"],
];
export const gradeOf = (acc) => (acc == null ? null : GRADES.find(([, min]) => acc >= min)[0]);

// 感性: フレーズごとに 正確さ40%・抑揚35%・テクニック25% で 0〜1 にし、なめらかに追いかける
export function phraseFeeling({ acc, levels, techs }) {
  if (acc == null || levels.length < 4) return null;
  const m = levels.reduce((a, x) => a + x, 0) / levels.length,
    sd = Math.sqrt(levels.reduce((a, x) => a + (x - m) ** 2, 0) / levels.length);
  return 0.4 * acc + 0.35 * Math.min(1, (sd / (m || 1)) * 3) + 0.25 * Math.min(1, techs / 2);
}
export class Feeling {
  constructor() {
    this.value = null; // 測定前
    this.phrases = { rainbow: 0, yellow: 0, red: 0, blue: 0 };
  }
  add(phrase) {
    const v = phraseFeeling(phrase),
      g = gradeOf(phrase.acc);
    if (g) this.phrases[g]++;
    if (v == null) return null;
    this.value = this.value == null ? v : this.value + (v - this.value) * 0.35;
    return this.value;
  }
}

// 歌いながらテクニックを数える。採点と同じ detect() を使うので、回数は結果画面と同じ基準になる
export const TECHS = ["shakuri", "kobushi", "fall", "vibrato"];
export class TechCounter {
  constructor() {
    this.base = { shakuri: 0, kobushi: 0, fall: 0, vibrato: 0 };
    this.counts = { ...this.base };
    this.closed = []; // 声が途切れて確定した区間のもの
    this.cut = 0;
  }
  // 途中へ移動したとき: それまでの回数を残して、新しい区間を数え始める
  restart() {
    this.base = { ...this.counts };
    this.closed = [];
    this.cut = 0;
  }
  // samples は歌い始めからの全部（前回より後ろに増えたもの）。検出は声の区切りごとに独立なので、
  // 途切れた区間は一度だけ調べて確定し、今歌っている区間だけを毎回調べ直す。戻り値: 新しく確定したもの
  update(samples) {
    const last = samples.at(-1);
    if (!last) return [];
    const gap = samples.findLastIndex((x) => !Number.isFinite(x.p));
    if (gap >= this.cut) {
      this.closed.push(...detect(samples.slice(this.cut, gap + 1)));
      this.cut = gap + 1;
    }
    const settled = this.closed.concat(
      detect(samples.slice(this.cut)).filter((e) => {
        const age = last.t - (e.t + (e.dur || 0)); // まだ形が変わりうるものは待つ
        return age > (e.type === "fall" ? 0.6 : e.type === "vibrato" ? 0.15 : 0.05);
      }),
    );
    const fresh = [];
    for (const type of TECHS) {
      const list = settled.filter((e) => e.type === type),
        had = this.counts[type] - this.base[type];
      fresh.push(...list.slice(had));
      this.counts[type] = this.base[type] + Math.max(had, list.length);
    }
    return fresh.sort((a, b) => a.t - b.t);
  }
}
