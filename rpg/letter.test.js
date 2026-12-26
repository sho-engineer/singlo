// 挑戦状: 知らない番号は開かない・リンクに名前や曲名を入れない・強さは受け取った人に合わせる・町の進みに混ざらない
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { LETTERS, duelOf, letterId, letterIn, letterUrl, nameIn } from "./letter.js";
import { STEPS } from "./story.js";
import { OUT } from "./outside.js";
import { SITE, canDare, linksOf, wordsOf } from "./post.js";
import { duelCard } from "../zero/card.js";
import { readFileSync } from "node:fs";
assert.equal(LETTERS.length, STEPS.filter((s) => s.type === "battle").length + OUT.length); assert.equal(new Set(LETTERS).size, LETTERS.length);
for (const bad of ["", "?to=", "?to=b99", "?to=constructor", "?to=<script>", "?from=duel"]) assert.equal(letterIn(bad), null, bad);
const ui = readFileSync("rpg/ui.jsx", "utf8");
for (const id of LETTERS) {
  const url = letterUrl(id, SITE); assert.equal(letterIn(new URL(url).search), id); assert.equal(new URL(url).searchParams.get("from"), "duel");
  let last = 0; for (const lv of [1, 2, 3, 5, 7, 30]) {
    const d = duelOf(id, lv); assert(d.hp >= last && d.hp <= 305 && d.foe >= 12 && d.foe <= 26, id + lv); last = d.hp;
    assert(!d.boss, "歌うのは、サビだけ"); assert(d.wild && d.duel && !LETTERS.includes(d.id), "町の相手とは、別の番号で残す"); assert.equal(letterId(d), id, "勝った人も、同じ相手を送れる");
    assert(d.theme && d.enemy && d.from && d.feel.length === 1 && d.after.length === 2 && d.after.every(Boolean), id); assert(existsSync(`public/rpg/${d.foeArt}.webp`) && new RegExp(`\\b${d.bg}: \\["bg-`).test(ui), d.foeArt + d.bg);
  }
  assert.equal(duelOf(id, 1).hp, 225, "はじめての人には、いちばんやさしく"); assert(duelOf(id, 1).gentle && !duelOf(id, 5).gentle);
  const w = wordsOf("duel", { lv: 3, ep: 1, song: "あめふり", foe: id, name: "ひみつの名前" }); assert(w.text.includes(nameIn(id)) && w.text.includes("あなたなら、何を歌う？") && w.text.includes("あめふり") && w.text.length <= 140, w.text); assert(!/ひみつ|[{}]|undefined/.test(w.text));
  assert.equal(w.url, url); assert(!/%|あめ/.test(w.url), "リンクには、曲名も名前も入れない"); assert.equal(new URL(linksOf(w).x).searchParams.get("url"), url);
}
assert.equal(letterId({ id: "qsong1" }), null, "物語の外の、好きな曲の戦いには、挑戦状がない"); assert.equal(letterId(null), null); assert.equal(duelOf("b99"), null);
assert(canDare("ja") && !canDare("en"));
const app = readFileSync("app/index.html", "utf8"), card = duelCard(app); assert(card.includes('property="og:title" content="挑戦状が、届いています"') && card.includes("/og/duel.jpg") && card.includes('name="robots" content="noindex"')); assert(!app.includes("duel.jpg")); assert(existsSync("public/og/duel.jpg"));
assert.throws(() => duelCard("<html></html>"));
console.log("letter: ok");
