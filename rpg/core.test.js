// node rpg/core.test.js: 戦いと道場の判定が、測った音だけから決まること
import assert from "node:assert/strict";
import { SONGS, COUNT, kanaOf, lyric } from "./songs.js";
import { STEPS, CLUES, WHO } from "./story.js";
import { pagesOf } from "../phrase.js";
import { triad } from "./band.js";
import { strike, noteHit, battleAdvice, LESSONS, judge, modelAt, modelSec, listenSec, beltOf, BELTS, canExam, examOf, examName, voiceLock, sameWord } from "./core.js";

for (const s of Object.values(SONGS)) {
  assert.equal(pagesOf(s).length, s.lines.length, "1行が1フレーズ");
  assert.equal(s.notes[0].t, COUNT);
  s.notes.forEach((n, k) => { const next = s.notes[k + 1]; if (next) assert(n.t + n.len <= next.t + 1e-9, s.title + " 音符が重なる: " + n.x); });
  for (const p of pagesOf(s)) assert(p.b - p.a <= 7.5, "息つぎの間がある: " + s.lines[p.k] + (p.b - p.a));
  assert(s.bars.every((b) => triad(b.chord).every(Number.isFinite)));
}
for (const b of STEPS.filter((x) => x.type === "battle")) {
  const n = SONGS[b.song].notes.length && pagesOf(SONGS[b.song]).filter((p) => p.notes[0].part === "chorus").length;
  const dmg = (acc, grade, charge) => n * strike({ acc, grade, charge, hero: { level: b.rec, rec: b.rec } }).damage;
  assert(dmg(0.65, "yellow", b.boss ? 0.65 : 0) >= b.hp, b.id + ": 黄色がそろえば勝てる");
  assert(dmg(0.3, "blue", 0) < b.hp, b.id + ": 外してばかりでは勝てない");
}
assert.deepEqual(strike({ acc: null, grade: null, techs: ["fall"], charge: 1 }), { damage: 0, special: null, measured: false }, "無音は攻撃にならない");
assert(strike({ acc: 0.7, grade: "yellow", techs: ["fall"] }).damage > strike({ acc: 0.7, grade: "yellow" }).damage);
assert(strike({ acc: 0.7, grade: "yellow", techs: ["fall"], stars: { fall: 3 } }).damage > strike({ acc: 0.7, grade: "yellow", techs: ["fall"] }).damage);
assert(strike({ acc: 0.7, grade: "yellow", hero: { level: 6 } }).damage > strike({ acc: 0.7, grade: "yellow", hero: { level: 1 } }).damage, "育成で強くなる");
assert.equal(strike({ acc: 0, grade: "blue", hero: { level: 50 } }).damage, 0, "レベルが高くても、合っていない声は届かない");
assert(noteHit([{ hit: true }, { hit: false }]) && !noteHit([]) && !noteHit(undefined));
assert.match(battleAdvice([{ acc: null }], []), /測れません/);
assert.match(battleAdvice([{ acc: 0.5, text: "あ" }], [-60, -50]), /低め/);

