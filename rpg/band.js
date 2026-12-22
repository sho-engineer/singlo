// 戦闘用のバンド伴奏（素材なし・すべてその場で合成）。Aメロは静かに、サビでドラムとギターが入る
import { hz } from "../sound.js";
const ROOT = { C: 48, Dm: 50, Em: 52, F: 53, G: 55, Am: 57 };
export const triad = (name) => { const r = ROOT[name]; return [r, r + (name.endsWith("m") ? 3 : 4), r + 7]; };
export function band(ctx, s, { key = 0, back = 0.6, guide = 0 } = {}) {
  const sec = 60 / s.bpm, start = ctx.currentTime + 0.12,
    mix = ctx.createDynamicsCompressor(), master = ctx.createGain(), mel = ctx.createGain(), dirt = ctx.createWaveShaper(), low = ctx.createBiquadFilter();
  master.gain.value = back;
  mel.gain.value = guide;
  dirt.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 3));
  low.type = "lowpass";
  low.frequency.value = 2300;
  dirt.connect(low).connect(master);
  master.connect(mix);
  mel.connect(mix);
  mix.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  let seed = 7; // 太鼓の音色用のノイズ
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = ((seed = (seed * 16807) % 2147483647) / 1073741823) - 1;
  const at = (b) => start + b * sec;
  function tone(b, p, len, vol, type, bus = master, to = null) {
    const o = ctx.createOscillator(), g = ctx.createGain(), a = at(b), e = a + len * sec;
    o.type = type;
    o.frequency.setValueAtTime(to ? p : hz(p + key), a);
    if (to) o.frequency.exponentialRampToValueAtTime(to, e);
    g.gain.setValueAtTime(0.0001, a);
    g.gain.linearRampToValueAtTime(vol, a + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0008, e);
    o.connect(g).connect(bus);
    o.start(a);
    o.stop(e + 0.03);
  }
  function hiss(b, len, vol, freq, type = "highpass", rise = false) {
    const n = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), a = at(b), e = a + len * sec;
    n.buffer = noise;
    n.loop = true;
    f.type = type;
    f.frequency.setValueAtTime(freq, a);
    if (rise) f.frequency.exponentialRampToValueAtTime(freq * 9, e);
    g.gain.setValueAtTime(rise ? 0.0001 : vol, a);
    g.gain.exponentialRampToValueAtTime(rise ? vol : 0.0005, e);
    n.connect(f).connect(g).connect(master);
    n.start(a);
    n.stop(e + 0.02);
  }
  for (let i = 0; i < 4; i++) hiss(i, 0.12, 0.35, 5200);
  for (const { t, chord, part } of s.bars) {
    const ch = triad(chord);
    if (part === "verse") {
      ch.forEach((p, k) => tone(t + k * 0.06, p + 12, 3.8, 0.06, "triangle"));
      tone(t, ch[0] - 12, 3.8, 0.16, "sine");
      for (let j = 0; j < 8; j++) tone(t + j / 2, ch[[0, 1, 2, 1][j % 4]] + 12, 0.5, 0.045, "triangle");
      continue;
    }
    for (let j = 0; j < 8; j++) tone(t + j / 2, ch[0] - 12, 0.46, 0.19, "sawtooth", low);
    for (const j of [0, 1.5, 2, 3.5]) for (const p of [ch[0], ch[2]]) tone(t + j, p, 0.55, 0.1, "sawtooth", dirt);
    ch.forEach((p) => tone(t, p + 12, 4, 0.045, "triangle"));
    for (const j of [0, 1.5, 2]) tone(t + j, 150, 0.32, 0.5, "sine", master, 42);
    for (const j of [1, 3]) hiss(t + j, 0.32, 0.34, 1500, "bandpass"), hiss(t + j, 0.2, 0.16, 4200);
    for (let j = 0; j < 8; j++) hiss(t + j / 2, 0.1, 0.07, 8000);
  }
  if (s.drop != null) hiss(s.drop + 1, 3, 0.25, 500, "bandpass", true);
  hiss(s.chorusAt, 3, 0.2, 5000);
  for (const n of s.notes) tone(n.t, n.p, n.len * 0.95, 0.24, "triangle", mel);
  return { master, mel, sec, beat: () => (ctx.currentTime - start) / sec, stop: () => mix.disconnect() };
}
