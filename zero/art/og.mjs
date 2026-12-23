// URLを送ったときに出る画像（1200×630）を、言葉ごとに作る。使い方: npx vite build && PORT=3111 node server.js のあと、node zero/art/og.mjs（playwright が要る）
import { createRequire } from "node:module"; import { TEXT } from "../content.js"; import { readFileSync } from "node:fs";
const { chromium } = createRequire("/opt/")("playwright"), dir = new URL("../../", import.meta.url), data = (f, t) => `data:${t};base64,${readFileSync(new URL(f, dir)).toString("base64")}`;
const font = (n, f, r = "") => `@font-face{font-family:"${n}";src:url("${data("zero/font/" + f + ".woff2", "font/woff2")}");${r}}`, pic = (f) => data(f, "image/webp");
const FACE = { zh: ['"Mashan"', '"Song"'], th: ['"Charm"', '"ThaiS"'] }, SIZE = { ja: 112, zh: 134, en: 100, tl: 68, th: 92, ms: 98 };
const NAME = { ja: "サビ\nどろぼう", zh: "副歌\n大盗", en: "Chorus\nThief", tl: "Ang\nMagnanakaw\nng Koro", th: "จอมโจร\nท่อนฮุก", ms: "Pencuri\nKorus" };
const TAG = { ja: "うまく歌うな。\n届くように歌え。", zh: "别只想唱得好，\n要唱到人心里。", en: "Don’t sing it well.\nSing it so it reaches.", tl: "Huwag basta galingan.\nKumanta nang tumatagos.", th: "อย่าร้องให้เก่ง\nจงร้องให้ถึงใจ", ms: "Jangan hanya menyanyi\ndengan baik.\nNyanyilah sampai ke hati." };
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } }), flat = (s) => s.replace(/\s/g, "");
for (const l in TEXT) {
  if (flat(NAME[l]) !== flat(TEXT[l].name) || flat(TAG[l]) !== flat(TEXT[l].tagline)) throw Error(l + ": 題名か合言葉が、サイトの文と違う");
  const [h, t] = FACE[l] || ['"Yuji","YujiL"', '"Shippori","ShipL"'];
  await p.setContent(`<style>${font("Yuji", "yuji")}${font("YujiL", "yuji-latin")}${font("Shippori", "shippori")}${font("ShipL", "shippori-latin")}${font("Mashan", "mashan")}${font("Song", "song")}${font("Charm", "charm")}${font("ThaiS", "thai")}
*{margin:0;box-sizing:border-box}body{position:relative;width:1200px;height:630px;overflow:hidden;background:#0a0d18}.bg{position:absolute;left:-60px;top:-150px;width:1320px;filter:brightness(.8) saturate(1.1)}.sh{position:absolute;inset:0;background:radial-gradient(ellipse 330px 300px at 50% 50%,rgba(8,10,22,.78),rgba(8,10,22,.35) 70%,transparent),linear-gradient(transparent 60%,rgba(8,10,22,.7))}
.gl{position:absolute;width:560px;height:640px;top:20px;background:radial-gradient(closest-side,rgba(255,190,110,.42),transparent)}.c{position:absolute;filter:drop-shadow(0 0 14px rgba(255,190,110,.55)) drop-shadow(0 8px 18px rgba(0,0,0,.6))}
svg{position:absolute;inset:0}.t{position:absolute;left:300px;right:324px;top:${{ th: 56, zh: 36 }[l] || 0}px;bottom:0;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;white-space:pre-line}
h1{font:400 ${SIZE[l]}px/${l === "th" ? 1.35 : 1.08} ${h},serif;color:#fff4dc;text-shadow:0 0 26px rgba(255,180,90,.75),0 3px 6px rgba(0,0,0,.8)}p{margin-top:24px;font:500 ${{ ja: 34, zh: 34, th: 34, ms: 29 }[l] || 30}px/1.45 ${t},serif;color:#ffe2ae;text-shadow:0 2px 8px #000,0 0 3px #000}</style>
<img class="bg" src="${pic("zero/img/rain.webp")}"><div class="gl" style="left:-120px"></div><div class="gl" style="right:-120px"></div><div class="sh"></div>
<svg viewBox="0 0 1200 630" fill="none" stroke="#ffd98f"><g style="filter:drop-shadow(0 0 7px #ffb650)"><path stroke-width="4" d="M225 140C330 60 400 60 470 92S600 128 680 78S860 40 935 140"/><path stroke-width="2" opacity=".6" d="M225 140C340 90 410 30 480 70S610 150 690 96S860 70 935 140"/><path stroke-width="2" opacity=".4" d="M225 140C320 30 400 100 470 110S590 90 670 58S840 90 935 140"/></g></svg>
<img class="c" style="left:-14px;top:52px;height:880px" src="${pic("public/rpg/hero_m.webp")}"><img class="c" style="right:-34px;top:52px;height:880px" src="${pic("public/rpg/hero_f.webp")}"><div class="t"><h1>${NAME[l]}</h1><p>${TAG[l]}</p></div>`);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300); await p.screenshot({ path: new URL(`public/og/${l}.jpg`, dir).pathname, type: "jpeg", quality: 88 });
}
await b.close();
