// 道場のお手本の歌声（VOICEVOX:雀松朱司 で作った歌声のファイル）。高さごとに1本で、稽古が順に入っている
// まだ届いていない・読めないときは null を返し、呼ぶ側が音で鳴らす
import { echoOf, onsetOf } from "./lolo.js";
export const AT = { one: 0.22, step: 3.74, jump: 10.16, long: 15.68, shakuri: 20.7, kobushi: 25.32, fall: 29.94, vibrato: 34.26 }; // 稽古の、はじまり（秒）
const ON = { 48: 0.221, 55: 0.219, 60: 0.214 }; // ファイルの中で、最初に声が出る所
const got = new Map(); // 高さ → { bytes, wave, head }
export function fetchMaster(base) {
  if (!ON[base]) return Promise.resolve(null);
  if (!got.has(base)) got.set(base, fetch(`/rpg/voice/dojo-${base}.mp3`).then(async (r) => (r.ok ? { bytes: await r.arrayBuffer(), wave: null } : Promise.reject())).catch(() => (got.delete(base), null)));
  return got.get(base);
}
export async function openMaster(ctx, base) {
  const v = await fetchMaster(base); if (!v) return null;
  try {
    if (v.wave?.sampleRate !== ctx.sampleRate) { v.wave = await ctx.decodeAudioData(v.bytes.slice(0)); const on = onsetOf(v.wave.getChannelData(0), v.wave.sampleRate); v.head = on == null ? 0 : on - ON[base]; } // mp3 は、機械によって頭に少し間が入る
    return v;
  } catch { return null; }
}
// at から len 秒ぶん歌う。声の出だしは、ほんの少し前から入れる
export function teach(ctx, out, v, id, { at, len, gain = 1 }) {
  const src = ctx.createBufferSource(), g = ctx.createGain(), wet = ctx.createGain(), pre = 0.08, tail = 0.2;
  src.buffer = v.wave; wet.gain.value = 0.12;
  g.gain.setValueAtTime(0.0001, at - pre); g.gain.linearRampToValueAtTime(gain, at - pre + 0.02); g.gain.setValueAtTime(gain, at + len - 0.05); g.gain.linearRampToValueAtTime(0.0001, at + len + tail);
  src.connect(g).connect(out); g.connect(echoOf(ctx)).connect(wet).connect(out);
  src.start(at - pre, Math.max(0, AT[id] + v.head - pre), len + pre + tail);
}
