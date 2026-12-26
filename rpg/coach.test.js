// node rpg/coach.test.js: 遊び方を、戦いの中で一度だけ教える
import assert from "node:assert/strict";
globalThis.localStorage = {};
const { Coach, LESSON, usedFin } = await import("./coach.js"), { Bout } = await import("./foe.js"), { statsOf } = await import("./hero.js");
{ const s = {}, c = new Coach(s); assert(["hit", "guard", "fin"].every((k) => c.needs(k)), "はじめての人には、みな教える"); c.done("hit"); assert(!new Coach(s).needs("hit") && new Coach(s).needs("guard"), "できたことだけ、覚えておく"); }
{ const s = {}, c = new Coach(s); for (let i = 0; i < 3; i++) c.tried("guard"); assert(c.needs("guard")); c.tried("guard"); assert(!c.needs("guard"), "できなくても、しつこくしない"); }
{ const c = new Coach({ rpgFin: "1" }); assert(!["hit", "guard", "fin"].some((k) => c.needs(k)), "前から遊んでいる人には、教えない"); }
{ const s = { rpgTaught: '["hit"]', rpgFin: "1" }, c = new Coach(s); assert(c.needs("guard") && !c.needs("fin"), "必殺技だけ先にできた人には、残りを教える"); }
{ const bad = new Proxy({}, { get() { throw Error("no"); }, set() { throw Error("no"); } }), c = new Coach(bad); assert(c.needs("hit")); c.done("hit"); assert(!c.needs("hit"), "しまえない端末でも、この戦いの間は覚えている"); assert(new Coach({ rpgTaught: "{こわれた" }).needs("guard")); }
usedFin(); assert.equal(localStorage.rpgFin, "1");
for (const x of Object.values(LESSON).flat()) assert(x.length <= 20, "一言で言う: " + x);
// 防ぎ方を覚えるまでは、予告が長い。要る声の長さは変わらない
{ const warn = (slow) => { const b = new Bout({ st: statsOf(0, { mic: "mic0", wear: "wear0" }), gentle: true, rnd: () => 0.5 }); b.slow = slow; for (let i = 0; i < 2000 && !b.warn; i++) b.tick(0.05, { on: true }); return b.warn; }, a = warn(false), b = warn(true); assert(b.sec > a.sec * 1.3 && b.left > a.left * 1.3); assert.equal(b.need, a.need); }
console.log("coach: ok");
