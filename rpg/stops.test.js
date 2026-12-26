// node rpg/stops.test.js: 集計の数から「どこで止まったか」を出す
import assert from "node:assert/strict"; import { stops, clears, worst } from "./stops.js"; import { STEPS, firstOf } from "./story.js"; import { GAME } from "../stats.js";
// 進んだ場面の数だけ持つ人たちを作り、数にして、もとの人数と合うかを見る
const n = {}, add = (k) => { assert(GAME.includes(k), "受け取れない名前: " + k); n[k] = (n[k] || 0) + 1; }, go = (to, last = []) => { add("start"); for (let i = 0; i < to; i++) { const s = STEPS[i]; if (s.place) add("in:" + s.id); if (s.type === "battle") add("try:" + s.id); add("did:" + s.id); if (i === firstOf(2) - 1 && to > firstOf(2)) add("poll"); } last.forEach((k) => add(k === "poll" ? k : k + ":" + STEPS[to].id)); };
const at = (id) => STEPS.findIndex((s) => s.id === id), b2 = at("b2"), dojo = at("first"), walk = STEPS.findIndex((s) => s.place);
for (let i = 0; i < 6; i++) go(b2); for (let i = 0; i < 4; i++) go(b2, ["try"]); for (let i = 0; i < 3; i++) go(dojo); go(walk); go(walk, ["in"]); for (let i = 0; i < 5; i++) go(firstOf(2), i < 2 ? [] : ["poll"]); go(STEPS.length);
const rows = stops((k) => n[k] || 0), by = (id) => rows.find((r) => r.id === id);
assert.equal(rows.reduce((a, r) => a + r.stop, 0), 20, "終わりまで行った1人をのぞく、20人ぶん");
assert.deepEqual([by("b2").stop, by("b2").at], [10, [["曲えらび", 6], ["戦いの途中", 4]]]); assert.equal(by("first").stop, 3); assert.equal(rows[0].came, 21); assert.equal(rows[firstOf(2)].stop, 5, "次の話を始めていない人"); assert.deepEqual(rows[firstOf(2)].at, [["アンケートの前", 2], ["場面の途中", 3]]);
assert.deepEqual(rows[walk].at.map((x) => x[1]).reduce((a, b) => a + b, 0), 2); assert.deepEqual(clears((k) => n[k] || 0), [6, 1, 1]); assert.deepEqual(worst(rows).map((r) => r.id), ["b2", STEPS[firstOf(2)].id, "first"]);
assert.equal(worst(stops((k) => ({ start: 3 })[k] || 0)).length, 0, "人数が少ないうちは、決めつけない"); assert(stops((k) => ({ "did:b2": 4 })[k] || 0).every((r) => r.stop >= 0), "期間をまたいでも、マイナスにならない");
console.log("stops: ok");
