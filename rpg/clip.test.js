// 15秒の予告編: 時間の計算（絵と音の組み立ては clip.ui.test.js）
import assert from "node:assert/strict";
import { SEC, VOICE, TYPES, colorAt, loudAt, typeOf } from "./clip.js";
const m = { sec: 13, wave: Array.from({ length: 64 }, (_, i) => (i > 20 && i < 30 ? 0 : 0.7)) };
assert.equal(VOICE + m.sec, SEC, "歌声は、動画の終わりまで入る");
for (const x of [m, null, { sec: 4, wave: Array(64).fill(0) }]) {
  let was = 0; for (let t = 0; t <= SEC; t += 0.05) { const c = colorAt(t, x); assert(c >= was - 1e-9 && c >= 0 && c <= 1, "色は、もどる一方で、消えない"); was = c; }
  assert.equal(colorAt(VOICE, x), 0, "歌う前は、色がない"); assert.equal(colorAt(SEC, x), 1, "おわりには、ぜんぶもどる");
}
const at = (i) => VOICE + (i / 64) * m.sec, gain = (a, b) => colorAt(at(b), m) - colorAt(at(a), m);
assert(gain(12, 18) > gain(22, 28) * 3, "声の出ているところで、色がひろがる");
assert.equal(loudAt(0.5, m), 0); assert(loudAt(at(10), m) > 0.6); assert(loudAt(at(25), m) < 0.01); assert.equal(loudAt(at(70), m), 0);
assert.equal(colorAt(5, m), colorAt(5, m), "同じ歌声なら、いつも同じ");
assert.equal(typeOf({ isTypeSupported: () => true }), TYPES[0]); assert.equal(typeOf({ isTypeSupported: (t) => t === "video/webm" }), "video/webm"); assert.equal(typeOf({ isTypeSupported: () => false }), null); assert.equal(typeOf(null), null);
console.log("clip ok");
