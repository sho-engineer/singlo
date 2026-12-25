// node rpg/foe.test.js: 敵の動き・負け・必殺技と、サビの場所・歌の色の自動判定
import assert from "node:assert/strict";
globalThis.localStorage = {};
const { Bout, KNEEL, STAND, DANGER, paceOf, forceOf, easeOf, TRICKS, FINISH } = await import("./foe.js"), { STEPS } = await import("./story.js"), { statsOf } = await import("./hero.js"), { spotOf, guessAt, fair, Rise } = await import("./spot.js"), { cardOf } = await import("./cards.js"), { tintOf } = await import("./hue.js"), { moodOf, SCENERY } = await import("./mood.js"), { Span } = await import("./duel.js");
const st = statsOf(0, { mic: "mic0", wear: "wear0" }), DT = 0.05, kinds = (b) => b.news().map((e) => e.kind);
const seeded = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const make = (o = {}) => new Bout({ st, attack: 16, moves: ["技"], rank: 2, rnd: () => 0.5, ...o }), run = (b, sec, on, more = {}) => { const all = []; for (let t = 0; t < sec; t += DT) { b.tick(DT, { on: typeof on === "function" ? on(t) : on, ...more }); all.push(...b.news()); } return all; };
const until = (b, kind, on = true) => { for (let i = 0; i < 2000; i++) { b.tick(DT, { on }); const e = b.news().find((x) => x.kind === kind); if (e) return e; } assert.fail(kind + " が来ない"); };

