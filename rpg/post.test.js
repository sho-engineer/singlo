// みんなに知らせる: 文とリンク。名前は文に入れない・行き先はことばに合わせる
import assert from "node:assert/strict";
import { SITE, headOf, linksOf, milestone, tongue, wordsOf } from "./post.js";
assert.equal(tongue(["fil-PH", "en-US"]), "tl"); assert.equal(tongue(["tl"]), "tl"); assert.equal(tongue(["id-ID"]), "ms"); assert.equal(tongue(["zh-TW"]), "zh"); assert.equal(tongue(["ko-KR", "en-GB"]), "en"); assert.equal(tongue(["ko-KR"]), "ja"); assert.equal(tongue([]), "ja");
for (const lang of ["ja", "en", "tl", "zh", "th", "ms"]) for (const kind of ["level", "boss", "ep"]) for (const song of ["あめふり", "$& 100% & <b>", null, "長".repeat(90)]) {
  const w = wordsOf(kind, { lv: 5, ep: 2, song }, lang), to = linksOf(w), x = new URL(to.x), f = new URL(to.fb);
  assert(!/[{}]|undefined|null|NaN/.test(w.text), w.text); assert(w.text.length <= 140, "Xの1回ぶんに入る " + w.text.length); assert(!song || w.text.includes(song.slice(0, 40)));
  assert.equal(w.url, SITE + (lang === "ja" ? "" : lang + "/"));
  assert(x.host === "x.com" && x.searchParams.get("text") === w.text && x.searchParams.get("url") === w.url && f.host === "www.facebook.com" && f.searchParams.get("u") === w.url);
}
assert(!wordsOf("level", { lv: 5, ep: 1, song: "あめふり", name: "ひみつの名前" }, "ja").text.includes("ひみつ"), "名前は、文に入れない");
assert.deepEqual([[4, 5], [3, 4], [5, 5], [5, 6], [9, 11], [1, 12]].map(([a, b]) => milestone(a, b)), [5, 0, 0, 0, 10, 10]);
assert(headOf("ep", { ep: 3 }).startsWith("第三話") && headOf("level", { lv: 15 }).includes("15"));
console.log("rpg post: ok");
