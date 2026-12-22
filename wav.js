// 録音（Blob）を16kHz・モノラルに変換する。cut で取り出した範囲だけをWAVにする
export async function decodeVoice(blob) {
  const ctx = new OfflineAudioContext(1, 1, 16000);
  return (await ctx.decodeAudioData(await blob.arrayBuffer())).getChannelData(0);
}
export function cutWav(pcm, from, sec, rate = 16000) {
  const a = Math.max(0, Math.min(pcm.length, Math.round(from * rate))), part = pcm.subarray(a, a + Math.round(sec * rate)), v = new DataView(new ArrayBuffer(44 + part.length * 2)),
    s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, "RIFF"); v.setUint32(4, 36 + part.length * 2, true); s(8, "WAVEfmt ");
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  s(36, "data"); v.setUint32(40, part.length * 2, true);
  part.forEach((x, i) => v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 32767, true));
  return new Blob([v.buffer], { type: "audio/wav" });
}
