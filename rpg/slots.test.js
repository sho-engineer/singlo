// node rpg/slots.test.js: 自分で残すセーブ。戻すと物語は前の所へ、本人の歌の記録はそのまま
import assert from "node:assert/strict";
globalThis.localStorage = {};
const { slots, keep, bring, handy, told, when, aim } = await import("./slots.js"), { EMPTY } = await import("./save.js"), { STEPS, lastOf } = await import("./story.js");
const at = (id) => STEPS.findIndex((s) => s.id === id);
assert.deepEqual(slots(), [null, null, null]); assert.equal(handy(), 0);
const early = { ...EMPTY, name: "ミナト", at: at("bridge"), best: at("bridge"), xp: 60, coin: 5, won: { b1: true }, items: ["mic0", "wear0"], log: [{ a: 1 }], flags: ["open"] };
assert(keep(0, early, 1000)); assert.equal(handy(), 1); assert(!("log" in slots()[0].s) && !("flags" in slots()[0].s), "本人の記録は、セーブに二重に入れない");
const late = { ...early, at: at("boss"), best: at("boss"), xp: 300, won: { b1: true, b2: true }, log: [{ a: 1 }, { a: 2 }], asked: 7, voice: { lo: 50 } };
assert(keep(1, late, 3000) && keep(2, late, 2000)); assert.equal(handy(), 1, "空きがなければ、いちばん新しいもの");
const back = bring(0, late); assert.equal(back.at, at("bridge")); assert.equal(back.best, at("bridge")); assert.equal(back.xp, 60); assert.deepEqual(back.won, { b1: true }); assert.deepEqual(back.log, late.log); assert.equal(back.asked, 7); assert.deepEqual(back.voice, { lo: 50 });
assert.equal(told(early).where, "第1話　" + aim(STEPS[at("bridge")])); assert.match(told(late).who, /^ミナト　Lv\.\d+$/); assert.match(told({ ...late, best: STEPS.length, at: STEPS.length - 1 }).where, /まで完了$/);
assert.equal(when(new Date(2027, 0, 2, 9, 5).getTime()), "1月2日 9:05");
// こわれた中身でも、画面は止まらない
for (const bad of ["x", "{}", "[1,2]", '[{"s":3,"t":1}]', "null"]) { localStorage.rpgSlots = bad; assert.deepEqual(slots(), [null, null, null], bad); } assert.equal(bring(0, late), null);
localStorage.rpgSlots = '[{"t":5,"s":{"at":99999,"best":-3,"hero":"x"}}]'; const odd = bring(0, late); assert(odd.at >= 0 && odd.at < STEPS.length && odd.best === 0 && odd.hero === "hero_m"); assert(told(slots()[0].s).where);
// 残せない端末
globalThis.localStorage = new Proxy({}, { get: () => undefined, set() { throw Error("full"); } }); assert.equal(keep(0, early), false);
// ボス戦の前に聞く: どの話にもボスがいて、町を通らずに始まる
for (const s of STEPS.filter((x) => x.boss)) assert(!s.place && s.type === "battle" && STEPS[STEPS.indexOf(s) - 1].type === "story"); assert(STEPS.filter((s) => s.boss).length >= 3 && lastOf(1) > 0);
console.log("slots: ok");
