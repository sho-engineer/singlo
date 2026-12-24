// ロロの歌声（VOICEVOX:満別花丸 で作った歌声のファイル）。使う歌のぶんだけ、その場で読みこむ
// ファイルがまだ来ていない・読めないときは、予備の合成の声（robot.js）で歌う
import { sing as robot } from "./robot.js";
import { shift } from "./psola.js";
const got = new Map(); // 曲の番号 → { bytes, info, wave }
let index = null;
const infos = () => (index ||= fetch("/rpg/voice/index.json").then((r) => (r.ok ? r.json() : {})).catch(() => ((index = null), {})));
export const rowOf = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
// 高さの線: 2コマ（1/46.875秒）おき。0 = 息や間
export const pitchAt = (row) => (t) => { const v = row[Math.min(row.length - 1, Math.max(0, Math.round(t * 46.875)))]; return v ? 440 * 2 ** ((v / 6 + 40 - 69) / 12) : 0; };
export function fetchVoice(id) {
  if (id == null) return Promise.resolve(null);
  const key = String(id);
  if (!got.has(key)) got.set(key, (async () => {
    const info = (await infos())[key]; if (!info) return null;
    const r = await fetch(`/rpg/voice/${encodeURIComponent(key)}.mp3`); if (!r.ok) return null;
    return { info, row: rowOf(info.f), bytes: await r.arrayBuffer(), wave: null };
  })().catch(() => { got.delete(key); return null; }));
  return got.get(key);
}
// mp3 は、機械によって頭に少し間が入る。声の出はじめで、位置を合わせる
export const onsetOf = (x, sr) => { const n = Math.min(x.length, sr); for (let i = 0; i < n; i++) if (Math.abs(x[i]) > 0.05) return i / sr; return null; };
export async function openVoice(ctx, id) {
  const v = await fetchVoice(id); if (!v) return null;
  try { if (!v.wave || v.wave.sampleRate !== ctx.sampleRate) { v.wave = await ctx.decodeAudioData(v.bytes.slice(0)); const on = onsetOf(v.wave.getChannelData(0), v.wave.sampleRate); v.head = v.info.head + (on == null ? 0 : on - v.info.on); } return v; } catch { return null; }
}
// 部屋の、ごく短い響き
let room = null;
export function echoOf(ctx) {
  if (room?.sampleRate !== ctx.sampleRate) { const n = Math.round(ctx.sampleRate * 0.9); room = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { low += ((Math.random() * 2 - 1) - low) * 0.42; d[i] = low * (1 - i / n) ** 3.2 * (i < 300 ? i / 300 : 1); } } }
  const c = ctx.createConvolver(); c.buffer = room; return c;
}
// notes: 歌わせる音符（t は、at を 0 とした拍）。voice = openVoice の返り値, from = 歌い出しから数えた、切り出しの始まり（拍）。戻り値は、止める関数
export function sing(ctx, out, notes, { at, sec, gain = 0.5, key = 0, voice = null, from = 0 }) {
  if (!voice) return robot(ctx, out, notes, { at, sec, gain, key });
  const sr = voice.wave.sampleRate, all = voice.wave.getChannelData(0), len = (notes.at(-1).t + notes.at(-1).len) * sec, a = Math.max(0, voice.head + from * sec - 0.07), b = Math.min(voice.wave.duration, voice.head + from * sec + len + 0.18);
  if (b - a < 0.3) return robot(ctx, out, notes, { at, sec, gain, key });
  const pitch = pitchAt(voice.row), part = shift(all.slice(Math.round(a * sr), Math.round(b * sr)), sr, (t) => pitch(t + a - (voice.head - voice.info.head)), 2 ** (key / 12)), buf = ctx.createBuffer(1, part.length, sr), src = ctx.createBufferSource(), g = ctx.createGain(), wet = ctx.createGain(), start = Math.max(ctx.currentTime, at - (voice.head + from * sec - a));
  buf.copyToChannel(part, 0); src.buffer = buf;
  const level = gain * 1.7;
  g.gain.setValueAtTime(0.0001, start); g.gain.linearRampToValueAtTime(level, start + 0.03); g.gain.setValueAtTime(level, start + Math.max(0.05, b - a - 0.12)); g.gain.linearRampToValueAtTime(0.0001, start + b - a);
  wet.gain.value = 0.16;
  src.connect(g).connect(out); g.connect(echoOf(ctx)).connect(wet).connect(out);
  src.start(start);
  return () => { const now = ctx.currentTime; g.gain.cancelScheduledValues(now); g.gain.setTargetAtTime(0, now, 0.03); try { src.stop(now + 0.15); } catch { /* 停止済み */ } };
}
