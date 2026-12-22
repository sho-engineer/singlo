// 予告編の音。素材は使わず、すべて合成する
import { SONGS } from "../../rpg/songs.js";
import { band, triad } from "../../rpg/band.js";
import { hz } from "../../sound.js";
import { BEAT, DROP, TITLE, END } from "./film.js";
export async function sound(rate = 44100) {
  // 本編のバンド（サビだけ）を先に作る
  const song = SONGS.yoake, bc = new OfflineAudioContext(2, rate * 18, rate); band(bc, song, { back: 0.9, guide: 0 }); const music = await bc.startRendering(), skip = 0.12 + song.chorusAt * BEAT;
  const c = new OfflineAudioContext(2, rate * END, rate), out = c.createDynamicsCompressor(), all = c.createGain(), wet = c.createConvolver(), send = c.createGain();
  out.threshold.value = -10; out.ratio.value = 5; all.connect(out).connect(c.destination);
  let sd = 5; const nz = () => (sd = (sd * 16807) % 2147483647) / 1073741823.5 - 1;
  const ir = c.createBuffer(2, rate * 4, rate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let l = 0; for (let i = 0; i < d.length; i++) { l += (nz() - l) * 0.35; d[i] = l * (1 - i / d.length) ** 3.4; } }
  wet.buffer = ir; send.gain.value = 0.9; send.connect(wet).connect(all);
  const noise = c.createBuffer(1, rate * 3, rate), nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = nz();
  const env = (pts) => { const g = c.createGain(); g.gain.value = 0; for (const [t, v] of pts) g.gain.linearRampToValueAtTime(v, t); return g; };
  const osc = (type, f, a, e, g, to) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, a); if (to) o.frequency.exponentialRampToValueAtTime(to, e); o.connect(g); o.start(a); o.stop(e); return o; };
  const dry = (g, w = 0.4) => { g.connect(all); const s = c.createGain(); s.gain.value = w; g.connect(s).connect(send); return g; };
  const hiss = (a, e, pts, type, f, q = 0.7, f2, w = 0.3) => { const n = c.createBufferSource(), l = c.createBiquadFilter(); n.buffer = noise; n.loop = true; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(f, a); if (f2) l.frequency.exponentialRampToValueAtTime(f2, e); n.connect(l).connect(dry(env([[0, 0], [a, 0], ...pts, [e, 0]]), w)); n.start(a); n.stop(e); };
  const boom = (t, v = 1) => { osc("sine", 110, t, t + 2.6, dry(env([[0, 0], [t, 0], [t + 0.01, 0.55 * v], [t + 0.5, 0.2 * v], [t + 2.6, 0]]), 0.5), 27); hiss(t, t + 0.9, [[t + 0.005, 0.32 * v]], "lowpass", 700, 0.7, 60, 0.9); };
  const tick = (t, v = 0.3, f = 2600) => { hiss(t, t + 0.05, [[t + 0.002, v]], "bandpass", f, 6, null, 0.7); osc("sine", f * 0.4, t, t + 0.05, dry(env([[0, 0], [t, 0], [t + 0.002, v * 0.25], [t + 0.05, 0]]), 0.8)); };
  const piano = (t, p, v = 0.2, len = 3) => [1, 2, 3, 4.02].forEach((m, i) => osc("sine", hz(p) * m, t, t + len / (1 + i * 0.5), dry(env([[0, 0], [t, 0], [t + 0.006, v * [1, 0.35, 0.14, 0.06][i]], [t + len * 0.18, v * 0.4 * [1, 0.35, 0.14, 0.06][i]], [t + len / (1 + i * 0.5), 0]]), 1.1)));
  const pad = (a, e, ps, v = 0.03, f = 900) => { const l = c.createBiquadFilter(); l.type = "lowpass"; l.frequency.setValueAtTime(f * 0.5, a); l.frequency.linearRampToValueAtTime(f, e); l.connect(dry(env([[0, 0], [a, 0], [a + (e - a) * 0.3, 1], [e - Math.min(0.5, (e - a) * 0.2), 1], [e, 0]]), 1)); for (const p of ps) for (const d of [-0.06, 0.05]) { const g = c.createGain(); g.gain.value = v; g.connect(l); osc("sawtooth", hz(p + d), a, e, g); } };
  // 声のような音: 母音「あ」の響きを作る
  const vox = (a, len, p, v = 0.5) => { const e = a + len, g = dry(env([[0, 0], [a, 0], [a + 0.05, v], [e - 0.06, v * 0.8], [e, 0]]), 0.55); for (const [f, q, m] of [[820, 7, 1], [1240, 9, 0.6], [2850, 11, 0.25]]) { const b = c.createBiquadFilter(), k = c.createGain(); b.type = "bandpass"; b.frequency.value = f; b.Q.value = q; k.gain.value = m; b.connect(k).connect(g); for (const d of [-0.09, 0, 0.08]) { const o = osc("sawtooth", hz(p + d), a, e, b), w = c.createOscillator(), wg = c.createGain(); o.frequency.setValueAtTime(hz(p + d) * 0.965, a); o.frequency.linearRampToValueAtTime(hz(p + d), a + 0.07); w.frequency.value = 5.6; wg.gain.setValueAtTime(0, a); wg.gain.linearRampToValueAtTime(len > 0.6 ? hz(p) * 0.012 : 0, a + Math.min(len, 0.5)); w.connect(wg).connect(o.frequency); w.start(a); w.stop(e); } } };

  // 第一幕: 雨、低い唸り、止まった時計、途切れる鼻歌
  hiss(0.3, 25.3, [[2, 0.05], [25.2, 0.05]], "highpass", 2400, 0.4); hiss(0.3, 25.3, [[2, 0.05], [25.2, 0.045]], "lowpass", 420, 0.4);
  osc("sine", 41, 0.4, 25.4, dry(env([[0, 0], [0.4, 0], [4, 0.07], [25, 0.11], [25.35, 0]]), 0.2)); osc("sine", 61.7, 4, 25.4, dry(env([[0, 0], [4, 0], [9, 0.035], [25, 0.055], [25.35, 0]]), 0.2));
  pad(1, 8, [45, 52], 0.02, 600); pad(8, 13, [41, 48, 56], 0.024, 700); pad(13, 18, [40, 47, 53], 0.03, 800); pad(18, 25.3, [45, 52, 60, 64], 0.022, 1100);
  [[1.6, 64], [2.2, 67], [2.8, 72], [3.6, 71]].forEach(([t, p]) => piano(t, p, 0.13, 3.5));
  for (const t of [4.6, 5.5, 6.5, 7.5]) tick(t, 0.5); boom(4.5, 0.5);
  [[8.3, 69], [9.1, 68], [9.9, 64]].forEach(([t, p]) => piano(t, p, 0.1, 4)); hiss(9.8, 12.4, [[12.3, 0.22]], "bandpass", 300, 1.5, 2600, 0.8); boom(12.4, 0.8);
  boom(13.1, 0.55); hiss(15, 18, [[17.8, 0.09]], "bandpass", 900, 5, 420, 1); tick(18.95, 0.35, 900); tick(19.05, 0.25, 1300); osc("sine", 660, 19.1, 20, dry(env([[0, 0], [19.1, 0], [19.13, 0.06], [20, 0]]), 1), 880);
  [[19.6, 64], [20.1, 67], [20.6, 72], [21.4, 76]].forEach(([t, p]) => piano(t, p, 0.13, 3)); [[22.3, 72], [23, 71], [23.7, 67], [24.4, 64]].forEach(([t, p]) => piano(t, p, 0.12, 3));
  // 息を吸う → サビ
  hiss(26.1, 27.45, [[27.2, 0.2]], "bandpass", 1500, 1.2, 3600, 0.35); hiss(26.6, DROP, [[DROP - 0.03, 0.25]], "highpass", 900, 0.6, 7000, 0.6);
  const m = c.createBufferSource(), mg = dry(env([[0, 0], [DROP - 0.01, 0], [DROP, 1.7], [DROP + 28 * BEAT, 1.7], [DROP + 31 * BEAT, 0.5], [DROP + 32.5 * BEAT, 0]]), 0.12); m.buffer = music; m.connect(mg); m.start(DROP, skip);
  for (const n of song.notes) { const a = DROP + (n.t - song.chorusAt) * BEAT; vox(a, n.len * BEAT * 0.97, n.p, 0.95); vox(a, n.len * BEAT * 0.97, n.p - 12, 0.4); }
  for (const { t, chord } of song.bars) { const a = DROP + (t - song.chorusAt) * BEAT, ch = triad(chord); pad(a, a + 4.2 * BEAT, [ch[0] - 12, ch[0], ch[2], ch[1] + 12, ch[0] + 24], 0.036, 2600); }
  for (const b of [0, 4, 11, 14, 16, 20, 24, 28]) boom(DROP + b * BEAT, b % 8 ? 0.7 : 1); hiss(DROP + 22 * BEAT, DROP + 24 * BEAT, [[DROP + 23.95 * BEAT, 0.2]], "highpass", 700, 0.5, 8000);
  // 題、そして一分だけ進む時計
  boom(TITLE, 1.35); pad(TITLE, TITLE + 5.4, [33, 45, 52, 57, 64], 0.03, 1500); [[0.7, 64], [1.3, 67], [1.9, 72], [2.9, 71], [3.5, 67]].forEach(([t, p]) => piano(TITLE + t, p, 0.13, 3.4));
  tick(TITLE + 5.6, 0.4); boom(TITLE + 6.5, 0.6); tick(TITLE + 6.5, 0.9, 1700);
  return c.startRendering();
}
