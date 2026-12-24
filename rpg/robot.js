// ロロの予備の声: 歌声のファイルを読みこめないときだけ使う、小さな合成の声（歌詞の母音に合わせて、声の色を変える）
const ROWS = { a: "あかさたなはまやらわがざだばぱぁゃ", i: "いきしちにひみりぎじぢびぴぃ", u: "うくすつぬふむゆるぐずづぶぷぅゅ", e: "えけせてねへめれげぜでべぺぇ", o: "おこそとのほもよろをごぞどぼぽぉょ", n: "んっ" };
const SHAPE = { a: [900, 1450, 2900], i: [360, 2600, 3500], u: [420, 1400, 2700], e: [560, 2200, 3000], o: [560, 1000, 2800], n: [330, 1100, 2300] }; // 口の形ごとの響き（Hz）
export const vowelOf = (x) => { const c = ([...x].findLast((k) => k !== "ー" && k !== "っ") || "あ").replace(/[ァ-ヶ]/, (k) => String.fromCharCode(k.charCodeAt(0) - 96)); return Object.keys(ROWS).find((v) => ROWS[v].includes(c)) || "a"; };
const hz = (p) => 440 * 2 ** ((p - 69) / 12);
// notes: { x: 文字, t: 拍, len: 拍, p: 高さ }。at = はじめる時刻（秒）、sec = 1拍の秒数。戻り値は、止める関数
export function sing(ctx, out, notes, { at, sec, gain = 0.5, key = 0 }) {
  const saw = ctx.createOscillator(), tri = ctx.createOscillator(), lfo = ctx.createOscillator(), depth = ctx.createGain(), amp = ctx.createGain(), body = ctx.createGain(), end = at + (notes.at(-1).t + notes.at(-1).len) * sec;
  saw.type = "sawtooth"; tri.type = "triangle"; lfo.frequency.value = 5.6; depth.gain.value = 0;
  lfo.connect(depth); depth.connect(saw.detune); depth.connect(tri.detune);
  amp.gain.setValueAtTime(0.0001, Math.max(0, at - 0.02));
  const bands = [[1, 7], [0.55, 9], [0.22, 10]].map(([v, q]) => { const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = "bandpass"; f.Q.value = q; g.gain.value = v; saw.connect(f).connect(g).connect(amp); return f; });
  body.gain.value = 0.34; tri.connect(body).connect(amp);
  const level = ctx.createGain(); level.gain.value = gain; amp.connect(level).connect(out);
  notes.forEach((n, i) => {
    const a = at + n.t * sec, b = a + n.len * sec, f = hz(n.p + key), prev = notes[i - 1], joined = prev && n.t - (prev.t + prev.len) < 0.05, shape = SHAPE[vowelOf(n.x || "あ")], stop = /っ$/.test(n.x || "");
    for (const o of [saw, tri]) { o.frequency.setValueAtTime(joined ? hz(prev.p + key) : f * 0.97, a); o.frequency.exponentialRampToValueAtTime(f, a + 0.05); }
    bands.forEach((q, k) => q.frequency.setTargetAtTime(shape[k], a, 0.018));
    // 子音のかわりに、音の頭をほんの少し沈める
    amp.gain.setTargetAtTime(joined ? 0.18 : 0.0001, a - 0.012, 0.008);
    amp.gain.setTargetAtTime(0.62, a + 0.022, 0.018);
    depth.gain.setTargetAtTime(0, a, 0.01);
    if (n.len * sec > 0.5) depth.gain.setTargetAtTime(26, a + 0.28, 0.12); // のばす音は、少し揺れる
    const off = b - (stop ? 0.12 : i === notes.length - 1 ? 0.16 : 0.03), next = notes[i + 1];
    if (stop || !next || next.t - (n.t + n.len) > 0.05) amp.gain.setTargetAtTime(0.0001, off, 0.05);
  });
  for (const o of [saw, tri, lfo]) { o.start(Math.max(ctx.currentTime, at - 0.02)); o.stop(end + 0.4); }
  return () => { level.gain.setTargetAtTime(0, ctx.currentTime, 0.02); for (const o of [saw, tri, lfo]) try { o.stop(ctx.currentTime + 0.12); } catch { /* 停止済み */ } };
}
