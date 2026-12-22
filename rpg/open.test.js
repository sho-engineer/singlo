// node rpg/open.test.js: 外の音で戦うときの、フレーズの区切り・点数・報酬
import assert from "node:assert/strict";
import { STEP, freeScore } from "../freescore.js";
import { calibrate, phraseScore, Phraser, WAVES, waveAt, openReward } from "./open.js";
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
const good = phraseScore(line(), 0), off = phraseScore(line(0.3), 0), hum = phraseScore(tone(60, 4), 0);
assert(good.score > off.score + 0.15, "半音から外れると下がる");
assert(hum.score < 0.45 && hum.move === 0.4, "同じ高さで声を出すだけでは弱い: " + hum.score);
assert(phraseScore(line().map((f) => ({ ...f, pitch: f.pitch - 12 })), 0).score === good.score, "声の高さで有利・不利がない");
assert(phraseScore(line().map((f) => ({ ...f, rms: f.rms * 3 })), 0).score - good.score < 1e-9, "大声でも強くならない");
assert.equal(phraseScore(tone(60, 0.5), 0).score, null);
assert.equal(feed(new Phraser(), [...tone(60, 0.5), ...rest(3)]).length, 0, "短い声は、攻撃にも失敗にも数えない");
assert(good.long && !phraseScore([60, 62, 64, 65].flatMap((p) => tone(p, 0.4)), 0).long);
// 3分の歌（約22フレーズ）で、ふつうの出来なら何体か倒せる
let hp = waveAt(0, "normal").hp, wave = 0;
for (let i = 0; i < 22; i++) { hp -= strike({ acc: 0.6, grade: "yellow", hero: { level: 2, rec: 1 + wave } }).damage; if (hp <= 0) hp = waveAt(++wave, "normal").hp; }
assert(wave >= 3 && wave <= 8, "倒した数 " + wave);
assert.deepEqual(openReward([], 0), { xp: 0, coin: 0 }, "歌わなければ報酬はない");
assert(openReward(Array(500).fill(1), 40).xp === 150, "流し続けても上限がある");
assert(WAVES.every((w) => !/大声|高音/.test(w.weak)));
console.log("rpg open: ok", good.score.toFixed(2), off.score.toFixed(2), hum.score.toFixed(2), wave);
