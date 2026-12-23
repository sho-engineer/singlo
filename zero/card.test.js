// ビルドのあとに: node zero/card.test.js（言葉ごとのページと、送ったときの画像）
import assert from "node:assert"; import { readFileSync } from "node:fs"; import { TEXT } from "./content.js";
for (const l in TEXT) {
  const h = readFileSync(`dist/${l === "ja" ? "" : l + "/"}index.html`, "utf8"), g = (k) => h.match(new RegExp(`property="og:${k}" content="([^"]*)"`))[1], u = "https://sabidorobou.vercel.app/";
  assert.equal(g("title"), TEXT[l].meta.title); assert.equal(g("url"), u + (l === "ja" ? "" : l + "/")); assert.equal(g("image"), `${u}og/${l}.jpg`); assert(h.includes("<title>" + TEXT[l].meta.title));
  const j = readFileSync(`dist/og/${l}.jpg`); assert(j[0] === 255 && j[1] === 216 && j.length > 5e4 && j.length < 3e5, l); assert(!h.includes("<!--card-->"));
}
console.log("card: ok (" + Object.keys(TEXT).join(" ") + ")");
