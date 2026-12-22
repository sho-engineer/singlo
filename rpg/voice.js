// 現実の歌唱力の記録。マイクで測った値だけを残し、レベルや装備の影響は受けない
import { score } from "../sound.js";
import { bonus } from "../technique.js";
export const AXES = [["acc", "音程"], ["time", "リズム"], ["steady", "安定"], ["dynamic", "抑揚"], ["long", "ロングトーン"], ["end", "語尾"]];
const MAX = [40, 15, 15, 15, 10, 5];
const mid = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : null; };
// frames: { t: 拍, n: 音符, e: ずれ（セント。無声は NaN）, rms }
export function measure(song, frames, events, { key = 0, mode = "solo", at = Date.now() } = {}) {
  const heard = frames.filter((f) => Number.isFinite(f.e));
  if (heard.length < 20) return null; // 測定不能は記録しない
  const r = score(frames, song), p = heard.filter((f) => Math.abs(f.e) < 150).map((f) => f.n.p + key + f.e / 100 + (f.oct || 0) * 12).sort((a, b) => a - b),
    b = bonus(events, heard.length * 0.045), axes = {};
  AXES.forEach(([k], i) => (axes[k] = Math.round((r.values[i] / MAX[i]) * 1000) / 1000));
  return { v: 1, at, sid: song.id, key, mode, coverage: r.coverage, cents: Math.round(r.mean), axes, total: Math.round(r.total * 10) / 10,
    low: p.length ? Math.round(p[Math.floor(p.length * 0.03)]) : null, high: p.length ? Math.round(p[Math.ceil(p.length * 0.97) - 1]) : null,
    vib: Math.round(b.vibSec * 10) / 10, techs: b.counts };
}
export const KEEP = 400;
export const same = (r, o) => r.sid === o.sid && r.key === o.key && r.mode === o.mode;
// 過去の自分からの改善（0〜1、0.5 = 変わらず）。同じ曲・同じキーで、この前に3回以上の記録があるときだけ出す。
// 比べる相手は「それまでの上位半分の真ん中」なので、わざと低い点を残しても得をしない
export function better(log, sid, key, mode) {
  const runs = log.filter((r) => same(r, { sid, key, mode })).sort((a, b) => a.at - b.at);
  if (runs.length < 4) return null;
  const now = mid(runs.slice(-2).map((r) => r.axes.acc)), past = runs.slice(0, -2).map((r) => r.axes.acc).sort((a, b) => b - a), base = mid(past.slice(0, Math.max(1, Math.ceil(past.length / 2))));
  return Math.max(0, Math.min(1, 0.5 + (now - base) * 2.5));
}
const avg = (list, k) => (list.length ? list.reduce((s, r) => s + r.axes[k], 0) / list.length : null);
const DAY = 864e5;
// 期間の比較。since = 何日前か（null = いちばん最初の3回）。同じ曲・同じキーの記録どうしだけを比べる
export function compare(log, sid, key, since, now = Date.now()) {
  const runs = log.filter((r) => r.sid === sid && r.key === key).sort((a, b) => a.at - b.at);
  const recent = since == null ? runs.slice(-3) : runs.filter((r) => r.at > now - since * DAY),
    past = since == null ? runs.slice(0, 3) : runs.filter((r) => r.at <= now - since * DAY && r.at > now - since * 2 * DAY);
  if (!recent.length || !past.length || (since == null && runs.length < 4)) return null;
  return AXES.map(([k, name]) => ({ k, name, past: avg(past, k), now: avg(recent, k) }));
}
export function current(log) {
  const runs = [...log].sort((a, b) => a.at - b.at).slice(-5);
  if (!runs.length) return null;
  const ok = log.filter((r) => r.axes.acc > 0.6 && r.low != null);
  return { runs: runs.length, axes: AXES.map(([k, name]) => [name, avg(runs, k)]), low: ok.length ? Math.min(...ok.map((r) => r.low)) : null, high: ok.length ? Math.max(...ok.map((r) => r.high)) : null };
}
// いちばん低い項目に合う稽古（抑揚は、まだ合う稽古がないので勧めない）
const PRACTICE = { acc: ["step", "音の階段"], time: ["jump", "音の跳躍"], steady: ["one", "一音を合わせる"], long: ["long", "のばす"], end: ["fall", "フォール"] };
export function advise(log) {
  const c = current(log);
  if (!c) return null;
  const i = c.axes.reduce((a, x, k) => (PRACTICE[AXES[k][0]] && x[1] < c.axes[a][1] ? k : a), 0);
  return { axis: AXES[i][1], value: c.axes[i][1], lesson: PRACTICE[AXES[i][0]] };
}
