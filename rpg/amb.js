// 物語の音: 雨・波・しずくと、短い効果音。素材は使わず、その場で合成する。マイクを使う画面では必ず止める
import { SONGS } from "./songs";
import { band } from "./band";
import { Se, AT } from "./se";
import { conf } from "./config";
import { Bgm } from "./bgm";
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// 場所ごとの、[雨や波の大きさ, こもり具合（Hz）, 低いうなり]。どこでも、歌（約-24 LUFS）より8ほど小さく聞こえる大きさにそろえる
const AIR = { street: [0.042, 4600, 0], shop: [0.042, 4600, 0], roof: [0.045, 4200, 0], cape: [0.045, 4200, 0], beach: [0.045, 4200, 0], counter: [0.06, 900, 0], room: [0.055, 800, 0], dojo: [0.025, 400, 0], under: [0.036, 1500, 0.015], home: [0.045, 700, 0.02], store: [0.035, 2600, 0.015], class: [0.025, 600, 0], music: [0.025, 600, 0], hall: [0.018, 500, 0.015], bath: [0.03, 700, 0], deep: [0.05, 260, 0.024], dawn: [0.07, 1600, 0] };
class Amb {
  constructor() { this.on = globalThis.localStorage?.rpgSound !== "0"; this.now = null; }
  toggle() { this.on = !this.on; localStorage.rpgSound = this.on ? "1" : "0"; if (this.on) this.wake(); else this.hush(); return this.on; }
  // 画面に触れたときに呼ぶ（ブラウザは、触れるまで音を出せない）
  wake() {
    if (!this.on) return;
    if (!this.ac) this.boot();
    if (this.ac?.state === "suspended" && !document.hidden) this.ac.resume();
    if (this.now) this.scene(this.now, this.wet, this.song);
  }
  boot() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const a = (this.ac = new C()), comp = a.createDynamicsCompressor();
    this.out = a.createGain(); this.out.gain.value = 0.85; this.out.connect(comp); comp.connect(a.destination);
    this.noise = a.createBuffer(1, a.sampleRate * 3, a.sampleRate);
    const d = this.noise.getChannelData(0); let p = 0;
    for (let i = 0; i < d.length; i++) d[i] = p = p * 0.6 + (Math.random() * 2 - 1) * 0.4;
    this.fx = new Se(a, 0.8, this.out); this.bgm = new Bgm(a, this.out);
    const s = a.createBufferSource(); s.buffer = this.noise; s.loop = true;
    this.lp = a.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 900;
    this.air = a.createGain(); this.air.gain.value = 0;
    this.swell = a.createGain(); this.swell.gain.value = 1; // 波の寄せ返し
    this.lfo = a.createOscillator(); this.lfo.frequency.value = 0.11; this.depth = a.createGain(); this.depth.gain.value = 0; this.lfo.connect(this.depth).connect(this.swell.gain); this.lfo.start();
    s.connect(this.lp).connect(this.swell).connect(this.air).connect(this.out); s.start();
    this.low = a.createGain(); this.low.gain.value = 0; this.low.connect(this.out);
    for (const f of [55, 82.6]) { const o = a.createOscillator(); o.frequency.value = f; o.connect(this.low); o.start(); }
    document.addEventListener("visibilitychange", () => (document.hidden ? a.suspend() : this.on && this.now && a.resume()));
  }
  // 場所の音。rain = 雨が降っているか（やんだあとは波）、song = 流す曲（なければ、雨と波だけ）
  scene(name, rain = true, song = null) {
    this.now = name; this.wet = rain; this.song = song;
    const a = this.ac;
    if (!a) return;
    const [v, cut, low] = AIR[name] || [0, 500, 0], t = a.currentTime, on = this.on ? 1 : 0;
    this.air.gain.setTargetAtTime(v * on * conf().air * (rain ? 1 : 0.7), t, name ? 0.35 : 0.05);
    this.lp.frequency.setTargetAtTime(rain ? cut : Math.min(cut, 900), t, 0.3);
    this.depth.gain.setTargetAtTime(rain ? 0.05 : 0.6, t, 0.4);
    this.low.gain.setTargetAtTime(low * on, t, 0.3);
    this.bgm.play(on && !this.held ? song : null);
  }
  // 歌声を聞いている間だけ、曲を止める
  hold(on) { this.held = on; this.bgm?.play(this.on && this.now && !on ? this.song : null, 0.35); }
  // 効果音と曲の大きさを変えたとき
  tune() { this.fx?.set(this.fx.level); this.bgm?.tune(); }
  hush() { this.stopTheme(); this.bgm?.play(null, 0.35); if (this.ac) { const t = this.ac.currentTime; this.air.gain.setTargetAtTime(0, t, 0.05); this.low.gain.setTargetAtTime(0, t, 0.05); } }
  // マイクを使う画面へ行くとき
  leave() { this.now = null; this.song = null; this.hush(); }
  // 戦いの前の太鼓。戻り値を呼ぶと止まる
  tension() { if (!this.on || !this.ac) return () => {}; const stop = this.fx.loop(0.8); return () => stop(0.3); }
  puff(at, len, vol, freq, q = 1.2, to = null) { const a = this.ac, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at; s.buffer = this.noise; s.loop = true; f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, len / 4)); g.gain.exponentialRampToValueAtTime(0.0006, t + len); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 2); s.stop(t + len + 0.05); }
  tone(at, len, vol, freq, type = "sine", to = null) { const a = this.ac, o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at; o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, len / 3)); g.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len + 0.03); }
  bell(at, len, vol, freq) { this.tone(at, len, vol, freq); this.tone(at, len * 0.7, vol * 0.3, freq * 2.01); this.tone(at, len * 0.4, vol * 0.12, freq * 4.1); }
  wood(at, long) { this.tone(at, long ? 0.42 : 0.1, 0.5, long ? 190 : 230, "sine", long ? 150 : 190); this.puff(at, 0.04, 0.35, 1400); }
  drum(at, v = 1) { this.tone(at, 0.3, 0.6 * v, 170, "sine", 62); this.puff(at, 0.12, 0.3 * v, 1900, 0.7); this.tone(at, 0.16, 0.08 * v, 640, "square", 420); }
  se(kind) {
    if (!kind || !this.on || !this.ac || this.ac.state !== "running") return;
    if (AT[kind]) return this.fx.play(kind);
    const S = {
      clock: () => { for (const [k, at] of [0, 0.62, 1.24].entries()) { this.puff(at, 0.035, 0.5 - k * 0.12, 2600, 5); this.tone(at, 0.05, 0.12, k % 2 ? 900 : 1150); } },
      knock4: () => { this.wood(0, true); this.wood(0.62); this.wood(0.86); this.wood(1.12, true); },
      glass: () => { this.bell(0, 0.18, 0.2, 1960); this.bell(0.34, 1.5, 0.2, 1960); },
      door: () => { for (let k = 0; k < 7; k++) this.tone(k * 0.085, 0.1, 0.05 + 0.012 * k, 300 + k * 26 + (k % 2) * 60, "sawtooth", 260 + k * 30); this.puff(0.62, 0.2, 0.4, 240); },
      hum: () => [[67, 0.4], [69, 0.8], [72, 0.4], [74, 0.4], [72, 0.4], [69, 0.8]].reduce((t, [p, l]) => (this.tone(t, l * 1.05, 0.12, hz(p), "triangle"), t + l), 0.1),
      bell: () => { for (const [k, at] of [0, 0.11, 0.24, 0.62, 0.74].entries()) this.bell(at, 0.5, 0.07 - k * 0.006, k % 2 ? 3520 : 3136); },
      done: () => { for (const [p, t] of [[76, 0], [81, 0.13], [85, 0.26]]) this.bell(t, 0.9, 0.1, hz(p)); },
      click: () => { this.puff(0, 0.04, 0.6, 1900, 3); this.puff(0.07, 0.03, 0.35, 1300, 3); },
      tape: () => { this.puff(0, 0.05, 0.6, 1200, 2); this.puff(0.1, 1.5, 0.12, 3600, 0.5); this.tone(0.08, 0.5, 0.05, 90, "sawtooth", 180); },
      box: () => { this.wood(0); this.puff(0.05, 0.16, 0.22, 520, 1.2, 900); for (const [p, t] of [[76, 0.2], [81, 0.3], [83, 0.4], [88, 0.52]]) this.bell(t, 1.1, 0.075, hz(p)); },
      drum7: () => { for (let k = 0; k < 7; k++) this.drum(k * 0.42, k % 4 ? 0.7 : 1); },
      drum8: () => { for (let k = 0; k < 8; k++) this.drum(k * 0.42, k % 4 ? 0.75 : 1); this.puff(3.36, 1.4, 0.3, 5200, 0.4); },
      rope: () => { for (let k = 0; k < 3; k++) { this.puff(k * 0.62, 0.34, 0.3, 500, 0.8, 1900); this.puff(k * 0.62 + 0.36, 0.06, 0.45, 320); } },
      drip: () => { for (const [at, f] of [[0, 1250], [0.9, 980]]) { this.tone(at, 0.12, 0.22, f, "sine", f * 1.9); this.tone(at + 0.16, 0.2, 0.05, f * 1.2, "sine", f * 2); } },
      chime: () => [[69, 0], [73, 0.55], [71, 1.1], [64, 1.65]].forEach(([p, t]) => this.bell(t, 1.5, 0.13, hz(p))),
      off: () => { this.tone(0, 0.5, 0.18, hz(72), "triangle"); this.tone(0.5, 0.9, 0.2, hz(73.4), "triangle", hz(72.7)); },
      laugh: () => { for (let v = 0; v < 9; v++) for (let k = 0; k < 7; k++) this.puff(v * 0.055 + k * (0.15 + (v % 4) * 0.012), 0.11, 0.16 * (1 - k * 0.08), 620 + ((v * 173) % 700), 3.2); },
      breath: () => { this.puff(0, 0.7, 0.2, 900, 0.7, 2600); this.puff(1.1, 0.6, 0.16, 1100, 0.7, 2300); },
      deep: () => { this.tone(0, 2.6, 0.3, 46, "sine", 70); this.puff(0, 2.2, 0.3, 200, 0.6, 520); },
    }[kind];
    S?.();
  }
  // 話の終わりの曲。黒い画面の静けさのあと、バンドが入る。戻り値は、題字を出すまでの秒数
  theme() {
    if (!this.on || !this.ac || this.ac.state !== "running") return 0;
    this.stopTheme();
    this.playing = band(this.ac, SONGS.yoake, { back: 0.42, guide: 0.34 });
    return 0.12 + 4 * this.playing.sec;
  }
  stopTheme() { this.playing?.stop(); this.playing = null; }
}
export const amb = new Amb();