const dt = 0.045, base = 57;
const sing = (l, level, f) => { const out = []; for (let t = 0; t < listenSec(l, level); t += dt) out.push({ t, p: f(t) }); return out; };
for (const l of LESSONS) {
  // お手本どおりに歌えば合格し、無音・平らな声では合格しない
  const long = l.need || l.hold, period = l.id === "vibrato" ? 3 : 4;
  const good = (t) => base + (l.hold ? 0 : modelAt(l, long ? t % period : t));
  for (const level of [0, 1, 2]) {
    const r = judge(l, level, sing(l, level, good), base);
    assert(r.passed, `${l.name} ${level + 1}段: ${r.value}${r.unit}`);
    assert.equal(judge(l, level, sing(l, level, () => NaN), base).measured, false, "無音は測定不能");
  }
  const octave = judge(l, 0, sing(l, 0, (t) => good(t) + 12), base);
  assert(octave.passed, l.name + ": オクターブ上の声でも合格");
  if (!l.hold && l.id !== "one") assert(!judge(l, 0, sing(l, 0, () => base), base).passed, l.name + ": 平らな声は不合格");
  assert(!judge(l, 0, sing(l, 0, () => base + 3.3), base).passed, l.name + ": 違う高さの平らな声は不合格");
  assert(modelSec(l) <= 6);
}
// 謎と伏線
const q = Object.fromEntries(STEPS.filter((x) => x.type === "puzzle").map((x) => [x.id, x]));
for (const s of Object.values(SONGS)) s.lines.forEach((l, i) => { assert.equal(kanaOf(s.show[i]), l, "漢字の歌詞と、歌うかなが同じ"); assert(lyric(s, i).every((q) => Number.isFinite(q.t))); });
const heads = SONGS.yoakeFull.lines.map((l) => l[0]).join("");
assert.equal(heads, "となりでうたうよ", "歌詞の頭の文字");
assert.deepEqual(q.q3.paper, SONGS.yoakeFull.lines, "紙の歌詞と、歌う歌詞が同じ");
assert(sameWord("トナリデ うたうよ。", q.q3.answer) && !sameWord("となり", q.q3.answer) && !sameWord("", q.q3.answer));
const tone = (p) => Array(12).fill(p);
assert(voiceLock([tone(50), tone(58), tone(54)], q.q2.answer).open, "低・高・中で開く");
assert(voiceLock([tone(62), tone(70), tone(66)], q.q2.answer).open, "声の高さは自由");
assert(!voiceLock([tone(50), tone(54), tone(58)], q.q2.answer).open);
assert(!voiceLock([tone(54), tone(54.5), tone(54.2)], q.q2.answer).open);
assert.equal(voiceLock([tone(50), [NaN], tone(54)], q.q2.answer).measured, false);
const found = STEPS.flatMap((x) => [x.clue, ...(x.lines || []).map((l) => l[2]?.clue)]).filter(Boolean);
assert.deepEqual([...found].sort(), Object.keys(CLUES).sort(), "手がかりは一度ずつ、すべて出てくる");
assert(STEPS.flatMap((x) => x.lines || []).every((l) => l[0] === "" || l[0] in WHO));
assert.equal(BELTS[beltOf({}).i][0], "白帯");
assert.equal(BELTS[beltOf(Object.fromEntries(LESSONS.map((l) => [l.id, 3]))).i][0], "黒帯");
// 審査
{
  const full = Object.fromEntries(LESSONS.map((l) => [l.id, 3])), names = (t) => t.map((x) => x.l.id + x.level);
  assert(!canExam({ belt: 0, stars: { one: 2 } }) && canExam({ belt: 0, stars: { one: 3 } }) && !canExam({ belt: 1, stars: { one: 3 } }) && !canExam({ belt: 4, stars: full }));
  assert.deepEqual(names(examOf({ belt: 0, stars: { one: 3 } }, 0)), ["one0", "one1"], "1つだけ修めた人");
  assert.deepEqual(names(examOf({ belt: 0, stars: { kobushi: 1, fall: 2 } }, 1)), ["fall0", "kobushi0"]);
  for (let turn = 0; turn < 12; turn++) for (let belt = 0; belt < 4; belt++) {
    const stars = belt === 3 ? full : { one: 2, step: 3, shakuri: 1, fall: 2 }, t = examOf({ belt, stars }, turn);
    assert.equal(t.length, belt === 3 ? 3 : 2); assert.equal(new Set(t.map((x) => x.l.id)).size, t.length, "同じ稽古は重ならない");
    assert(t.every((x) => x.level >= 0 && x.level < stars[x.l.id]), "合格したことのない段は出さない"); assert.equal(new Set(t.map((x) => x.l.course)).size, 2, "音程と技の両方");
    if (belt === 3) assert(t[0].l.notes && t[1].l.id === "long" && t[2].l.need && t.every((x) => x.level === 2));
  }
  assert.equal(examName(3), "昇級審査"); assert.equal(examName(4), "昇段審査");
}
console.log("rpg core: ok");
