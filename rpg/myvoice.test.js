// 話のおわりに流す歌声: よかった所が入り、歌の途中から始まらず、声のない録音は流さない
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { clipOf, level, wave, keepVoice, dropVoice, hasVoice, openMine, SPAN } from "./myvoice.js";
const R = 8000, make = (sec, on) => Float32Array.from({ length: sec * R }, (_, i) => (on(i / R) ? 0.3 * Math.sin(i * 0.4) : 0.0003 * Math.sin(i)));
const phrase = (t) => t % 5 < 4; // 4秒歌って1秒休む
const x = make(60, phrase), c = clipOf(x, R, 44);
assert(c.to / R > 44 && c.to / R < 45 && (c.to - c.from) / R >= SPAN - 0.1 && (c.to - c.from) / R <= SPAN + 1.6, "よかった所が、終わり近くに入る");
{ const d = clipOf(make(60, (t) => t % 5 < 4), R, 40.2), at = d.from / R; assert(at % 5 >= 3.9 || at % 5 < 0.05 || d.from / R <= 40.8 - SPAN - 1.4, "歌の途中から始めない " + at); }
assert.equal(clipOf(make(20, () => false), R, 10), null, "声が入っていなければ流さない");
{ const d = clipOf(make(6, phrase), R, 3.9); assert(d.from >= 0 && d.to <= 6 * R, "短い録音でもはみ出さない"); } { const d = clipOf(x, R, undefined); assert(d.to <= x.length); }
{ // 流す大きさ: のばす声も、強弱のある声も、歌っている間の平均がそろう。どちらも上限を超えない
  const out = (y) => { const d = clipOf(y, R, 44), g = level(y, R, d); let s = 0, n = 0; for (let i = d.from; i < d.to; i++) if (Math.abs(y[i]) > 0.002) { s += (y[i] * g) ** 2; n++; } assert(d.top * g <= 0.2001, "大きすぎない"); return 20 * Math.log10(Math.sqrt(s / n)); };
  const flat = out(x), swell = out(x.map((v, i) => v * (0.45 + 0.35 * Math.sin((i / R) * 3)))), soft = out(x.map((v) => v * 0.2)); assert(Math.abs(flat - swell) < 2.5 && Math.abs(flat - soft) < 0.5 && flat < -21 && flat > -23.5, [flat, swell, soft].join(" "));
}
const w = wave(x, c.from, c.to, c.top, 40); assert(w.length === 40 && w.every((v) => v >= 0 && v <= 1) && Math.max(...w) > 0.6 && Math.min(...w) < 0.2);
const a = { blob: 1 }, b = { blob: 2 };
keepVoice(1, a); keepVoice(1, b); dropVoice(1, a); assert(hasVoice(1), "あとの戦いの声を、前の画面が消さない"); dropVoice(1, b); assert(!hasVoice(1)); keepVoice(1, null); assert(!hasVoice(1));
assert.equal(await openMine(1, {}), null); keepVoice(2, { blob: { arrayBuffer: async () => new ArrayBuffer(8) } }); assert.equal(await openMine(2, { decodeAudioData: async () => { throw Error(); } }), null, "読めない録音でも止まらない");
assert(!/fetch\(|indexedDB|idb|localStorage/.test(readFileSync(new URL("./myvoice.js", import.meta.url), "utf8")), "送らず、保存もしない");
console.log("myvoice: ok");
