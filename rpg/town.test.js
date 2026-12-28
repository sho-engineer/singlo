// 町の道・人・落とし物・寄り道が、つじつまの合う形になっているか
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { FIELDS, PLACES, PEOPLE, TAPES, VIEWS, fieldOf, links, place, whereIs, lineOf, moreOf, bossAt, textAt, loloAt, lampsAt } from "./townmap.js";
import { ERRANDS, XP, errandAt, stageOf, doing, finished } from "./errands.js";
import { inside, clamp, route, stride, gap, tall, toward, DEEP, beside, lens } from "./walk.js";
import { STEPS } from "./story.js";
import { BOXES, OUT, outOf, outAt, calm } from "./outside.js"; import { ITEMS } from "./hero.js"; import { hintsFor } from "./jpop.js"; import { roads } from "./townmap.js";
import { EMPTY, upgrade } from "./save.js";
const NS = [0, 1, 2, 3, 4, 10, 11, 12, 13, 20, 21, 22, 23], ids = Object.keys(FIELDS), flags = STEPS.map((s) => s.id);
const reach = (f, a, b) => { let p = a, way = route(f.floor, a, b); for (let i = 0; i < 4000 && way.length; i++) { [p, way] = stride(p, way, 12); assert(inside(f.floor, p) || gap(clamp(f.floor, p), p) < 3, `${f.id} 床の外を歩く ${p}`); } return gap(p, b); };
for (const id of ids) for (const dawn of [false, true]) {
  const f = fieldOf(id, dawn), all = [...f.exits, ...f.spots, ...PEOPLE.flatMap((p) => NS.map((n) => whereIs(p, n)).filter((w) => w?.[0] === id).map((w) => ({ pos: f.on(w[1], w[2]), id: p.id }))), ...[...TAPES, ...BOXES, ...OUT].filter((t) => t.at[0] === id).map((t) => ({ pos: f.on(t.at[1], t.at[2]), id: t.label || t.id, ...(t.note && { box: true }), raw: [t.at[1], t.at[2]] }))];
  assert(existsSync(new URL(`../public/rpg/${f.pic}.webp`, import.meta.url)), f.pic);
  for (const e of f.exits) { assert(FIELDS[e.to], `${id} の行き先 ${e.to}`); assert(links(e.to).includes(id), `${e.to} から ${id} へもどれる`); assert("lrud".includes(e.dir)); }
  for (const x of all) { assert(gap(clamp(f.floor, x.pos), x.pos) < 1, `${id} ${x.id || x.to} が床の上`); for (const y of all) assert(reach(f, x.pos, y.pos) < 1, `${id} の中で行ける`); assert(tall(f.size, x.pos[1]) > 120); }
  for (const b of all.filter((x) => x.box)) { assert(inside(FIELDS[id].floor, b.raw), `${id} の宝箱が床の外 ${b.raw}`); for (const x of all) assert(x === b || gap(b.pos, x.pos) > 84, `${id} の宝箱と ${x.id || x.to} が重なる ${gap(b.pos, x.pos).toFixed(0)}`); }
  // 宝箱が、手前に立つ人の体に隠れない
  for (const b of all.filter((x) => x.box)) for (const p of PEOPLE) for (let n = 0; n <= STEPS.length; n++) { const q = whereIs(p, n); if (q?.[0] !== id) continue; const a = f.on(q[1], q[2]), H = tall(f.size, b.pos[1]), G = tall(f.size, a[1]); assert(a[1] <= b.pos[1] || Math.abs(a[0] - b.pos[0]) > H * 0.09 + G * 0.17, `${id} の宝箱が ${p.id} に隠れる n=${n}`); }
  for (const s of f.spots) { assert(s.name, `${id} ${s.id} の名前`); assert(s.text || s.go || s.view || s.who || s.only, `${id} ${s.id} を調べられる`); if (s.text) for (const n of NS) assert(s.after || textAt(s, n) || Object.keys(s.text)[0] >= 10, `${id} ${s.id} n=${n}`); if (s.after) assert(flags.includes(s.after), s.after); }
  assert(NS.filter((n) => !f.room || n >= 20).every((n) => loloAt(id, n)), `${id} ロロのひとこと`);
}
// どこからどこへでも行ける。目的地への案内が、行き止まりにならない
for (const a of ids) for (const b of ids) { let at = a, k = 0; while (at !== b) { at = toward(links, at, b); assert(at && ++k < 12, `${a}→${b}`); } }
for (const s of STEPS.filter((s) => s.place)) { const p = place(s.place); assert(p && fieldOf(p.field).spots.some((x) => x.id === s.place), `${s.id} の目的地 ${s.place}`); }
for (const p of PLACES) { assert(fieldOf(p.field).spots.some((x) => x.id === p.id), `地図の ${p.id}`); if (p.after) assert(flags.includes(p.after)); }
assert.deepEqual(Object.keys(VIEWS).sort(), ["craft", "dojo", "karaoke", "library"]);
// 人: どの進みでも、いる場所とせりふがある
for (const p of PEOPLE) { for (const n of NS) { const w = whereIs(p, n); assert(w || p.after, `${p.id} n=${n}`); assert(lineOf(p, n).every(Boolean) && moreOf(p, n).length, p.id); } if (p.after) assert(flags.includes(p.after)); }
assert(PEOPLE.filter((p) => p.id === "old").every((p) => NS.every((n) => whereIs(p, n)[0] === "counter")), "常連は、いつもの席だけ");
assert(NS.every((n) => bossAt(n).length)); assert.deepEqual(NS.map(lampsAt), [0, 1, 2, 3, 4, 4, 5, 6, 7, 7, 8, 9, 10]);
// 寄り道: 上から順に、最後まで進められる
for (const e of ERRANDS) {
  const rest = Object.fromEntries(ERRANDS.filter((x) => x.id !== e.id).map((x) => [x.id, x.steps.length])), save = { flags, errands: rest }, n = Math.max(e.from, 13);
  for (let k = 0; k < e.steps.length; k++) {
    const s = e.steps[k], keys = s.at ? [s.at] : Object.keys(s.any).map((x) => "man:" + x);
    for (const key of keys) {
      const hit = errandAt(key, save, n); assert(hit && hit[0].id === e.id && hit[1].lines.length, `${e.id} ${k} ${key}`);
      if (key.startsWith("man:")) assert(PEOPLE.some((p) => p.id === key.slice(4)), key); else { const [, f, x] = key.split(":"); assert(s.only ? s.only[0] === f && x === "bell" : FIELDS[f].spots.some((y) => y.id === x), key); }
    }
    save.errands = { ...rest, [e.id]: k + 1 };
    assert.equal(doing(save, n).length, k + 1 < e.steps.length ? 1 : 0); if (k + 1 < e.steps.length) assert(s.hint, `${e.id} ${k} の案内`);
  }
  assert.equal(stageOf(e, save), e.steps.length); assert.equal(finished(save).length, ERRANDS.length); assert(e.end);
}
assert(!errandAt("man:mother", { flags: [], errands: {} }, 10), "お母さんの頼みは、家の場面のあと"); assert(XP > 0 && DEEP === 2);
// 宝箱と、町の外のノイズ
assert.equal(new Set(BOXES.map((b) => b.id)).size, BOXES.length); for (const b of BOXES) { assert(FIELDS[b.at[0]] && !FIELDS[b.at[0]].room && b.coin > 0 && b.note && b.by, b.id); if (b.item) assert(ITEMS[b.item] && !ITEMS[b.item].cost, b.item); }
for (const [id, f] of Object.entries(FIELDS)) if (f.wild) { assert(OUT.some((x) => x.at[0] === id)); for (const o of ids) for (const e of FIELDS[o].exits) if (e[0] === id && !FIELDS[o].wild) assert(flags.includes(e[5]), `${o}→${id} は、道がひらいてから`); }
for (const a of ids) if (!FIELDS[a].wild) for (const b of ids) if (!FIELDS[b].wild) { let at = a; while (at !== b) { at = toward(roads, at, b); assert(at && !FIELDS[at].wild, "案内は、町の外を通らない"); } }
for (const x of OUT) {
  assert(FIELDS[x.at[0]].wild && x.after.length === 2 && x.moves.every((m) => m.length <= 12) && x.big && !STEPS.some((s) => s.id === x.id), x.id); assert(hintsFor(x.tags).length >= 10, x.id + " お題に合う歌");
  assert.equal(outOf(x.id, { won: {} }).foeArt, x.foeArt, "ひとりずつ、ちがう姿"); assert(existsSync(`public/rpg/${x.foeArt}.webp`) && OUT.filter((o) => o.foeArt === x.foeArt).length === 1, x.foeArt); const full = { won: Object.fromEntries(flags.map((k) => [k, true])) }; assert.equal(outOf(x.id, full).foeArt, x.foeArt); assert.equal(outOf(x.id, full).enemy, x.enemy);
  const again = outOf(x.id, { won: { ...full.won, [x.id]: true } }); assert.equal(again.enemy, "はぐれノイズ", "ほどけた声は、もどってこない"); assert(again.xp < x.xp && again.after[0] !== x.after[0]);
}
{ const t = 1000; assert.equal(outAt("cape", {}, t), "x1", "一度に一体だけ"); assert.equal(outAt("cape", { x1: true }, t), "x2"); assert.equal(outAt("cape", { x1: 1, x2: 1, x3: 1 }, t), "x1"); assert.equal(outAt("pier", {}, t), ""); calm("x1", 20, t); assert.equal(outAt("cape", {}, t + 11000), "", "はなれたあとは、しばらくだれも出ない"); assert.equal(outAt("cape", {}, t + 13000), "x2"); assert.equal(outAt("cape", {}, t + 20001), "x1"); assert.equal(outAt("beach", {}, t), "x4"); }
// 前の版の保存（x = 一本道の位置）も、そのまま続けられる
{ const s = upgrade({ v: 4, at: 20, best: 20, x: 3000, name: "ソラ" }); assert.deepEqual([s.where, s.errands], [[], {}]); assert.deepEqual(upgrade({ v: 4, at: 3, best: 3, where: "x", errands: [1] }).where, []); assert.deepEqual(EMPTY.errands, {}); }
// 入った所で、手前の主人公に、人がすっぽり隠れない（体の幅の半分より多くは重ならない）
for (const id of ids) for (const n of NS) { const f = fieldOf(id, n === 4), from = [...f.exits.map((e) => [e.pos[0] + (e.dir === "l" ? 90 : e.dir === "r" ? -90 : 0), e.pos[1] + (e.dir === "u" ? 30 : e.dir === "d" ? -45 : 0)]), ...f.spots.filter((x) => x.go || x.view).map((x) => x.pos)];
  for (const p of PEOPLE) { const w = whereIs(p, n); if (w?.[0] !== id) continue; const at = f.on(w[1], w[2]); for (const q of from) { const wide = 0.13 * (tall(f.size, q[1]) + tall(f.size, at[1])); assert(at[1] >= q[1] || q[1] - tall(f.size, q[1]) > at[1] || Math.abs(at[0] - q[0]) > wide / 2, `${id} ${n}: 入ると ${p.id} が主人公のうしろに隠れる`); } } }
// どの画面でも、絵のはしに立った主人公は体が切れず、ロロは画面の中にいて、主人公の背中にも隠れない
for (const id of ids) for (const dawn of FIELDS[id].dawn ? [false, true] : [false]) { const f = fieldOf(id, dawn);
  for (const [w, h] of [[320, 568], [390, 664], [390, 844], [768, 1024], [568, 320], [844, 390], [1280, 720], [1920, 1080]]) { const [k] = lens(w, h, f.w), wide = w / k;
    for (const [px, y] of f.floor) for (const want of [-0.4, 0.4]) { const T = tall(f.size, y), x = px - Math.max(0, Math.min(f.w - wide, px - wide / 2)), q = beside(want, x, wide, T); assert(px - 0.205 * T >= -1 && px + 0.205 * T <= f.w + 1, `${id}: はしで主人公が切れる`); assert(x + (q - 0.145) * T >= 0 && x + (q + 0.145) * T <= wide && Math.abs(q) >= 0.2, `${id} ${w}x${h}: ロロが切れるか隠れる ${q}`); } } }
console.log("town ok");
