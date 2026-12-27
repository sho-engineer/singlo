// どの戦いでも、歌う直前の板が一画面に収まり、隠れた行や、切れたボタンが無いこと（本に入っている歌と、好きな曲の両方）
//   BASE=http://localhost:3000 [SIZES="320x568 844x390"] [SHOT=dir] node rpg/ready.ui.test.js
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { big, clear, enter, plain } from "./check.js";
import { STEPS } from "./story.js";
const BASE = process.env.BASE || "http://localhost:3000", SHOT = process.env.SHOT, SIZES = (process.env.SIZES || "320x568 344x748 360x640 390x664 412x730 673x748 568x320 667x331 667x375 740x305 780x300 814x370 844x390 1280x720").split(" ");
if (SHOT) mkdirSync(SHOT, { recursive: true });
const steps = STEPS.map((s, at) => ({ s, at })).filter(({ s }) => s.type === "battle" && s.song), jobs = SIZES.flatMap((size) => steps.flatMap((x) => ["book", "own"].map((how) => ({ size, how, ...x })))), bad = [];
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
await Promise.all([0, 1, 2].map(async () => {
  while (jobs.length) {
    const { size, how, s, at } = jobs.shift(), [width, height] = size.split("x").map(Number), ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", locale: "ja-JP", hasTouch: true, permissions: ["microphone"] }); await big(ctx); const page = await ctx.newPage(), tag = `${size} ${s.id} ${how}`; plain(page); page.setDefaultTimeout(20000);
    try {
      await page.addInitScript((at) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpgPhones = "0"; localStorage.rpgPoll = "1"; localStorage.rpg ??= JSON.stringify({ v: 4, name: "ミナト", hero: "hero_f", at, best: at, xp: 300, coin: 10, asked: 1, clues: [], met: [], voice: { low: 52, mid: 60, high: 69, at: 1 } }); }, at);
      await page.goto(BASE + "/app/"); await enter(page);
      const book = page.getByRole("tab", { name: "この場面の歌" }), ready = page.locator(".rpg.in-ready .slip.split .acts .go"); await book.or(ready).first().waitFor();
      if (how === "own" && !(await book.count())) { await ctx.close(); continue; } // 歌が決まっている戦い
      if (await book.count()) {
        if (how === "book") { await book.click(); await page.locator(".songs .song").first().click(); }
        else { await page.locator("#newsong").fill("試験の曲"); await page.getByRole("button", { name: "書いて歌う" }).click(); await page.waitForTimeout(400); await page.getByRole("button", { name: /^ほかの音/ }).click(); }
      }
      await ready.waitFor(); await page.waitForTimeout(700); if (SHOT) await page.screenshot({ path: `${SHOT}/${size}-${s.id}-${how}.png` });
      const m = await clear(page); if (m) bad.push(`${tag} ${m}`);
    } catch (e) { bad.push(`${tag} ${e.message.slice(0, 120)}`); }
    await ctx.close();
  }
}));
await browser.close();
assert.deepEqual(bad, [], "歌う直前の板が、一画面に収まる");
console.log("ready ui: ok", SIZES.join(" "));