// ── 攻めてくる。声を切らさなければ防げて、途切れると当たる ──
{ const b = make(); until(b, "warn"); const e = run(b, 3.2, true).find((x) => ["guard", "parry", "hit", "crit"].includes(x.kind)); assert.equal(e.kind, "guard"); assert(b.me < b.max && b.me > b.max * 0.7, "防いでも、少しは痛い " + b.me); }
{ const b = make(); until(b, "warn"); const e = run(b, 3.2, false).find((x) => ["guard", "hit", "crit"].includes(x.kind)); assert.equal(e.kind, "hit"); assert(e.n > b.max * 0.25, "まともに受けると痛い " + e.n); }
{ const b = make(); until(b, "warn"); const e = run(b, 3.2, (t) => t < 0.4 || t > 1.1).find((x) => ["guard", "parry", "hit"].includes(x.kind)); assert.notEqual(e.kind, "hit", "息つぎくらいでは、崩れない"); }
{ const b = make(); assert.deepEqual(run(b, 30, false), [], "歌っていない間は、はじめから攻めてはこない"); }
{ const b = make(); until(b, "warn"); assert.deepEqual(run(b, 0.2, true, { can: false }).map((e) => e.kind), []); assert.equal(make().warn, null); const c = make(); assert.deepEqual(run(c, 20, true, { can: false }), [], "大事な場面の間は、攻めてこない"); }
{ const b = make({ loose: true }); until(b, "warn"); const e = run(b, 4, false); assert(e.some((x) => x.kind === "watch") && !e.some((x) => x.n), "音符のわからない歌の間奏では、当ててこない"); }
{ const b = make({ rnd: () => 0 }); b.begin(); assert.deepEqual(kinds(b), ["first"], "先制してくる"); assert(b.me < b.max); }
{ const b = make({ rnd: () => 0.99 }); b.begin(); assert.deepEqual(kinds(b), ["lead"], "先手をとれることもある"); assert(b.power > 0); }
{ const b = make({ rnd: () => 0, gentle: true }); b.begin(); assert.deepEqual(kinds(b), [], "はじめての戦いでは、先制してこない"); }
// ── かわす・切り返す。歌の点数は変えない ──
{ const b = make({ rnd: () => 0 }), r = b.phrase({ score: 0.7, damage: 50 }); assert(r.dodge && !r.damage && b.power >= 14, "かわされても、歌の力はたまる"); b.news(); assert(!b.phrase({ score: 0.7, damage: 50 }).dodge, "つづけては、かわさない"); }
{ const b = make({ rnd: () => 0 }); for (const o of [{ sure: true }, { calm: true }, { score: 0.95 }]) assert(!b.phrase({ score: 0.7, damage: 50, ...o }).dodge, JSON.stringify(o)); }
{ let i = 0; const b = make({ rnd: () => [0.9, 0.9, 0.5, 0][i++] ?? 0.5 }); const r = b.phrase({ score: 0.2, damage: 20 }); assert(r.damage > 0); const e = b.news(); assert(e.some((x) => x.kind === "counter" && x.n > 0), "弱い歌には、切り返す"); }
assert.deepEqual(make().phrase({ score: null, damage: 0 }), { damage: 0, dodge: false, crit: false });
// ── 倒れそう → 声で立つ → もう一度倒れたら負け ──
{ const b = make(); b.hurt(9999); assert.deepEqual(kinds(b), ["kneel"]); assert(!b.lost); assert(run(b, STAND + 0.2, true).some((e) => e.kind === "stand")); assert(b.me >= b.max * 0.29 && !b.kneel); b.hurt(9999); assert(b.lost && kinds(b).includes("lose"), "二度目は、立てない"); }
{ const b = make(); b.hurt(9999); b.news(); assert(run(b, KNEEL + 0.2, false).some((e) => e.kind === "lose"), "声が出なければ、負ける"); }
{ const b = make({ endless: true }); b.hurt(9999); run(b, KNEEL + 1, false); b.hurt(9999); run(b, KNEEL + 1, false); assert(!b.lost, "好きな曲の戦いは、負けて止まらない"); }
assert(make({ help: 1 }).max > make().max && make({ help: 9 }).max === make({ help: 3 }).max, "負けたあとは、少し打たれ強い。上限がある");
{ const b = make(); b.me = b.max * DANGER; assert(b.peril); }
// ── 仲間: よく歌えたフレーズが三つで、要るときに一度だけ助ける。歌の点数にも、敵の残りにも触れない ──
{
  const { AIDS } = await import("./foe.js"), { PALS, palsOf, palOf, joined } = await import("./pals.js"), { lastOf } = await import("./story.js"), sing3 = (b, score = 0.7) => { let sum = 0; for (let i = 0; i < AIDS; i++) sum += b.phrase({ score, damage: 20, sure: true }).damage; return sum; };
  { const b = make({ pal: "lolo" }); sing3(b, 0.4); assert(!run(b, 0.2, true).some((e) => e.kind === "aid"), "歌えていないうちは、来ない"); sing3(b); b.power = 10; const e = run(b, 0.2, true).filter((x) => x.kind === "aid"); assert.equal(e.length, 1); assert.equal(e[0].by, "lolo"); assert.equal(b.power, 32); }
  { const b = make({ pal: "lolo" }); sing3(b); b.power = 90; assert(!run(b, 0.2, true).some((e) => e.kind === "aid"), "満ちかけなら、とっておく"); }
  { const b = make({ pal: "riku" }); sing3(b); b.news(); const all = run(b, 14, true), w = all.findIndex((e) => e.kind === "warn"), a = all.findIndex((e) => e.kind === "aid"); assert(w >= 0 && a > w && all[a].move, "予告のあとに、技を止める"); assert(!all.slice(w, a).some((e) => ["hit", "guard", "parry"].includes(e.kind))); }
  { const b = make({ pal: "ai" }); sing3(b); b.me = b.max * 0.9; assert(!run(b, 0.2, true).some((e) => e.kind === "aid")); b.me = b.max * 0.5; assert(run(b, 0.2, true).some((e) => e.kind === "aid" && e.by === "ai")); assert(Math.abs(b.me - b.max * 0.68) < 1); b.me = b.max * 0.3; assert(!run(b, 0.2, true).some((e) => e.kind === "aid"), "つづけては、来ない"); }
  assert.equal(sing3(make({ pal: "riku" })), sing3(make()), "仲間がいても、敵へのダメージは同じ"); { const b = make({ pal: "ai", gentle: true }); sing3(b); b.me = 1; assert(!run(b, 0.2, true).some((e) => e.kind === "aid"), "はじめての戦いでは、出てこない"); }
  const at = (best, pal = "lolo") => ({ best, pal });
  assert.deepEqual(palsOf(at(0)), ["lolo"]); assert.deepEqual(palsOf(at(lastOf(2) + 1)), ["lolo", "riku"]); assert.deepEqual(palsOf(at(lastOf(3) + 1)), Object.keys(PALS)); assert.deepEqual([1, 2, 3].map(joined), [null, "riku", "ai"]);
  assert.equal(palOf("free", at(99, "ai")), "ai"); assert.equal(palOf("x1", at(99, "riku")), "riku"); assert.equal(palOf("free", at(0, "ai")), "lolo", "まだ仲間でない人は、えらべない"); assert.equal(palOf("e2b2", at(99, "ai")), "riku", "物語の戦いでは、その場にいる人"); assert.equal(palOf("boss", at(99, "ai")), "lolo"); assert.equal(palOf(undefined, null), "lolo");
}
// ── 必殺技 ──
{ const b = make(); assert.equal(b.finish(1, 300), 0, "たまるまでは、出せない"); b.chorus(false); assert(!b.ready, "歌っていなければ、サビでも満ちない"); b.chorus(); assert(b.ready && kinds(b).includes("ready")); until(b, "warn"); const d = b.finish(1, 300); assert(d > 60 && d < 120, d); assert(kinds(b).includes("break") && !b.warn && !b.power, "出すと、敵の技を打ち消す"); assert(((x) => (x.chorus(), x.finish(0.2, 300)))(make()) < d, "うまく歌えたぶん、強い"); }
// ── 台本: どの敵にも技と大技の名がある ──
for (const s of STEPS.filter((x) => x.type === "battle")) { assert(s.moves?.length >= 2 && s.moves.every((m) => m.length <= 12) && s.big, s.id); }
assert(Object.values(TRICKS).every((x) => x.length >= 2)); assert.deepEqual(Object.keys(FINISH), ["fire", "wind", "water", "none"]);
// ── 加減: よく歌えれば勝てて、ほとんど歌えなければ負けることがある ──
function match(s, skill, seed) {
  const rnd = seeded(seed), b = new Bout({ st, attack: s.foe, moves: s.moves, big: s.big, rank: s.rank, boss: s.boss, gentle: s.gentle, loose: true, pace: paceOf({ long: s.boss }), force: forceOf({}), rnd }); let on = false, left = 0.5, low = 1; b.begin();
  for (let t = 0; t < (s.boss ? 62 : 40) && !b.lost; t += DT) { if ((left -= DT) <= 0) { on = !on; left = on ? 1.6 + rnd() * 3 : 0.45 + rnd() * 0.9; } b.tick(DT, { on: on && rnd() < Math.min(1, 0.45 + skill * 0.6) }); if (t % 4 < DT) { b.phrase({ score: skill, damage: 20 }); if (b.ready) b.finish(skill, 300); } low = Math.min(low, b.me / b.max); b.news(); }
  return { lost: b.lost, low };
}
for (const s of STEPS.filter((x) => x.type === "battle")) { const good = Array.from({ length: 150 }, (_, i) => match(s, 0.8, i * 97 + 5)), bad = Array.from({ length: 150 }, (_, i) => match(s, 0.1, i * 97 + 5)), share = (l) => l.filter((x) => x.lost).length / l.length; assert(share(good) <= 0.3, s.id + " よく歌えば、たいてい勝てる " + share(good)); assert(share(bad) > share(good) + 0.2 || bad.some((x) => x.low < 0.3), s.id + " 歌えないと、あぶない"); assert(good.some((x) => x.low < 0.75), s.id + " うまくても、無傷ではない"); }

