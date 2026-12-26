// 曲（合成した音だけで作った、自作のもの）。場面で切り替える。表紙・町・会話で流し、マイクを使う画面では必ず止める
import { SILENT } from "./foley.js";
import { conf } from "./config.js";
import { later } from "./queue.js";
const PRE = 0.25; // 音の頭に付けた、輪のつづき（秒）。つなぎ目に、すき間を作らない
// 輪の長さ（秒）と、サビの始まり
export const TUNES = { title: [48, 24], town: [83.478254, 20.87], town2: [83.478254, 20.87], memory: [30.967732, 0],
  dojo: [35.555556, 0], night: [34.285714, 0], mute: [33.333333, 0], dread: [30, 0], boss: [31.304348, 0], win: [33.103448, 0] };
const SHARP = { dread: 1.25, boss: 1.25, win: 1.1 }; // すぐに立ち上がる曲と、その大きさ
// 敵が出たときの曲。話の大一番の前だけ、重い曲
export const foeTune = (step) => (step?.boss ? "boss" : "dread");
// 町の曲。第1話を終えると、サビにメロディーが付く
export const townTune = (best, first2) => (best >= first2 ? "town2" : "town");
// 物語の場面ごとの曲。1 = 町の曲、{ 行: 曲 } = その行から切り替える（null は、雨と波だけ）。ここにない場面は、敵が出るまで曲なし
const SCENES = {
  open: { 0: 1, 2: null, 4: 1, 5: null, 7: 1, 11: 1, 22: "memory" }, wake: 1, down: "dojo", send: "dojo", thanks: 1, bridge: 1, both: 1, gate: "night", thief: "mute", phone: 1, end: 1,
  e2home: "memory", e2shop: { 1: 1 }, e2under: { 3: "night" }, e2rope: "night", e2wait: 1, e2store: 1, e2room: 1, e2seventeen: "night", e2once: 1, e2nine: { 12: 1 },
  e3class: { 4: "night" }, e3ai: "night", e3bath: 1, e3paper: 1, e3deep: { 3: "night" }, e3laugh: 1, e3me: "night", e3voice: { 11: 1 }, e3last: "title",
};
export const scored = Object.keys(SCENES);
// 音そのものが大事な所では、曲を引く
const HUSH = new Set(["hum", ...SILENT, "laugh", "drum7", "drum8", "knock4", "breath", "deep", "chime"]);
const BIG = new Set(["before", "e2hole", "e3me"]); // 話の大一番の、すぐ前の場面
const comes = ([who, , a = {}]) => who === "noise" || a.fx === "noise";
export function tuneAt(step, i, town) {
  if (!step.lines || (step.type && step.type !== "story")) return null;
  const how = SCENES[step.id], foe = step.lines.findIndex(comes), name = (x) => (x === 1 ? town : x), shake = step.lines.findIndex(([, , a = {}], k) => k < foe && k >= foe - 2 && a.fx === "shake");
  if (foe >= 0 && i >= foe) return BIG.has(step.id) ? "boss" : "dread";
  if (shake >= 0 && i >= shake) return null; // ゆれてから姿が見えるまでは、息をのむ間
  if (!how) return null;
  let cur = typeof how === "object" ? null : name(how), off = false;
  for (const [k, [, , a = {}]] of step.lines.slice(0, i + 1).entries()) {
    if (typeof how === "object" && k in how) { cur = name(how[k]); off = false; }
    if (a.mem && cur !== "memory" && !cur?.includes("@")) cur = "memory";
    if (HUSH.has(a.se)) off = true;
    if (a.dry || a.bg === "dawn") { cur = "title@sabi"; off = false; }
  }
  return off ? null : cur;
}
// その場面で流れる曲の名前（先に読んでおくため）
export const tunesOf = (step, town) => [...new Set((step.lines || []).map((_, i) => tuneAt(step, i, town)?.split("@")[0]).filter(Boolean))];
const bytes = new Map(), ready = new Map(); // 読んだもの・ほどいたもの（ほどいたものは大きいので、2曲まで）
let going = null; // いま読んでいる曲。いらなくなったら途中でやめて、場面の絵に道をゆずる
const quit = (name) => { if (going && going.name !== name) going.ctl.abort(); };
const load = (name, still) => {
  if (!bytes.has(name)) bytes.set(name, later(async () => {
    if (!still()) throw new Error("bgm");
    const mine = going = { name, ctl: new AbortController() };
    try { const r = await fetch(`/rpg/bgm/${name}.mp3`, { signal: mine.ctl.signal }); if (!r.ok) throw new Error("bgm"); return await r.arrayBuffer(); } finally { if (going === mine) going = null; }
  }).catch(() => { bytes.delete(name); return null; }));
  return bytes.get(name);
};
async function open(ctx, name, still) {
  if (ready.has(name)) return ready.get(name);
  const b = await load(name, still); if (!b) return null;
  const C = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; let d = null;
  try { d = await new C(2, 1, 24000).decodeAudioData(b.slice(0)); } catch { d = await ctx.decodeAudioData(b.slice(0)).catch(() => null); } // 高い音は使っていないので、小さくほどく
  if (d) { if (ready.size > 1) ready.delete(ready.keys().next().value); ready.set(name, d); }
  return d;
}
const LEVEL = 0.31; // 歌より小さく、雨より少し大きい
export class Bgm {
  constructor(ctx, to) { this.ctx = ctx; this.out = ctx.createGain(); this.out.gain.value = LEVEL * conf().bgm; this.out.connect(to); this.want = null; this.now = null; this.at = {}; }
  tune() { this.out.gain.setTargetAtTime(LEVEL * conf().bgm, this.ctx.currentTime, 0.08); }
  // 場面の途中で要る曲を、先に読んでおく。敵が出た瞬間に、遅れずに鳴らす
  warm(names) {
    if (!(conf().bgm > 0) || globalThis.navigator?.connection?.saveData) return;
    for (const n of names) if (TUNES[n] && !bytes.has(n)) bytes.set(n, later(() => fetch(`/rpg/bgm/${n}.mp3`).then((r) => { if (!r.ok) throw new Error("bgm"); return r.arrayBuffer(); })).catch(() => { bytes.delete(n); return null; }));
  }
  // want = 曲の名前（"title@sabi" はサビから）。なければ消す。同じ曲なら、そのまま続ける
  play(want, fade = 0.9) {
    if (!(conf().bgm > 0) || globalThis.navigator?.connection?.saveData) want = null;
    if (want === this.want && (!want || this.now || this.busy)) return; // 読めずに終わっていたら、もう一度読みに行く
    this.want = want; this.busy = !!want; clearTimeout(this.timer); this.stop(fade); quit(want?.split("@")[0]);
    if (!want) return;
    const [name, from] = want.split("@");
    this.timer = setTimeout(() => open(this.ctx, name, () => this.want === want).then((b) => { if (this.want !== want) return; this.busy = false; if (b) this.start(name, b, from ? TUNES[name][1] : this.from(name), from ? 0.5 : SHARP[name] ? 0.12 : 1.6); }), bytes.has(name) || SHARP[name] ? 40 : 700); // 通りすぎるだけの画面では、読みに行かない
  }
  // 前に止めた所の続きから。敵や勝ちの曲は、すぐに戻ったときだけ続け、あとは頭から
  from(name) { return SHARP[name] && !(this.ctx.currentTime - (this.left?.[name] ?? -99) < 4) ? 0 : this.at[name] || 0; }
  start(name, b, off, rise) {
    const a = this.ctx, s = a.createBufferSource(), g = a.createGain(), t = a.currentTime, L = TUNES[name][0];
    s.buffer = b; Object.assign(s, { loop: true, loopStart: PRE, loopEnd: PRE + L }); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(SHARP[name] || 1, t + rise); s.connect(g).connect(this.out); s.start(t, PRE + (off % L));
    this.now = { name, s, g, t: t - (off % L) };
  }
  stop(fade) {
    const n = this.now; if (!n) return; this.now = null;
    const t = this.ctx.currentTime; this.at[n.name] = (t - n.t) % TUNES[n.name][0]; (this.left ??= {})[n.name] = t; // つぎは、ここの続きから
    n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, fade / 3); n.s.stop(t + fade * 2);
  }
}
