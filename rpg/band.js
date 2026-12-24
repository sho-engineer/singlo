// 戦闘用のバンド伴奏（素材なし・すべてその場で合成）。Aメロは静かに、サビでドラムとギターが入る
import { hz } from "../sound.js";
const ROOT = { C: 48, Dm: 50, Em: 52, E: 52, F: 53, G: 55, Am: 57 };
export const triad = (name) => { const r = ROOT[name]; return [r, r + (name.endsWith("m") ? 3 : 4), r + 7]; };
export function band(ctx, s, { key = 0, back = 0.6, guide = 0, to: dest = ctx.destination } = {}) {
  const sec = 60 / s.bpm, start = ctx.currentTime + 0.12,
    mix = ctx.createDynamicsCompressor(), out = ctx.createGain(), master = ctx.createGain(), mel = ctx.createGain(), dirt = ctx.createWaveShaper(), low = ctx.createBiquadFilter();
  master.gain.value = back;
  mel.gain.value = guide;
  dirt.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 3));
  low.type = "lowpass";
  low.frequency.value = 2300;
  dirt.connect(low).connect(master);
  master.connect(mix);
  mel.connect(mix);
  out.gain.value = 0.9; // 音が割れないように
  mix.connect(out).connect(dest);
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
  const meter = s.meter || 4, lead = s.bars.find((x) => x.part !== "intro").t, off = s.swing ? 2 / 3 : 0.5; // off = 裏の8分の位置
  if (!s.still) for (let i = Math.max(0, lead - meter); i < lead; i += meter === 6 ? 3 : 1) hiss(i, 0.12, 0.35, 5200); // 歌い出しの1小節前から数える
  for (const n of s.intro || []) { tone(n.t, n.p + 12, n.len * 0.98, 0.1, "triangle"); tone(n.t, n.p, n.len * 0.98, 0.07, "sawtooth", low); } // 前奏
  s.bars.forEach(({ t, chord, part, beats = 4 }, bar) => {
    // 「F-C」は、1小節の途中で変わる和音（4拍子は2+2、3拍子は2+1）
    const names = chord.split("-"), turn = names.length > 1 ? (meter === 6 ? 3 : 2) : beats, chordAt = (j) => triad(names[j >= turn ? 1 : 0]), parts = names.map((n, k) => [k ? turn : 0, k ? beats - turn : turn, triad(n)]);
    const quiet = part !== "chorus", last = bar === s.bars.length - 1;
    if (quiet) {
      for (const [j, len, ch] of parts) { ch.forEach((p, k) => tone(t + j + k * 0.06, p + 12, len - 0.2, 0.06, "triangle")); tone(t + j, ch[0] - 12, len - 0.2, 0.16, "sine"); }
      if (meter === 6) for (let j = 0; j < 6; j++) tone(t + j, chordAt(j)[[0, 1, 2, 1, 2, 1][j]] + 12, 1, 0.045, "triangle");
      else for (let j = 0; j < beats; j++) [0, off].forEach((h, k) => tone(t + j + h, chordAt(j)[[0, 1, 2, 1][(j * 2 + k) % 4]] + 12, 0.5, 0.045, "triangle"));
      return;
    }
    for (const [j, len, ch] of parts) ch.forEach((p) => tone(t + j, p + 12, len, 0.045, "triangle"));
    if (last && s.meter) { for (const p of chordAt(0)) tone(t, p, beats, 0.1, "sawtooth", dirt); tone(t, chordAt(0)[0] - 12, beats, 0.2, "sawtooth", low); tone(t, 150, 0.32, 0.5, "sine", master, 42); hiss(t, 2, 0.2, 5000); return; } // 終わりは、のばして止める
    if (meter === 6) { // 8分の6: ゆったりと、2つめの頭で強く打つ
      for (let j = 0; j < 6; j++) { tone(t + j, chordAt(j)[0] - 12, 0.9, j % 3 ? 0.11 : 0.19, "sawtooth", low); hiss(t + j, 0.2, 0.06, 8000); }
      for (const j of [0, 3]) { const ch = chordAt(j); for (const p of [ch[0], ch[2]]) tone(t + j, p, 2.6, 0.09, "sawtooth", dirt); }
      for (const j of [0, 5]) tone(t + j, 150, 0.5, j ? 0.3 : 0.5, "sine", master, 42);
      hiss(t + 3, 0.5, 0.34, 1500, "bandpass"); hiss(t + 3, 0.3, 0.16, 4200);
      return;
    }
    if (beats === 3) { // 4分の3
      const ch = chordAt(0), end = chordAt(2);
      tone(t, ch[0] - 12, 1.9, 0.2, "sawtooth", low); tone(t + 2, end[bar % 2 ? 2 : 0] - 12, 0.9, 0.15, "sawtooth", low);
      for (const j of [1, 2]) { const c = chordAt(j); for (const p of [c[0], c[2]]) tone(t + j, p, 0.5, 0.07, "sawtooth", dirt); }
      tone(t, 150, 0.32, 0.5, "sine", master, 42); if (bar % 2) tone(t + 2.5, 150, 0.28, 0.32, "sine", master, 42);
      hiss(t + 1, 0.2, 0.14, 1500, "bandpass"); hiss(t + 2, 0.3, 0.26, 1500, "bandpass"); hiss(t + 2, 0.2, 0.12, 4200);
      for (let j = 0; j < 3; j++) for (const h of [0, off]) hiss(t + j + h, 0.1, h ? 0.045 : 0.07, 8000);
      return;
    }
    for (let j = 0; j < beats; j++) for (const h of [0, off]) { tone(t + j + h, chordAt(j)[0] - 12, 0.46, 0.19, "sawtooth", low); hiss(t + j + h, 0.1, 0.07, 8000); }
    for (const j of [0, 1 + off, 2, 3 + off]) { const ch = chordAt(j); for (const p of [ch[0], ch[2]]) tone(t + j, p, 0.55, 0.1, "sawtooth", dirt); }
    for (const j of [0, 1 + off, 2]) tone(t + j, 150, 0.32, 0.5, "sine", master, 42);
    for (const j of [1, 3]) hiss(t + j, 0.32, 0.34, 1500, "bandpass"), hiss(t + j, 0.2, 0.16, 4200);
  });
  if (s.drop != null) hiss(s.drop + 1, 3, 0.25, 500, "bandpass", true);
  hiss(s.chorusAt, 3, 0.2, 5000);
  for (const n of s.notes) tone(n.t, n.p, n.len * 0.95, 0.24, "triangle", mel);
  return { master, mel, sec, beat: () => (ctx.currentTime - start) / sec, stop: () => mix.disconnect() };
}
