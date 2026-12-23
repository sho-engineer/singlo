// 音はすべてその場で合成する（録音素材なし）。旋律は、この作品のために作った「夜明けのうた」のサビ
const TUNE = [[67, .5], [69, 1], [72, .5], [74, .5], [72, .5], [69, 1], [67, 2.5], [67, .5], [69, 1], [72, .5], [76, .5], [74, .5], [72, 1], [74, 2.5]], BEAT = 60 / 84;
export class Sound {
  constructor() { this.on = false; this.i = 0; }
  toggle() { this.on = !this.on; if (this.on) this.boot(); if (this.ac) { this.on ? this.ac.resume() : null; this.out.gain.setTargetAtTime(this.on ? .8 : 0, this.ac.currentTime, .12); if (!this.on) setTimeout(() => { if (!this.on) this.ac.suspend(); }, 500); } return this.on; }
  // 最初に触れたときに呼ぶ。消してあれば何もしない
  wake() { if (!this.on || this.ac?.state === "running") return; const fresh = !this.ac; this.boot(); if (!this.ac) return; this.ac.resume(); if (fresh) this.out.gain.setTargetAtTime(.8, this.ac.currentTime, .3); }
  boot() {
    if (this.ac) return; const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const a = (this.ac = new C()), g = () => a.createGain();
    this.out = g(); this.out.gain.value = 0; const c = a.createDynamicsCompressor(); this.out.connect(c); c.connect(a.destination);
    const n = a.createBuffer(1, a.sampleRate * 3, a.sampleRate), d = n.getChannelData(0); let p = 0; for (let i = 0; i < d.length; i++) { p = p * .6 + (Math.random() * 2 - 1) * .4; d[i] = p; }
    const s = a.createBufferSource(); s.buffer = n; s.loop = true; this.lp = a.createBiquadFilter(); this.lp.type = "lowpass"; this.lp.frequency.value = 5200; this.rain = g(); this.rain.gain.value = 0; s.connect(this.lp); this.lp.connect(this.rain); this.rain.connect(this.out); s.start();
    this.song = g(); this.song.gain.value = 0; this.song.connect(this.out); this.next = a.currentTime + .2;
    this.noise = n;
  }
  bell(m, t, len) { const a = this.ac, f = 440 * 2 ** ((m - 69) / 12); for (const [k, v] of [[1, .16], [2, .05], [4.02, .016]]) { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .012); g.gain.exponentialRampToValueAtTime(.0004, t + len + .9); o.connect(g); g.connect(this.song); o.start(t); o.stop(t + len + 1); } }
  // 毎フレーム呼ぶ。鳴らす曲は常に1本だけ（行き来しても重ならない）
  frame({ song, rain, muffle }) { const a = this.ac; if (!a || !this.on || a.state !== "running") return; const t = a.currentTime; this.song.gain.setTargetAtTime(song, t, song ? .3 : .02); this.rain.gain.setTargetAtTime(rain, t, .25); this.lp.frequency.setTargetAtTime(muffle ? 700 : 5200, t, .2);
    if (this.next < t - .5) this.next = t + .1; while (this.next < t + .25) { const [m, l] = TUNE[this.i++ % TUNE.length]; if (song > .01) this.bell(m, this.next, l * BEAT); this.next += l * BEAT; } }
  hit(kind) { const a = this.ac; if (!a || !this.on) return; const t = a.currentTime, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = this.noise; f.type = "bandpass"; const [hz, v, d] = { click: [1900, .5, .05], tape: [900, .6, .12], door: [300, .5, .3], power: [3200, .35, .16], tick: [2600, .3, .03], tune: [2100, .3, .42] }[kind] || [1500, .4, .06]; f.frequency.value = hz; f.Q.value = 1.4; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(f); f.connect(g); g.connect(this.out); s.start(t, Math.random() * 2, d + .05); }
  hide() { this.ac?.suspend(); } show() { if (this.on) this.ac?.resume(); }
}
