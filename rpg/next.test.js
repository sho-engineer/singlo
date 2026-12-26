// 話のあとの予告編と、はじまりの映像: ファイルがそろっているか、長さと重さ、先の話の中身を出していないか
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { EPISODES, MADE } from "./story.js";
const D = new URL("../public/rpg/next/", import.meta.url), src = readFileSync(new URL("./Opening.jsx", import.meta.url), "utf8");
// mp4 の長さ（mvhd）と、音が入っていないこと（音は別のファイル）
const secOf = (b) => { const i = b.indexOf("mvhd"); return b.readUInt32BE(i + 20) / b.readUInt32BE(i + 16); };
for (let ep = 2; ep <= MADE + 1; ep++) {
  assert(EPISODES[ep - 1], "次の話がある");
  for (const v of ["v", "h"]) { const b = readFileSync(new URL(`ep${ep}-${v}.mp4`, D)), s = secOf(b); assert(s > 9.5 && s < 11.6, `長さ ${ep}${v} ${s}`); assert(b.length < 2.2e6, "重さ"); assert(!b.includes("mp4a"), "動画の中には音を入れない"); assert(b.indexOf("moov") < b.indexOf("mdat"), "読みながら始められる"); }
  const k = statSync(new URL(`ep${ep}.mp3`, D)).size; assert(k > 8e4 && k < 3e5, "音 " + ep);
}
assert.equal(readdirSync(D).length, MADE * 3, "作っていない話の先は、置かない"); assert(!existsSync(new URL(`ep${MADE + 2}-v.mp4`, D)));
// はじまりは、長くても13秒
const cuts = [...src.match(/CUTS = \[(.*)\];/)[1].matchAll(/"(\w+)", (\d+)/g)]; assert.equal(cuts.length, 4); assert(cuts.reduce((a, c) => a + +c[2], 0) <= 13000);
console.log("next: ok");
