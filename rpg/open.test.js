// node rpg/open.test.js: 外の音で戦うときの、フレーズの区切り・聴き心地・報酬
import assert from "node:assert/strict";
import { STEP, freeScore } from "../freescore.js";
import { calibrate, Phraser, WAVES, waveAt, openReward } from "./open.js";
import { feel, summary } from "./feel.js";
import { strike } from "./core.js";
const tone = (p, sec, rms = 0.1) => Array.from({ length: Math.round(sec / STEP) }, (_, i) => ({ pitch: p, rms: rms * (1 + 0.3 * Math.sin(i / 4)) }));
const rest = (sec, rms = 0.002) => Array.from({ length: Math.round(sec / STEP) }, () => ({ pitch: NaN, rms }));
const line = (d = 0) => [60, 62, 64, 67, 65].flatMap((p, k) => tone(p + d * (k % 2 ? 1 : -1), k === 4 ? 1.2 : 0.42));
const feed = (ph, frames) => frames.map((f) => ph.add(f)).filter(Boolean);

const quiet = calibrate(rest(5)), room = calibrate(rest(5, 0.02)), loud = calibrate(tone(60, 5, 0.12));
assert(quiet.clear && quiet.gate === 0.012 && room.clear && room.gate > quiet.gate);
assert(!loud.clear, "伴奏が大きすぎれば測定不能");
// 伴奏の回り込みは、基準より小さいので声に数えない
const leak = new Phraser(room.gate);
assert.equal(feed(leak, tone(64, 20, 0.02)).length, 0, "回り込んだ伴奏だけでは攻撃にならない");
assert.equal(freeScore(leak.all), null);
assert.equal(feed(new Phraser(), rest(60)).length, 0, "前奏・間奏・無音では何も起きない");

const ph = new Phraser(), got = feed(ph, [...rest(3), ...line(), ...rest(1), ...line(), ...rest(4), ...line(), ...rest(1)]);
assert.equal(got.length, 3, "息つぎごとに1フレーズ");
assert(got.every((r) => r.score > 0.7), got.map((r) => r.score).join());
const S0 = { off: 0, scale: [0, 2, 4, 5, 7, 9, 11] }, sc = (f, c = S0) => feel(f, c).score;
const good = sc(line()), off = sc(line(0.4)), hum = sc(tone(60, 4));
assert(good > off + 0.15, "音が落ち着かないと下がる " + good + " " + off);
assert(sc(line(0.1)) > good - 0.02, "少しの揺れは減点しない");
assert(hum < 0.45, "同じ高さで声を出すだけでは弱い: " + hum);
assert.equal(sc(line().map((f) => ({ ...f, pitch: f.pitch - 12 }))), good, "声の高さで有利・不利がない");
assert(Math.abs(sc(line().map((f) => ({ ...f, rms: f.rms * 3 }))) - good) < 1e-9, "大声でも強くならない");
assert.equal(feel(tone(60, 0.5), S0), null);
assert.equal(feed(new Phraser(), [...tone(60, 0.5), ...rest(3)]).length, 0, "短い声は、攻撃にも失敗にも数えない");
assert(feel(line(), S0).long && !feel([60, 62, 64, 65].flatMap((p) => tone(p, 0.4)), S0).long);
// ビブラートは「震え」ではなく表情として数え、不規則な震えは下げる
const bend = (f) => line().map((x, i, a) => (i > a.length - 20 ? { ...x, pitch: x.pitch + f(i) } : x)), vib = feel(bend((i) => 0.45 * Math.sin(2 * Math.PI * 5.5 * i * STEP)), S0), shake = feel(bend((i) => [0.5, -0.4, 0.1, -0.5, 0.45, 0.5, -0.2][i % 7]), S0);
assert(vib.techs.includes("vibrato") && vib.score >= good - 0.02, "ビブラートで下がらない " + vib.score);
assert(vib.score > shake.score + 0.08, "震え " + shake.score);
// でたらめな高さを渡り歩くより、ひとつの音階に落ち着いた歌のほうが心地よいと出る（種つきの擬似乱数で試験音を作る）
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const song = (pick) => { const q = new Phraser(), r = feed(q, Array.from({ length: 14 }, () => [...[0, 1, 2, 3, 4].flatMap(() => tone(pick(), 0.42)), ...rest(0.8)]).flat()); return summary(r); };
const tune = song(() => 60 + S0.scale[Math.floor(rnd() * 7)]), noise = song(() => 58 + rnd() * 14);
assert(tune.axes.settle > noise.axes.settle + 0.3, tune.axes.settle + " " + noise.axes.settle);
assert(tune.level > noise.level);
assert.equal(summary(got.slice(0, 1)), null, "10秒未満の歌声は、1曲の聴き心地を出さない");
assert(calibrate(rest(5)).alone && !room.alone, "伴奏が混ざる環境では、録音をAIに送らない");
// 3分の歌（約22フレーズ）で、ふつうの出来なら何体か倒せる
let hp = waveAt(0, "normal").hp, wave = 0;
for (let i = 0; i < 22; i++) { hp -= strike({ acc: 0.6, grade: "yellow", hero: { level: 2, rec: 1 + wave } }).damage; if (hp <= 0) hp = waveAt(++wave, "normal").hp; }
assert(wave >= 3 && wave <= 8, "倒した数 " + wave);
assert.deepEqual(openReward([], 0), { xp: 0, coin: 0 }, "歌わなければ報酬はない");
assert(openReward(Array(500).fill(1), 40).xp === 150, "流し続けても上限がある");
assert(WAVES.every((w) => !/大声|高音/.test(w.weak)));
console.log("rpg open: ok", good.toFixed(2), off.toFixed(2), hum.toFixed(2), "tune", tune.axes.settle.toFixed(2), "random", noise.axes.settle.toFixed(2), wave);
