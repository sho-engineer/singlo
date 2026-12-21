// 端末内で動く音声処理の基礎部品（FFT・WAV 読み書き・切り出し）。ブラウザと Node の両方で動く。
export function fft(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const a = ((inverse ? 2 : -2) * Math.PI) / len,
      wr = Math.cos(a),
      wi = Math.sin(a);
    for (let i = 0; i < n; i += len) {
      let cr = 1,
        ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const ur = re[i + k],
          ui = im[i + k],
          vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci,
          vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
        re[i + k] = ur + vr;
        im[i + k] = ui + vi;
        re[i + k + len / 2] = ur - vr;
        im[i + k + len / 2] = ui - vi;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
  if (inverse)
    for (let i = 0; i < n; i++) {
      re[i] /= n;
      im[i] /= n;
    }
}
export const hann = (n) => Float32Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n));
export const rms = (a, from = 0, to = a.length) => {
  let s = 0;
  for (let i = from; i < to; i++) s += a[i] * a[i];
  return Math.sqrt(s / Math.max(1, to - from));
};
export const median = (a) => {
  if (!a.length) return NaN;
  const b = [...a].sort((x, y) => x - y);
  return b.length % 2 ? b[b.length >> 1] : (b[b.length / 2 - 1] + b[b.length / 2]) / 2;
};
export const quantile = (a, q) => {
  if (!a.length) return NaN;
  const b = [...a].sort((x, y) => x - y);
  return b[Math.min(b.length - 1, Math.max(0, Math.floor(q * (b.length - 1))))];
};

// WAV（PCM16 / Float32、モノラル・ステレオ）を読む
export function decodeWav(buf) {
  const v = new DataView(buf instanceof ArrayBuffer ? buf : buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  const tag = (o) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE") throw Error("WAV ではありません");
  let o = 12,
    fmt,
    data;
  while (o + 8 <= v.byteLength) {
    const id = tag(o),
      size = v.getUint32(o + 4, true);
    if (id === "fmt ") fmt = { format: v.getUint16(o + 8, true), channels: v.getUint16(o + 10, true), rate: v.getUint32(o + 12, true), bits: v.getUint16(o + 22, true) };
    if (id === "data") data = { at: o + 8, size: Math.min(size, v.byteLength - o - 8) };
    o += 8 + size + (size & 1);
  }
  if (!fmt || !data) throw Error("WAV の形式が読めません");
  const bytes = fmt.bits / 8,
    frames = Math.floor(data.size / bytes / fmt.channels),
    ch = Array.from({ length: fmt.channels }, () => new Float32Array(frames));
  for (let i = 0; i < frames; i++)
    for (let c = 0; c < fmt.channels; c++) {
      const at = data.at + (i * fmt.channels + c) * bytes;
      ch[c][i] =
        fmt.format === 3 && fmt.bits === 32 ? v.getFloat32(at, true) : fmt.bits === 16 ? v.getInt16(at, true) / 32768 : fmt.bits === 8 ? (v.getUint8(at) - 128) / 128 : fmt.bits === 24 ? ((v.getUint8(at) | (v.getUint8(at + 1) << 8) | (v.getInt8(at + 2) << 16)) / 8388608) : 0;
    }
  return { sampleRate: fmt.rate, channels: ch };
}
// PCM16 の WAV を作る（書き出し・ダウンロード用）
export function encodeWav(channels, sampleRate) {
  const n = channels[0].length,
    c = channels.length,
    out = new ArrayBuffer(44 + n * c * 2),
    v = new DataView(out),
    put = (o, s) => [...s].forEach((x, i) => v.setUint8(o + i, x.charCodeAt(0)));
  put(0, "RIFF");
  v.setUint32(4, 36 + n * c * 2, true);
  put(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, c, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * c * 2, true);
  v.setUint16(32, c * 2, true);
  v.setUint16(34, 16, true);
  put(36, "data");
  v.setUint32(40, n * c * 2, true);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < c; k++) v.setInt16(44 + (i * c + k) * 2, Math.max(-1, Math.min(1, channels[k][i])) * 32767, true);
  return out;
}
export const mono = (channels) =>
  channels.length === 1 ? channels[0] : Float32Array.from(channels[0], (x, i) => channels.reduce((s, ch) => s + ch[i], 0) / channels.length);

// 区間の切り出し（端は 10ms でフェード）
export function trim(channels, sampleRate, start, end) {
  const a = Math.max(0, Math.floor(start * sampleRate)),
    b = Math.min(channels[0].length, Math.floor(end * sampleRate)),
    fade = Math.min(Math.floor(sampleRate * 0.01), Math.floor((b - a) / 2));
  return channels.map((ch) => {
    const out = ch.slice(a, Math.max(a, b));
    for (let i = 0; i < fade; i++) {
      out[i] *= i / fade;
      out[out.length - 1 - i] *= i / fade;
    }
    return out;
  });
}
