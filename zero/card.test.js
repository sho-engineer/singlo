// ビルドのあとに: node zero/card.test.js（言葉ごとのページと、送ったときの画像）
import assert from "node:assert"; import { readFileSync } from "node:fs"; import { TEXT } from "./content.js";
for (const [l, dir] of [["ja", ""], ...Object.keys(TEXT).map((l) => [l, l + "/"])]) {
  const h = readFileSync(`dist/${dir}index.html`, "utf8"), g = (k) => h.match(new RegExp(`property="og:${k}" content="([^"]*)"`))[1], u = "https://sabidorobou.vercel.app/";
  assert.equal(g("title"), TEXT[l].meta.title); assert.equal(g("url"), u + dir); assert(h.includes(`rel="canonical" href="${u + dir}"`)); assert.equal(g("image"), `${u}og/${l}.jpg`); assert(h.includes("<title>" + TEXT[l].meta.title));
  const j = readFileSync(`dist/og/${l}.jpg`); assert(j[0] === 255 && j[1] === 216 && j.length > 5e4 && j.length < 3e5, l); assert(!h.includes("<!--card-->"));
}
// 挑戦状のページ: 自分の名札と絵を持ち、検索には出さない
const d = readFileSync("dist/duel/index.html", "utf8"); assert(d.includes('property="og:image" content="https://sabidorobou.vercel.app/og/duel.jpg"') && /挑戦状が届いています/.test(d) && /name="robots" content="noindex/.test(d) && !d.includes("<!--card-->")); const dj = readFileSync("dist/og/duel.jpg"); assert(dj[0] === 255 && dj[1] === 216 && dj.length < 3e5);
console.log("card: ok (" + Object.keys(TEXT).join(" ") + ")");
// 住所を間違えたときのページ（Vercel は dist/404.html を返す）
{ const n = readFileSync("dist/404.html", "utf8"); assert(n.includes("ページが見つかりません") && n.includes('href="/app/"') && n.includes('href="/"') && n.includes('content="noindex"')); for (const [, u] of n.matchAll(/(?:src="|url\()(\/[^")]+)/g)) assert(readFileSync("dist" + u).length > 0, u); }
