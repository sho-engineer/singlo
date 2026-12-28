// 物語の音: 雨・波・しずくと、短い効果音。素材は使わず、その場で合成する。マイクを使う画面では必ず止める
import { SONGS } from "./songs";
import { band } from "./band";
import { Se, AT } from "./se";
import { conf } from "./config";
import { Bgm } from "./bgm";
import { loadFoley, cut, CUT } from "./foley";
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
// 場所ごとの、[雨や波の大きさ, こもり具合（Hz）, 低いうなり]。どこでも、歌（約-24 LUFS）より8ほど小さく聞こえる大きさにそろえる
const AIR = { street: [0.042, 4600, 0], shop: [0.042, 4600, 0], shops: [0.042, 4600, 0], roof: [0.045, 4200, 0], cape: [0.045, 4200, 0], beach: [0.045, 4200, 0], counter: [0.06, 900, 0], room: [0.055, 800, 0], dojo: [0.025, 400, 0], under: [0.036, 1500, 0.015], home: [0.045, 700, 0.02], "cg-phone": [0.045, 700, 0.02], "cg-drum": [0.036, 1500, 0.015], store: [0.035, 2600, 0.015], class: [0.025, 600, 0], music: [0.025, 600, 0], hall: [0.018, 500, 0.015], bath: [0.03, 700, 0], deep: [0.05, 260, 0.024], dawn: [0.07, 1600, 0] };
class Amb {
  constructor() { this.on = globalThis.localStorage?.rpgSound !== "0"; this.now = null; }
  toggle() { this.on = !this.on; localStorage.rpgSound = this.on ? "1" : "0"; if (this.on) this.wake(); else this.hush(); return this.on; }
  // 画面に触れたときに呼ぶ（ブラウザは、触れるまで音を出せない）。touched = 指を離した・押し終えた（iPhoneは、ここでだけ音を出してよい）
  wake(touched = false) {
    if (!this.on || globalThis.document?.hidden) return;
    if (this.ac && this.dead()) this.renew();
    const live = this.ac?.state === "running";
    if (!this.ac) this.boot();
    if (!this.ac) return;
    // 「suspended」のほかに、電話や別のアプリで止められた「interrupted」もある。鳴っていなければ、いつでも鳴らし直す
    if (!live) { this.ac.resume().catch(() => {}); if (touched) { const a = this.ac; clearTimeout(this.check); this.check = setTimeout(() => { if (a === this.ac && a.state !== "running" && !document.hidden) this.broken = true; }, 700); } }
    if (this.now && (!touched || !live)) this.scene(this.now, this.wet, this.song);
  }
  // 鳴らし直しても動かない、または「鳴っている」と言いながら時計が進んでいない（iPhoneで、別のアプリから戻ったあとに起きる）
  dead() {
    const a = this.ac, now = performance.now(), was = this.seen; if (this.broken || a.state === "closed") return true;
    if (a.state !== "running") { this.seen = null; return false; }
    if (!was) { this.seen = [now, a.currentTime]; return false; }
    if (now - was[0] < 1500) return false;
    this.seen = [now, a.currentTime]; return a.currentTime - was[1] < 0.1;
  }
  // 音の出口を作り直す。場面の音と曲は、wake がつけ直す
  renew() { const a = this.ac; this.stopTheme(); this.rest = null; this.ac = null; this.broken = false; this.seen = null; if (a.state !== "closed") a.close().catch(() => {}); }
  boot() {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    const a = (this.ac = new C()), comp = a.createDynamicsCompressor();
    this.out = a.createGain(); this.out.gain.value = 0.85; this.out.connect(comp); comp.connect(a.destination);
    this.kit = a.createGain(); this.kit.gain.value = conf().se; this.kit.connect(this.out); // 物語の効果音は、設定の「効果音」の大きさに合わせる
    this.noise = a.createBuffer(1, a.sampleRate * 3, a.sampleRate);
    const d = this.noise.getChannelData(0); let p = 0;
    for (let i = 0; i < d.length; i++) d[i] = p = p * 0.6 + (Math.random() * 2 - 1) * 0.4;
    this.fx = new Se(a, 0.8, this.out); this.bgm = new Bgm(a, this.out); loadFoley(a);
    const s = a.createBufferSource(); s.buffer = this.noise; s.loop = true;
    this.lp = a.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 900;
    this.air = a.createGain(); this.air.gain.value = 0;
    this.swell = a.createGain(); this.swell.gain.value = 1; // 波の寄せ返し
    this.lfo = a.createOscillator(); this.lfo.frequency.value = 0.11; this.depth = a.createGain(); this.depth.gain.value = 0; this.lfo.connect(this.depth).connect(this.swell.gain); this.lfo.start();
    s.connect(this.lp).connect(this.swell).connect(this.air).connect(this.out); s.start();
    this.low = a.createGain(); this.low.gain.value = 0; this.low.connect(this.out);
    for (const f of [55, 82.6]) { const o = a.createOscillator(); o.frequency.value = f; o.connect(this.low); o.start(); }
    if (this.watching) return; this.watching = true;
    // 画面を離れたら止め、戻ったら鳴らす。戻っただけでは鳴らせない端末では、つぎに触れたときに wake が鳴らす
    const back = () => { this.seen = null; if (this.on && this.now && this.ac?.state !== "closed") this.ac?.resume().catch(() => {}); };
    document.addEventListener("visibilitychange", () => { if (document.hidden) this.ac?.suspend().catch(() => {}); else back(); }); addEventListener("pageshow", (e) => e.persisted && back());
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
  // これから要る曲を、先に読んでおく
  warm(names) { if (this.on) this.bgm?.warm(names); }
  // 歌声を聞いている間だけ、曲を止める
  hold(on) { this.held = on; this.bgm?.play(this.on && this.now && !on ? this.song : null, 0.35); }
  // 効果音と曲の大きさを変えたとき
  tune() { this.kit?.gain.setTargetAtTime(conf().se, this.ac.currentTime, 0.05); this.fx?.set(this.fx.level); this.bgm?.tune(); }
  hush() { this.stopTheme(); this.rest?.(); this.rest = null; this.bgm?.play(null, 0.35); if (this.ac) { const t = this.ac.currentTime; this.air.gain.setTargetAtTime(0, t, 0.05); this.low.gain.setTargetAtTime(0, t, 0.05); } }
  // マイクを使う画面へ行くとき
  leave() { this.now = null; this.song = null; this.hush(); }
  // 戦いの前の太鼓。戻り値を呼ぶと止まる
  tension() { if (!this.on || !this.ac) return () => {}; const stop = this.fx.loop(0.8); return () => stop(0.3); }
  puff(at, len, vol, freq, q = 1.2, to = null) { const a = this.ac, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + at; s.buffer = this.noise; s.loop = true; f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to) f.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, len / 4)); g.gain.exponentialRampToValueAtTime(0.0006, t + len); s.connect(f).connect(g).connect(this.kit); s.start(t, Math.random() * 2); s.stop(t + len + 0.05); }
  tone(at, len, vol, freq, type = "sine", to = null) { const a = this.ac, o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at; o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.012, len / 3)); g.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(g).connect(this.kit); o.start(t); o.stop(t + len + 0.03); }
  bell(at, len, vol, freq) { this.tone(at, len, vol, freq); this.tone(at, len * 0.7, vol * 0.3, freq * 2.01); this.tone(at, len * 0.4, vol * 0.12, freq * 4.1); }
  se(kind) {
    if (!kind || !this.on || !this.ac || this.ac.state !== "running") return;
    if (AT[kind]) return this.fx.play(kind);
    if (CUT[kind]) { loadFoley(this.ac); this.rest = cut(this.ac, kind, this.kit) || this.rest; return; }
    const S = {
      bell: () => { for (const [k, at] of [0, 0.11, 0.24, 0.62, 0.74].entries()) this.bell(at, 0.5, 0.07 - k * 0.006, k % 2 ? 3520 : 3136); },
      done: () => { for (const [p, t] of [[76, 0], [81, 0.13], [85, 0.26]]) this.bell(t, 0.9, 0.1, hz(p)); },
      box: () => { cut(this.ac, "tap", this.kit); cut(this.ac, "click", this.kit, 0.1); for (const [p, t] of [[76, 0.2], [81, 0.3], [83, 0.4], [88, 0.52]]) this.bell(t, 1.1, 0.075, hz(p)); },
      chime: () => [[69, 0], [73, 0.55], [71, 1.1], [64, 1.65]].forEach(([p, t]) => this.bell(t, 1.5, 0.13, hz(p))),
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
