// 曲（自作の「夜明けのうた」をもとに、合成した音だけで作ったもの）。表紙・町・会話で流し、マイクを使う画面では必ず止める
import { conf } from "./config.js";
import { later } from "./queue.js";
const PRE = 0.25; // 音の頭に付けた、輪のつづき（秒）。つなぎ目に、すき間を作らない
// 輪の長さ（秒）と、サビの始まり
export const TUNES = { title: [48, 24], town: [83.478254, 20.87], town2: [83.478254, 20.87], memory: [30.967732, 0] };
// 町の曲。第1話を終えると、サビにメロディーが付く
export const townTune = (best, first2) => (best >= first2 ? "town2" : "town");
// 物語で曲を流す場面。ここにない場面は、雨と波だけ。["counter"] は、その背景の間だけ
const SCENES = { open: ["counter"], wake: 1, down: 1, send: 1, alley: 1, thanks: 1, bridge: 1, both: 1, gate: 1, phone: 1, end: 1, e2home: "memory", e2shop: 1, e2rope: 1, e2wait: 1, e2store: 1, e2room: 1, e2once: 1, e2nine: 1, e3bath: 1, e3paper: 1, e3laugh: 1, e3voice: 1, e3last: "title" };
export const scored = Object.keys(SCENES);
// 音そのものが大事な所では、曲を引く。敵が出たら、その場面の終わりまで流さない
const HUSH = new Set(["hum", "off", "laugh", "drum7", "drum8", "knock4", "breath", "deep", "chime"]);
export function tuneAt(step, i, town) {
  const how = SCENES[step.id]; if (!how) return null;
  let cur = typeof how === "string" ? how : town, off = false, bg = "";
  for (const [who, , a = {}] of step.lines.slice(0, i + 1)) {
    bg = a.bg || bg;
    if (who === "noise" || who === "mute" || a.fx === "noise") return null;
    if (a.mem && cur !== "memory" && !cur.includes("@")) cur = "memory";
    if (HUSH.has(a.se)) off = true;
    if (a.dry || a.bg === "dawn") { cur = "title@sabi"; off = false; }
  }
  return off || (Array.isArray(how) && !how.includes(bg)) ? null : cur;
}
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
  // want = 曲の名前（"title@sabi" はサビから）。なければ消す。同じ曲なら、そのまま続ける
  play(want, fade = 0.9) {
    if (!(conf().bgm > 0) || globalThis.navigator?.connection?.saveData) want = null;
    if (want === this.want) return;
    this.want = want; clearTimeout(this.timer); this.stop(fade); quit(want?.split("@")[0]);
    if (!want) return;
    const [name, from] = want.split("@");
    this.timer = setTimeout(() => open(this.ctx, name, () => this.want === want).then((b) => { if (b && this.want === want) this.start(name, b, from ? TUNES[name][1] : this.at[name] || 0, from ? 0.5 : 1.6); }), bytes.has(name) ? 60 : 700); // 通りすぎるだけの画面では、読みに行かない
  }
  start(name, b, off, rise) {
    const a = this.ctx, s = a.createBufferSource(), g = a.createGain(), t = a.currentTime, L = TUNES[name][0];
    s.buffer = b; Object.assign(s, { loop: true, loopStart: PRE, loopEnd: PRE + L }); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(1, t + rise); s.connect(g).connect(this.out); s.start(t, PRE + (off % L));
    this.now = { name, s, g, t: t - (off % L) };
  }
  stop(fade) {
    const n = this.now; if (!n) return; this.now = null;
    const t = this.ctx.currentTime; this.at[n.name] = (t - n.t) % TUNES[n.name][0]; // つぎは、ここの続きから
    n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, fade / 3); n.s.stop(t + fade * 2);
  }
}