// ── サビの場所 ──
assert.deepEqual(spotOf({ hook: 62 }, { at: 90, n: 9 }, 240), { at: 62, sure: true, lead: 12, late: 0 }, "自分の印がいちばん"); assert(spotOf({}, { at: 90, n: 3 }, 240).sure && !spotOf({}, { at: 90, n: 2 }, 240).sure, "3人の印がそろえば、はっきりしている");
assert.equal(spotOf({ near: 70 }, null, 240).at, 70); assert.equal(spotOf({}, null, 240).at, guessAt(240)); assert(guessAt(240) > 40 && guessAt(240) < 75 && guessAt(90) > 40 && guessAt(null) === 60);
assert(fair(60, 240) && !fair(2, 240) && !fair(230, 240) && fair(60, 0));
{ const r = new Rise(0.06); let hit = null; for (let t = 0; t < 40; t += 0.06) { const p = t < 24 ? 57 + 2 * Math.sin(t * 2) : 63 + 2 * Math.sin(t * 2); if (r.add(t % 4 < 3.4 ? p : NaN) && hit == null) hit = t; } assert(hit > 24 && hit < 28, "声が高まった所を、サビとみなす " + hit); const flat = new Rise(0.06); for (let t = 0; t < 60; t += 0.06) assert(!flat.add(57 + 2 * Math.sin(t * 2))); }
{ const g = new Span({ hook: null, video: true }); g.before = true; for (let i = 0; i < 100; i++) assert(!g.tick(0.1, { on: true, at: i / 10 })); assert(!g.enough); g.sabi(); for (let i = 0; i < 150; i++) g.tick(0.1, { on: true, at: 10 + i / 10 }); assert(g.enough, "サビに入ってから数える"); }
// ── 歌の色: たずねずに決める ──
assert.equal(cardOf({ title: "Lemon", by: "米津玄師" }).hue, "water"); assert.equal(cardOf({ title: "雨の日の手紙" }).hue, "water"); assert.equal(cardOf({ title: "きいたことのない題" }), null); localStorage.rpgColors = "壊れた"; assert.equal(cardOf({ title: "きいたことのない題" }), null);
const ph = (span, long, n) => ({ span, long, notes: n, seconds: 4 });
assert.equal(tintOf([ph(5, true, 6), ph(5, true, 6)]), null, "まだ短いうちは、決めない");
assert(Object.keys(SCENERY).every((k) => typeof SCENERY[k] === "string")); assert.equal(moodOf({ title: "雪の歌" }), "snow");
// ── バーのある長い歌でも、攻撃が増えすぎない ──
{
  const { CLASSICS } = await import("./songbook.js"), { SONGS } = await import("./songs.js"), { pagesOf } = await import("../phrase.js"), { hushPages } = await import("./duel.js"), { need } = await import("./hero.js"), xpAt = (l) => { let x = 0; for (let i = 1; i < l; i++) x += need(i); return x; }, long = (s) => (s.notes.reduce((a, n) => a + n.len, 0) * 60) / s.bpm;
  const lost = (b, song, skill, n = 40) => { let k = 0; for (let i = 0; i < n; i++) { const rnd = seeded(i * 193 + 11), sung = long(song), pages = pagesOf(song), sec = 60 / song.bpm, body = pages.filter((p) => p.notes[0].part !== "verse").length, calm = hushPages(pages, b.rank), m = new Bout({ st: statsOf(xpAt(b.rec), { mic: "mic0", wear: "wear0" }), attack: b.foe, moves: b.moves, rank: b.rank, boss: b.boss, gentle: b.gentle, pace: paceOf({ bar: true, boss: b.boss, sung }), force: forceOf({ bar: true, boss: b.boss, gentle: b.gentle, sung }), ease: easeOf(body), rnd }); m.begin();
    for (const [j, p] of pages.entries()) { for (let t = p.a; t < p.b && !m.lost; t += DT / sec) { const x = p.notes.find((q) => t >= q.t && t < q.t + q.len), on = !!x && rnd() < 0.35 + skill * 0.7; m.tick(DT, { on, good: on && rnd() < skill, can: !!x && !calm.includes(p.k) }); if (m.ready) m.finish(skill, 300); } m.phrase({ score: skill, damage: p.notes[0].part === "verse" ? 0 : 40 }); if (calm.includes(p.k)) m.hush("keep"); m.left(1 - (j + 1) / pages.length); m.news(); } k += m.lost; } return k / n; };
  for (const b of STEPS.filter((x) => x.type === "battle")) for (const s of [...CLASSICS, SONGS[b.song]]) { const x = lost(b, s, 0.8); assert(x <= 0.2, `${b.id} ${s.title}: 8割歌えていれば、たいてい倒れない ${x}`); }
}
console.log("foe ok");
