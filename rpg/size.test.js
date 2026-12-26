// node rpg/size.test.js : 歌う長さ（サビだけ・1番まるごと・1曲まるごと）
globalThis.localStorage = {};
import assert from "node:assert/strict";
const { sizeOf, keepSize } = await import("./size.js"), { Span } = await import("./duel.js"), { Bout, forceOf, paceOf } = await import("./foe.js"), { STEPS } = await import("./story.js"), { statsOf } = await import("./hero.js");
const b1 = STEPS.find((s) => s.id === "b1"), b2 = STEPS.find((s) => s.id === "b2"), boss = STEPS.find((s) => s.boss);
// はじめての戦いは、サビだけ。えらんだ長さは覚え、話のさいごは、1番まるごとより短くしない（自分で押せば、サビだけにもできる）
assert.deepEqual([sizeOf(b1, {}), sizeOf(b2, { b1: true }), sizeOf(boss, { b1: true }), sizeOf(null)], ["sabi", "sabi", "one", "all"]);
keepSize(b2, "all"); assert.deepEqual([sizeOf(b1, {}), sizeOf(b2, { b1: true }), sizeOf(boss, { b1: true })], ["sabi", "all", "all"]);
keepSize(b2, "one"); assert.deepEqual([sizeOf(b2, { b1: true }), sizeOf(boss, { b1: true })], ["one", "one"]); keepSize(null, "sabi"); assert.equal(sizeOf(null), "sabi"); assert.equal(sizeOf(b2, { b1: true }), "one", "好きな曲の戦いとは、別に覚える");
localStorage.rpgConf = ""; keepSize(b2, "なにか"); assert.equal(sizeOf(b2, { b1: true }), "sabi", "知らない値は、サビだけ");
// 動画の1曲: サビの終わりや間奏では止まらず、動画の終わりで歌いきる
const run = (g, sec, on, o = {}) => { for (let i = 0; i < sec * 10; i++) if (g.tick(0.1, { on: typeof on === "function" ? on(g.since) : on, ...o })) return true; return false; };
{ const g = new Span({ long: true, all: true, total: 240, video: true, hook: 50, end: 75 }); g.before = false; assert.equal(g.goal, 240 * 0.88); assert(!run(g, 120, true, { at: 80 }), "サビの終わりでは、終わらない"); assert(g.enough); assert(!run(g, 40, false), "間奏でも終わらない"); assert(!run(g, 60, true)); assert(g.tick(0.1, { on: false, ended: true })); }
// 伴奏がほかの音のとき: 200秒より前は、長い間奏でも終わらない。歌い終えて静かになったら、歌いきり
{ const g = new Span({ long: true, all: true }); assert.equal(g.goal, 210); assert(!run(g, 90, true)); assert(!run(g, 30, false)); assert(!run(g, 90, true)); assert(run(g, 20, false)); }
{ const g = new Span({ long: true, all: true, total: 40 }); assert.equal(g.goal, 90); } { const g = new Span({ long: true, all: true, total: 900 }); assert.equal(g.goal, 330); }
// 長く歌うほど負けやすい、にはしない。うまく歌えた人は、どの戦いでも、1曲を歌いきれる。ふつうの人も、1番まるごとより悪くならない
const seeded = (s) => () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648), st = statsOf(0, { mic: "mic0", wear: "wear0" }), DT = 0.06;
function match(s, skill, seed, sec, all) {
  const rnd = seeded(seed), b = new Bout({ st, attack: s.foe, moves: s.moves, big: s.big, rank: s.rank, boss: s.boss, gentle: s.gentle, loose: true, pace: paceOf({ long: true, all }), force: forceOf({ all, sung: sec }), rnd }); let on = false, left = 0.5; b.begin();
  for (let t = 0; t < sec && !b.lost; t += DT) { if ((left -= DT) <= 0) { on = !on; left = on ? 1.6 + rnd() * 3 : 0.45 + rnd() * 0.9; if (!on && t % 60 > 44 && t % 60 < 50) left = 12; } b.tick(DT, { on: on && rnd() < Math.min(1, 0.45 + skill * 0.6), can: b.quiet < 3.5 }); if (t % 4 < DT) { b.phrase({ score: skill, damage: 20 }); if (b.ready) b.finish(skill, 300); } b.news(); }
  return b.lost ? 1 : 0;
}
const N = 60, rate = (s, k, sec, all) => Array.from({ length: N }, (_, i) => match(s, k, i * 97 + 5, sec, all)).reduce((a, x) => a + x, 0) / N;
for (const s of STEPS.filter((x) => x.type === "battle")) for (const sec of [150, 235, 300]) { const good = rate(s, 0.8, sec, true), mid = rate(s, 0.5, sec, true), one = rate(s, 0.5, 62, false); assert(good <= 0.08, `${s.id} ${sec}秒 うまい人が負ける ${good}`); assert(mid <= one + 0.12, `${s.id} ${sec}秒 ふつうの人 ${mid} / 1番 ${one}`); }
console.log("size: ok");
