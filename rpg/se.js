// 効果音。1本の音（自作の合成音）から、名前で切り出して鳴らす。歌の邪魔にならないよう、大きさは鳴らす側で決める
import { conf } from "./config.js";
import { later } from "./queue.js";
// 名前 → [はじまり, 長さ]（秒）。音を作り直したら、下の番号も上げる（前の音が端末に残っていても、切り出す所がずれないように）
export const AT = { wait: [0.16, 8.5], go: [8.88, 2.673], hit1: [11.773, 0.245], hit2: [12.238, 0.657], hit3: [13.115, 1.038], crit: [14.373, 1.446], miss: [16.039, 0.352], flinch: [16.611, 0.324], warn: [17.156, 1.899], blow: [19.275, 1.17], heavy: [20.665, 1.876], counter: [22.761, 0.611], first: [23.592, 1.513], rage: [25.325, 2.029], big: [27.574, 2.907], guard: [30.701, 0.51], parry: [31.431, 1.055], evade: [32.706, 0.284], heart: [33.21, 0.44], kneel: [33.87, 1.722], stand: [35.811, 2.05], ready: [38.081, 1.495], finish: [39.796, 3.433], sabi: [43.449, 2.903], win: [46.572, 3.703], lose: [50.495, 3.65], tap: [54.365, 0.058], pick: [54.643, 0.524], good: [55.387, 1.186], bad: [56.793, 0.46] };
const LOOP = [0.25, 8.25]; // 輪にする所（ちょうど8秒）
let bytes = null, sound = null, wait = null;
export const fetchSe = () => (bytes ||= later(() => fetch("/rpg/se.mp3?2"), true).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("se")))).catch(() => (bytes = null)));
const decode = (ctx, ms = 0) => (wait ||= new Promise((r) => setTimeout(r, ms)).then(fetchSe).then((b) => b && ctx.decodeAudioData(b.slice(0))).then((b) => { sound = b || null; if (!b) wait = null; return sound; }).catch(() => (wait = null)));
// 音を出せるようになる前に、読んでおく
export const loadSe = () => { const C = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; return C ? decode(new C(1, 1, 44100)) : fetchSe(); };
const off = () => globalThis.localStorage?.rpgSound === "0" || !(conf().se > 0);
export class Se {
  // level = その場面での大きさ（歌っている間は小さく）
  constructor(ctx, level = 1, to = ctx.destination) {
    this.ctx = ctx; this.level = level; this.mute = false; this.last = {};
    this.out = ctx.createGain(); this.out.gain.value = level * conf().se; this.out.connect(to);
    decode(ctx, 600); // 大きいので、次の画面の絵に順番をゆずる
  }
  set(level) { this.level = level; this.out.gain.setTargetAtTime(level * conf().se, this.ctx.currentTime, 0.05); }
  node(name, vol, pan) {
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = sound; g.gain.value = vol; s.connect(g);
    if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(this.out); } else g.connect(this.out);
    return { s, g };
  }
  // vol = 大きさ、rate = 速さ、pan = 左右（-1〜1。主人公は左、敵は右）、at = 何秒後に、gap = 同じ音を続けて鳴らさない秒
  play(name, { vol = 1, rate = 1, pan = 0, at = 0, gap = 0.08 } = {}) {
    const a = AT[name], t = this.ctx.currentTime;
    if (!sound || !a || this.mute || off() || this.ctx.state !== "running" || t - (this.last[name] ?? -9) < gap) return false;
    this.last[name] = t;
    const { s } = this.node(name, vol, pan); s.playbackRate.value = rate; s.start(t + at, a[0], a[1]); return true;
  }
  // 戦いの前の、低い太鼓。戻り値を呼ぶと、消えていく
  loop(vol = 1) {
    let on = true, n = null;
    decode(this.ctx).then(() => { if (!on || !sound || off()) return; n = this.node("wait", 0.0001, 0); Object.assign(n.s, { loop: true, loopStart: AT.wait[0] + LOOP[0], loopEnd: AT.wait[0] + LOOP[1] }); n.g.gain.setTargetAtTime(vol, this.ctx.currentTime, 0.7); n.s.start(0, AT.wait[0] + LOOP[0]); });
    return (sec = 0.25) => { if (!on) return; on = false; if (n) { n.g.gain.setTargetAtTime(0, this.ctx.currentTime, sec / 3); n.s.stop(this.ctx.currentTime + sec * 2); } };
  }
}
