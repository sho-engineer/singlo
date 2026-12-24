// node sabi/site.ui.test.js（サーバー起動後）: 紹介サイト。予告編・字幕・場面えらび・遊ぶボタン
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { MADE } from "../rpg/story.js";
const W = +(process.env.W || 1280), H = +(process.env.H || 720), BASE = process.env.BASE || "http://localhost:3000", SHOT = process.env.SHOT;
const browser = await chromium.launch({ args: ["--autoplay-policy=" + (process.env.FREE ? "no-user-gesture-required" : "document-user-activation-required")], executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, serviceWorkers: "block", locale: process.env.LOC || "ja-JP" }), bad = [];
  page.on("pageerror", (e) => bad.push(String(e)));
  page.on("response", (r) => r.status() >= 400 && bad.push(r.url()));
  const v = (f) => page.evaluate((s) => new Function("v", "return " + s)(document.querySelector("video")), f);
  await page.goto(BASE + "/sabi/");
  if (!process.env.FREE) { // 触る前の音が止められたら、ボタンひとつで音つきで始まる
    await page.locator(".start").waitFor();
    if (SHOT) await page.screenshot({ path: `${SHOT}-start.png` });
    await page.locator(".start").click();
  }
  await page.waitForFunction(() => document.querySelector("video").currentTime > 1);
  assert(await v("!v.muted && v.volume === 1 && !v.paused"), "はじめから音つきで流れる");
  assert(await page.locator(".start").isHidden());
  assert.equal(await v("v.videoWidth > v.videoHeight"), W > H, "画面の向きに合う映像");
  await page.locator("[data-a=sound]").click();
  assert(await v("v.muted && !v.paused"), "音だけ消せる");
  await page.locator("[data-a=sound]").click();
  assert(await v("!v.muted && v.currentTime < 1.5"), "音を出すと最初から");
  // 字幕と題: 決まった時刻に、画面の中へ
  for (const [t, c] of [[2.5, "sub"], [6.5, "sub"], [16, "sub"], [24, "sub"], [29.8, "card"], [31, "name"], [34.5, "card"], [45, "logo"], [49.5, "sub"]]) {
    await page.evaluate((x) => { const e = document.querySelector("video"); e.pause(); e.currentTime = x; }, t);
    const p = page.locator(`.words .${c}.on`);
    await p.waitFor();
    await page.waitForTimeout(700);
    assert(await p.evaluate((e) => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth + 1 && b.top > 0 && b.bottom < innerHeight - 40; }), "文字が画面に収まる " + t);
    if (SHOT) await page.screenshot({ path: `${SHOT}-t${t}.png` });
  }
  await page.evaluate(() => { const e = document.querySelector("video"); e.currentTime = e.duration - 0.6; e.play().catch(() => {}); });
  await page.locator("#home.on .go").waitFor(); // 終わると表題へ
  for (const [i, k] of ["story", "cast", "play", "episodes"].entries()) {
    await page.locator("nav a").nth(i + 1).click();
    await page.locator(`#${k}.on`).waitFor();
    assert.equal(await page.locator("nav a[aria-current]").count(), 1);
    if (k === "story" || k === "play") for (let n = 2; n <= 4; n++) { await page.locator(`#${k} .steps button`).last().click(); await page.locator(`#${k} .steps`, { hasText: `${n} / 4` }).waitFor(); }
    if (k === "cast") for (let n = 0; n < 9; n++) { await page.locator(".faces button").nth(n).click(); await page.waitForTimeout(SHOT ? 900 : 50); if (SHOT) await page.screenshot({ path: `${SHOT}-c${n}.png` }); }
    await page.waitForTimeout(900);
    if (SHOT) await page.screenshot({ path: `${SHOT}-${k}.png` });
    assert(await page.locator(`#${k}.on`).evaluate((s) => [...s.querySelectorAll("h2, p, b, small")].every((e) => !e.offsetWidth || e.scrollWidth <= e.clientWidth + 2)), "文字がはみ出さない " + k);
  }
  assert.equal(await page.locator("#episodes a").count(), MADE, "遊べるのは、作り終えた話だけ");
  await page.goBack();
  await page.locator("#play.on").waitFor();
  await page.locator("header .go").click();
  await page.locator(".rpg.title").waitFor();
  assert.deepEqual(bad, []);
  console.log("site ui: ok", W + "x" + H);
} finally { await browser.close(); }
