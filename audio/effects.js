// 録音の加工: 音量・エコー・リバーブ。原音は残し、加工したものは別の録音として保存する。
// OfflineAudioContext があればそれで、なければ（テスト環境など）同じ計算を JS で行う。
export const DEFAULT_FX = { volume: 1, echo: { time: 0.25, feedback: 0.3, mix: 0 }, reverb: { seconds: 1.8, mix: 0 } };
// 残響の応答（指数的に減衰するノイズ）。seed を固定して毎回同じ響きにする
export function impulse(sampleRate, seconds, seed = 7) {
  const n = Math.max(1, Math.floor(sampleRate * seconds)),
    out = [new Float32Array(n), new Float32Array(n)];
  let x = seed;
  const rnd = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;
  for (const ch of out) for (let i = 0; i < n; i++) ch[i] = rnd() * Math.pow(1 - i / n, 3);
  return out;
}
export function applyFx(channels, sampleRate, fx = DEFAULT_FX) {
  const vol = Math.max(0, Math.min(2, fx.volume ?? 1)),
    e = fx.echo || {},
    r = fx.reverb || {};
  return channels.map((src, c) => {
    const n = src.length,
      out = new Float32Array(n);
    // エコー: 遅らせた音を戻しながら重ねる
    const d = Math.max(1, Math.round((e.time || 0.25) * sampleRate)),
      fb = Math.max(0, Math.min(0.9, e.feedback || 0)),
      wet = new Float32Array(n);
    if (e.mix > 0) for (let i = d; i < n; i++) wet[i] = src[i - d] + wet[i - d] * fb;
    for (let i = 0; i < n; i++) out[i] = src[i] + wet[i] * (e.mix || 0);
    // リバーブ: 短い応答との畳み込み（長い応答は間引いて計算量を抑える）
    if (r.mix > 0) {
      const ir = impulse(sampleRate, Math.max(0.1, Math.min(4, r.seconds || 1.8)))[c % 2],
        step = Math.max(1, Math.floor(ir.length / 1500)),
        rev = new Float32Array(n);
      for (let k = 0; k < ir.length; k += step) {
        const g = (ir[k] * step) / 40;
        if (Math.abs(g) < 1e-5) continue;
        for (let i = k; i < n; i++) rev[i] += out[i - k] * g;
      }
      for (let i = 0; i < n; i++) out[i] = out[i] * (1 - r.mix * 0.3) + rev[i] * r.mix;
    }
    for (let i = 0; i < n; i++) out[i] = Math.max(-1, Math.min(1, out[i] * vol));
    return out;
  });
}
// ブラウザ: Web Audio のノードで同じ加工を組み、書き出す
export async function renderFx(buffer, fx = DEFAULT_FX) {
  if (typeof OfflineAudioContext === "undefined") return applyFx(Array.from({ length: buffer.numberOfChannels }, (_, c) => buffer.getChannelData(c)), buffer.sampleRate, fx);
  const tail = (fx.reverb?.mix > 0 ? fx.reverb.seconds : 0) + (fx.echo?.mix > 0 ? 1.5 : 0);
  const ctx = new OfflineAudioContext(2, Math.ceil((buffer.duration + tail) * buffer.sampleRate), buffer.sampleRate);
  const src = ctx.createBufferSource(),
    out = ctx.createGain();
  src.buffer = buffer;
  out.gain.value = fx.volume ?? 1;
  src.connect(out);
  if (fx.echo?.mix > 0) {
    const d = ctx.createDelay(2),
      fb = ctx.createGain(),
      mix = ctx.createGain();
    d.delayTime.value = fx.echo.time;
    fb.gain.value = fx.echo.feedback;
    mix.gain.value = fx.echo.mix;
    src.connect(d);
    d.connect(fb).connect(d);
    d.connect(mix).connect(out);
  }
  if (fx.reverb?.mix > 0) {
    const conv = ctx.createConvolver(),
      mix = ctx.createGain(),
      ir = impulse(buffer.sampleRate, fx.reverb.seconds),
      b = ctx.createBuffer(2, ir[0].length, buffer.sampleRate);
    ir.forEach((ch, i) => b.copyToChannel(ch, i));
    conv.buffer = b;
    mix.gain.value = fx.reverb.mix;
    src.connect(conv).connect(mix).connect(out);
  }
  out.connect(ctx.destination);
  src.start();
  const r = await ctx.startRendering();
  return [r.getChannelData(0), r.getChannelData(1)];
}
