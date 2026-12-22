import { encodeWav } from "../audio/dsp.js";
import { songs } from "../music.js";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// 仮想マイク用の歌声: きらきら星を、前奏・後奏は無音、音程は少し高め（+12¢）、のばす音にビブラートをつけて合成する
// （ガイド音そのままの完璧な音程だと「回り込み」と判定されるため、人の歌らしいずれを入れる）
export function sungWav() {
  const s = songs[0],
    sr = 48000,
    beat = 60 / s.bpm,
    x = new Float32Array(Math.ceil((s.end + 2) * beat * sr));
  let seed = 3;
  for (let i = 0; i < x.length; i++) x[i] = ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.002;
  for (const n of s.notes) {
    const a = Math.round(n.t * beat * sr),
      b = Math.round((n.t + n.len * 0.94) * beat * sr);
    let ph = 0;
    for (let i = a; i < b; i++) {
      const t = (i - a) / sr,
        cents = 12 + (n.len >= 2 ? 30 * Math.sin(2 * Math.PI * 5.5 * Math.max(0, t - 0.25)) * Math.min(1, Math.max(0, t - 0.25) * 4) : 0);
      ph += (2 * Math.PI * 440 * 2 ** ((n.p - 69 + cents / 100) / 12)) / sr;
      const env = Math.min(1, t / 0.03, (b - i) / sr / 0.03) * (0.25 + 0.1 * Math.sin(n.t));
      x[i] += env * (Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph));
    }
  }
  const file = join(tmpdir(), "singlo-e2e-sung.wav");
  writeFileSync(file, Buffer.from(encodeWav([x], sr)));
  return file;
}
