// node rpg/long.ui.test.js（サーバー起動後）: 長い曲名・歌手名が、歌う前の板の中に収まり、×にかからないか
//   BASE=http://localhost:3000 [SIZES="320x568 667x375"] [SHOT=dir] node rpg/long.ui.test.js
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { enter, plain } from "./check.js";
const BASE = process.env.BASE || "http://localhost:3000", SHOT = process.env.SHOT, browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" }), bad = [];
const NAMES = { long: ["きみがいなくなってからの長い長い夜を数えて歌うバラード第二番ピアノ伴奏版ライブ録音", "とても長い名前のバンド feat. もっと長い名前の歌い手さん"], mid: ["きみのいない夜を越えて（ライブ）", "とても長い名前のバンド"], en: ["Supercalifragilisticexpialidocious (Remastered Version)", "The Long Name Orchestra"], short: ["試験の曲", "だれか"] };
const list = (process.env.SIZES || "320x568 360x640 390x664 390x844 568x320 667x375 844x390 768x1024 1280x800").split(" ").flatMap((z) => Object.keys(NAMES).flatMap((n) => ["yt", "own"].map((src) => [z.split("x").map(Number), n, src])));
const look = () => {
  const box = document.querySelector(".slip.split").getBoundingClientRect(), x = [...document.querySelectorAll("button")].find((b) => /戻る|やめる/.test(b.ariaLabel || "") && b.checkVisibility())?.getBoundingClientRect(), out = new Set();
  for (const e of document.querySelectorAll(".slip .songname, .slip .singer, .slip .hd small")) {
    const g = document.createRange(), E = e.getBoundingClientRect(), cut = getComputedStyle(e).overflow === "hidden"; g.selectNodeContents(e);
    for (const q of g.getClientRects()) {
      const r = cut ? { left: Math.max(q.left, E.left), right: Math.min(q.right, E.right), top: Math.max(q.top, E.top), bottom: Math.min(q.bottom, E.bottom) } : q; if (r.right <= r.left || r.bottom <= r.top) continue;
      if (r.left < box.left + 4 || r.right > box.right - 4) out.add(e.className + " が板の外"); if (x && r.right > x.left + 2 && r.left < x.right - 2 && r.bottom > x.top + 3 && r.top < x.bottom - 3) out.add(e.className + " が×にかかる");
      if (cut && q.right > E.right + 3 && getComputedStyle(e).whiteSpace === "nowrap" && e.querySelector("span")) out.add(e.className + " が途中で切れる");
    }
  }
  return [...out];
};
await Promise.all([0, 1, 2].map(async () => { while (list.length) {
  const [[w, h], n, src] = list.shift(), [title, by] = NAMES[n], c = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block", locale: "ja-JP", hasTouch: true }), p = await c.newPage(), tag = `${w}x${h} ${n} ${src}`; p.setDefaultTimeout(15000); plain(p); p.on("pageerror", (e) => bad.push(`${tag} ${e}`));
  try {
    await p.route("https://www.youtube*/**", (r) => r.abort()); await p.route("**/api/youtube*", (r) => r.fulfill({ json: { enabled: true } })); await p.route("**/api/spot*", (r) => r.fulfill({ json: {} }));
    await p.addInitScript((s) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpgPhones = "0"; localStorage.rpg = JSON.stringify({ v: 4, name: "ソラ", hero: "hero_m", asked: 1, at: 5, best: 5 }); localStorage.rpgSongs = JSON.stringify([s]); }, { id: "s1", title, by, hue: "wind", src, video: src === "yt" ? "M7lc1UVf-VE" : undefined, hook: 30, end: 60, n: 3, best: 88, keep: 0, to: [], at: 1, length: 240 });
    await p.goto(BASE + "/app/"); await enter(p, "好きな曲で戦う"); await p.waitForTimeout(450); await p.locator(".songs .song").first().click(); await p.locator(".slip .songname").waitFor(); await p.waitForTimeout(600); for (const o of await p.evaluate(look)) bad.push(`${tag} ${o}`); if (SHOT) await p.screenshot({ path: `${SHOT}/${w}x${h}-${n}-${src}.png` });
  } catch (e) { bad.push(`${tag} ${e.message.slice(0, 140)}`); } await c.close();
} })); await browser.close();
assert.deepEqual(bad.sort(), [], "長い曲名が、板の中に収まる"); console.log("long ui: ok");
