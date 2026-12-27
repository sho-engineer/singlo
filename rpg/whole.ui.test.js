// node rpg/whole.ui.test.js（サーバー起動後）: 物語の戦いで「1曲まるごと」。1番の長さや間奏では終わらず、自分で歌いきりにもできる。えらんだ長さは覚える
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { clear, enter, fakeMic, laps, lapWatch, plain } from "./check.js";
import { STEPS } from "./story.js";
const W = +(process.env.W || 390), H = +(process.env.H || 844), SHOT = process.env.SHOT, BASE = process.env.BASE || "http://localhost:3000", at = STEPS.findIndex((s) => s.id === "b2");
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] }), errors = [], sent = [];
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, serviceWorkers: "block", locale: "ja-JP" }); plain(page); page.setDefaultTimeout(12000); page.on("pageerror", (e) => errors.push(String(e))); await page.addInitScript(lapWatch); await page.addInitScript(fakeMic);
  await page.exposeFunction("__sent", (x) => sent.push(x)); await page.addInitScript((at) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpgPhones ??= "0"; localStorage.rpgFin = "1"; localStorage.rpg ??= JSON.stringify({ v: 4, name: "ミナト", hero: "hero_f", at, best: at, won: { b1: true }, xp: 80, clues: [] }); navigator.sendBeacon = (u, b) => { b.text().then(window.__sent); return true; }; }, at);
  const button = (n) => page.getByRole("button", { name: n }), len = (n) => page.locator(".levels.span button", { hasText: n }), shot = (n) => SHOT && page.screenshot({ path: `${SHOT}-${n}.png` });
  const ready = async () => { await enter(page); await len("サビだけ").or(page.locator("#newsong")).first().waitFor(); if (await page.locator("#newsong").count()) { if (await page.locator(".songs .song").count()) await page.locator(".songs .song").first().click(); else { await page.locator("#newsong").fill("試験の曲"); await button("書いて歌う").click(); await page.waitForTimeout(400); } await button(/^ほかの音/).click(); } await len("サビだけ").waitFor(); };
  await page.goto(BASE + "/app/?count"); await ready(); assert.equal(await len("サビだけ").getAttribute("aria-pressed"), "true", "はじめは、サビだけ"); assert.equal(await page.locator(".levels.span button").count(), 3);
  assert(await page.locator(".levels.span").evaluate((e) => [...e.children].every((x) => x.scrollWidth <= x.clientWidth && x.getBoundingClientRect().height >= 44)), "3つとも、枠に収まる"); await len("1曲まるごと").click(); await page.getByText("1曲を歌いきると、敵を倒せます。").waitFor({ state: "attached" }); assert.equal(await clear(page), ""); await shot("pick");
  // 40秒歌って、9秒だまる（間奏）。1番だけなら、ここで終わる
  await page.evaluate(() => { const tune = [57, 60, 62, 64, 62, 60, 59, 57], part = (from, n) => Array.from({ length: n * 8 }, (_, i) => [from + i * 0.5 + Math.floor(i / 8) * 0.5, 0.44, tune[i % 8]]); window.sing = [...part(8, 9), ...part(58, 6)]; }); await page.getByRole("button", { name: "歌う", exact: true }).click(); await page.locator(".battle .enemy").first().waitFor(); const t0 = Date.now(), over = page.getByRole("button", { name: "最後のまねっこへ" });
  while (Date.now() - t0 < 56000) { assert.equal(await over.count(), 0, "1番の長さでは、終わらない " + (Date.now() - t0) / 1000); assert.equal(await page.getByRole("heading", { name: /届かなかった|負け/ }).count(), 0); await page.waitForTimeout(400); }
  await shot("sing"); await button("歌いきった").click(); await over.waitFor({ timeout: 9000 }); await shot("over"); assert.equal(await laps(page), "", "歌っている間、文字が重ならない"); await over.click(); await page.waitForTimeout(900); await shot("next");
  await button("まねっこを飛ばす").click(); for (let i = 0; i < 60 && !sent.some((x) => x.includes("size:all")); i++) await page.waitForTimeout(200); assert(sent.some((x) => x.includes("size:all")), "えらんだ長さを、数える " + sent.join(" ").slice(0, 400)); await shot("result");
  // つぎに開いても、1曲まるごとがえらばれている
  await page.evaluate((at) => { localStorage.rpg = JSON.stringify({ ...JSON.parse(localStorage.rpg), at, best: at, won: { b1: true } }); }, at); await page.reload(); await ready(); assert.equal(await len("1曲まるごと").getAttribute("aria-pressed"), "true", "えらんだ長さを覚える");
  assert.deepEqual(errors, []); console.log("whole ui: ok", W + "x" + H);
} catch (e) { if (SHOT) await browser.contexts()[0]?.pages()[0]?.screenshot({ path: SHOT + "-fail.png" }).catch(() => {}); throw e; } finally { await browser.close(); }
