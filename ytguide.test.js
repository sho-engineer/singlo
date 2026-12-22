// node ytguide.test.js: YouTube のお手本バー（声・MIDI から作る、時刻合わせ、判定）
import assert from "node:assert/strict";
import { guideFromVoice, guideFromMidi, GuideMatch, VideoClock, foldedError } from "./ytguide.js";
import { writeMidi } from "./audio/midi.js";
const sing = (from, sec, p, wob = 0.1) => Array.from({ length: Math.round(sec / 0.05) }, (_, i) => ({ t: from + i * 0.05, p: p + wob * Math.sin(i) }));
const take = [...sing(10, 1, 60), ...sing(11, 0.05, 61.3), ...sing(11.1, 1, 64, 0.3), ...sing(13, 2, 62)];
const notes = guideFromVoice(take);
assert.deepEqual(notes.map((n) => n.p), [60, 64, 62]);
assert(Math.abs(notes[0].t - 10) < 0.06 && Math.abs(notes[2].len - 2) < 0.1);
// 歌い直した所は新しい声になる
assert.deepEqual(guideFromVoice([...take, ...sing(10, 1, 67)]).map((n) => n.p), [67, 64, 62]);
assert.deepEqual(guideFromVoice([]), []);
assert.deepEqual(guideFromMidi(writeMidi([{ start: 0.5, dur: 0.5, p: 60 }, { start: 1, dur: 1, p: 67 }])).map((n) => [n.p, +n.t.toFixed(2)]), [[60, 0.5], [67, 1]]);
assert.throws(() => guideFromMidi(new Uint8Array([1, 2, 3, 4])));
assert.equal(foldedError(48.2, 60), 20);
const run = (shift, offset = 0) => {
  const m = new GuideMatch({ notes, offset }),
    judged = [];
  for (let t = 9; t < 16; t += 0.05) {
    const n = notes.find((n) => t >= n.t + offset && t < n.t + offset + n.len);
    const j = m.add(t, n && shift != null ? n.p + shift : NaN, 0.05);
    if (j) judged.push(j);
  }
  return [m.result(0.05), judged];
};
assert.equal(run(0)[0], null); // 5秒未満は測定不能
notes.push({ t: 15.05, len: 0.9, p: 65 }, { t: 16, len: 5, p: 65 });
const long = (shift) => {
  const m = new GuideMatch({ notes });
  for (let t = 9; t < 22; t += 0.05) {
    const n = notes.find((n) => t >= n.t && t < n.t + n.len);
    m.add(t, n && shift != null ? n.p + shift : NaN, 0.05);
  }
  return m.result(0.05);
};
assert(long(0) > 0.98);
assert(long(-12) > 0.98); // 1オクターブ下でも同じ
assert.equal(long(1), 0); // 半音ずれは不合格
assert.equal(long(null), 0); // 無音は加点しない
assert.deepEqual(run(0, 0.5)[1].slice(0, 2), ["PERFECT", "PERFECT"]);
let now = 0;
const c = new VideoClock(() => now);
assert.equal(c.time(), null);
c.info({ currentTime: 30, playerState: 1 });
now = 400;
assert(Math.abs(c.time() - 30.4) < 1e-9);
c.info({ currentTime: 30.5 });
assert(c.time() > 30.4 && c.time() < 30.5); // 細かいずれはなめらかに寄せる
c.info({ currentTime: 80 });
assert.equal(c.time(), 80); // 早送りはすぐ合わせる
c.info({ playerState: 2 });
now = 5000;
assert.equal(c.time(), 80); // 一時停止中は進まない
console.log("YouTube guide: from voice/MIDI, match (octave, silence, wrong note), clock OK");
