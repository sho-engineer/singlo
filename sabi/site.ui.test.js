// node sabi/site.ui.test.js（サーバー起動後）: 紹介サイト。予告編が進み、音は押したときだけ鳴り、遊ぶボタンでゲームへ行ける
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const W = +(process.env.W || 1280), H = +(process.env.H || 720), BASE = process.env.BASE || "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, serviceWorkers: "block", locale: process.env.LOC || "ja-JP" }), bad = [];
  page.on("pageerror", (e) => bad.push(String(e)));
  page.on("response", (r) => r.status() >= 400 && bad.push(r.url()));
  await page.addInitScript(() => { window.made = 0; const A = AudioContext; window.AudioContext = class extends A { constructor(...a) { super(...a); window.made++; } }; });
  await page.goto(BASE + "/sabi/");
  await page.waitForFunction(() => window.film?.at() > 1);
  assert.equal(await page.evaluate(() => window.made), 0, "勝手に音を出さない");
  await page.locator("[data-a=sound]").click();
  await page.waitForFunction(() => window.film.at() > 0.5 && window.film.at() < 4);
  const a = await page.evaluate(() => window.film.at());
  await page.waitForTimeout(2000);
  const d = (await page.evaluate(() => window.film.at())) - a;
  assert(d > 3.4 && d < 5.6, "曲の拍と同じ速さで進む " + d);
  await page.locator("[data-a=pause]").click();
  const s = await page.evaluate(() => window.film.at());
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.film.at()), s, "止まる");
  await page.evaluate(() => window.film.seek(79));
  await page.locator(".last .play").waitFor();
  for (const q of [".s1", ".s2", ".s3", ".reel", ".s4"]) { await page.evaluate((x) => document.querySelector(x).scrollIntoView(), q); await page.waitForTimeout(1500); if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}-${q.slice(1)}.png` }); }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
  await page.locator(".s4 .play").click();
  await page.locator(".rpg.title").waitFor();
  assert.deepEqual(bad, []);
  console.log("site ui: ok", W + "x" + H);
} finally { await browser.close(); }
