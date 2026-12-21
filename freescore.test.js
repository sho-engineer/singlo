// node freescore.test.js: 正解メロディなし採点の単体試験
import assert from "node:assert/strict";
import { freeScore, chromaFrom, harmony, key, STEP } from "./freescore.js";
const melody = [60, 62, 64, 65, 67, 65, 64, 62]; // ドレミファソファミレ
function sing({ detune = 0, wobble = 0, err = 0, rest = true, bgm = false, off = 0 }) {
  const frames = [];
  for (let rep = 0; rep < 4; rep++)
    for (const n of melody) {
      const bad = err ? (Math.random() - 0.5) * err : 0;
      for (let i = 0; i < 12; i++) {
        const f = {
          pitch: n + detune + bad + wobble * Math.sin(i * 1.3),
          rms: 0.05 + 0.03 * Math.sin(frames.length / 20),
        };
        if (bgm) {
          const c = Array(12).fill(0.05);
          for (const k of [0, 4, 7]) c[(n - off + k + 120) % 12] += 1;
          Object.assign(f, { chroma: c, bgm: 0.02 });
        }
        frames.push(f);
      }
      if (rest) for (let i = 0; i < 3; i++) frames.push({ pitch: NaN, rms: 0 });
    }
  return frames;
}
const good = freeScore(sing({}));
const detuned = freeScore(sing({ detune: 0.3 }));
const sloppy = freeScore(sing({ err: 0.8, wobble: 0.4 }));
assert(good && good.mode === "simple" && good.total > 85, "good " + good?.total);
assert(Math.abs(detuned.total - good.total) < 3, "全体のずれは補正される");
assert(sloppy.total < good.total - 20, "sloppy " + sloppy.total);
assert.equal(freeScore(sing({}).slice(0, 100)), null, "10秒未満は採点しない");
assert.equal(freeScore(Array(500).fill({ pitch: NaN, rms: 0 })), null, "無音は採点しない");
const fit = freeScore(sing({ bgm: true }));
const clash = freeScore(sing({ bgm: true, off: 1 }));
assert.equal(fit.mode, "key");
assert(fit.parts[0].value > 25 && clash.parts[0].value < 10, fit.parts[0].value + " " + clash.parts[0].value);
assert(fit.total > clash.total + 15);
// スペクトル→12音: A4(440Hz)とC#5とE5の和音
const sr = 48000, size = 8192, db = new Float32Array(size / 2).fill(-120);
for (const hz of [440, 554.37, 659.26]) db[Math.round(hz / (sr / size))] = -10;
const c = chromaFrom(db, sr, size);
assert.equal(c.indexOf(Math.max(...c)) % 12 === 9 || c.indexOf(Math.max(...c)) === 1 || c.indexOf(Math.max(...c)) === 4, true);
assert(harmony(69, c) === 1 && harmony(70, c) === 0);
assert.equal(harmony(71, c, [9, 11, 1, 2, 4, 6, 8]), 0.6);
const cMajor = Array(12).fill(0); for (const k of [0, 2, 4, 5, 7, 9, 11]) cMajor[k] = 1; cMajor[0] = cMajor[7] = 2;
assert.equal(key(cMajor), "C メジャー");
console.log("free score:", good.total.toFixed(1), detuned.total.toFixed(1), sloppy.total.toFixed(1), "key:", fit.total.toFixed(1), clash.total.toFixed(1), "OK");
