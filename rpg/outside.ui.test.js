// node rpg/outside.ui.test.js（サーバー起動後）: 夜祭りの宝箱と、町の外のノイズ。歌声は合成
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { clear, fakeMic, laps, lapWatch, plain } from "./check.js";
import { STEPS } from "./story.js";
import { CLASSICS } from "./songbook.js";
import { keyFor } from "./range.js";
import { BOXES, OUT, boxOf } from "./outside.js";
const W = +(process.env.W || 1280), H = +(process.env.H || 720), SHOT = process.env.SHOT, HERO = process.env.HERO || "hero_m", AFTER = process.env.AFTER || "b2"; // AFTER = どの場面のあとか（e2nine より前は、雨）
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, serviceWorkers: "block", hasTouch: W < 900 || H < 500 }), errors = []; plain(page);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(lapWatch); await page.addInitScript(fakeMic);
  const best = STEPS.findIndex((s) => s.id === AFTER) + 1, won = Object.fromEntries(STEPS.slice(0, best).filter((s) => s.type === "battle").map((s) => [s.id, true]));
  await page.addInitScript((s) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpg ??= s; }, JSON.stringify({ v: 4, name: "ソラ", hero: HERO, at: best, best, won, xp: 300, coin: 10, where: ["light", 470, 830] }));
  await page.goto((process.env.BASE || "http://localhost:3000") + "/app/#rpg");
  const shot = (n) => SHOT && page.screenshot({ path: `${SHOT}-${n}.png` }), read = () => page.evaluate(() => JSON.parse(localStorage.rpg)), button = (name, exact = true) => page.getByRole("button", { name, exact }), tag = (k) => page.locator(`.tag[data-key="${k}"]`), box = page.locator(".talkbox");
  const fits = async (n) => assert(await page.evaluate(() => [...document.querySelectorAll(".rpg, .slip, .sheet, .leaf, .talkbox")].every((e) => e.scrollWidth <= e.clientWidth + 1 || ["hidden", "clip"].includes(getComputedStyle(e).overflowX))), "横にはみ出さない: " + n) || assert.equal(await clear(page), "", n);
  const go = async (to, name) => { await tag("exit:" + to).dispatchEvent("click"); await page.waitForFunction((n) => document.querySelector(".placard")?.textContent.replace(/\u200b/g, "") === n && !document.querySelector(".is-fading"), name, { timeout: 25000 }); await page.waitForTimeout(500); };
  const hear = async () => { const l = []; while (await box.count()) { l.push(await box.innerText()); if (await page.locator(".town .asks").count()) break; await box.click(); await page.waitForTimeout(60); } return l.join("｜").replace(/\n/g, "："); };
  const open = async (id) => { const was = await read(), b = boxOf(id); for (;;) { await tag("box:" + id).dispatchEvent("click"); await box.waitFor({ timeout: 25000 }); await page.waitForTimeout(250); if (!/道をふさいだ/.test(await box.innerText())) break; await hear(); await button("はなれる").click(); await box.waitFor({ state: "detached" }); } await shot("box-" + id); const text = await hear(), s = await read(); assert(text.includes(b.note) && text.includes(b.by), text); assert.equal(s.coin, was.coin + b.coin); assert(s.boxes.includes(id) && (!b.item || s.items.includes(b.item))); assert.equal(await tag("box:" + id).count(), 0, "開けた箱は、もう開かない"); return text; };
  if (await button(/町を歩く/).count()) await button(/町を歩く/).first().click(); else await button(/つづきから/).click();
  await page.locator(".town canvas").waitFor(); await page.waitForTimeout(900); await shot("light"); await fits("灯台");
  // 1) 宝箱: はじめの一つでは、ロロがわけを話す
  assert.match(await open("light"), /見つけっこの箱/); await shot("opened");
  // 2) 町の外へ。ノイズが寄ってきて、道をふさぐ。戦わずに、はなれることもできる
  await go("cape", "岬のうら道"); await shot("cape"); await fits("岬");
  await tag("foe:x1").dispatchEvent("click"); await box.waitFor({ timeout: 20000 }); await page.waitForTimeout(300); await shot("meet"); assert.match(await box.innerText(), /道をふさいだ/); await hear(); await shot("ask"); await button("はなれる").click();
  assert.equal(await page.locator(`.tag[data-key^="foe:"]`).count(), 0, "はなれた相手は、しばらく出てこない"); assert(!(await read()).won.x1);
  // 3) 浜へ。歌って、ほどく
  await go("beach", "音のない浜"); await shot("beach"); await fits("浜");
  await tag("foe:x4").dispatchEvent("click"); await box.waitFor({ timeout: 20000 }); assert.match(await hear(), /元気ですか、と伝えたい歌/); await button("歌う").click();
  await page.locator(".odai").waitFor(); assert.match(await page.locator(".odai").innerText(), /ぬれた手紙/); assert.equal(await page.getByRole("tab", { name: "この場面の歌" }).count(), 0); await page.waitForTimeout(500); await shot("choose"); await fits("曲えらび");
  await page.getByRole("tab", { name: "みんなの歌" }).click(); await page.locator(".songs .song", { hasText: "ロンドン橋" }).click();
  const q = CLASSICS.find((x) => x.title === "ロンドン橋"), qs = 60 / q.bpm, key = keyFor(q.notes, (await read()).voice); await button("歌う").waitFor();
  await page.evaluate((l) => { window.sing = l; window.withBand = true; }, q.notes.map((n) => [0.12 + n.t * qs, n.len * qs * 0.96, n.p - 12 + key])); await button("歌う").click();
  await page.locator(".victory").waitFor({ timeout: 90000 }); await page.waitForTimeout(900); await shot("won"); assert.match(await page.locator(".victory").innerText(), /声が、ほどけた/); await fits("ほどけた"); assert.equal(await button(/アンコール/).count(), 0);
  await button("道へもどる").click(); await box.waitFor(); await page.waitForTimeout(400); await shot("told"); assert.match(await hear(), /元気ですか.*返事は書ける/); let s = await read();
  assert(s.won.x4 && s.where[0] === "beach" && s.xp > 300, JSON.stringify([s.won, s.where, s.xp])); assert.equal(s.best, best, "物語の進みは、変わらない"); assert.equal(await tag("foe:x4").count(), 0);
  await open("beach");
  // 4) 図書館に残る
  await button("町の案内").click(); await page.waitForTimeout(400); await shot("map"); await button(/記憶の図書館/).click(); await page.getByText(`夜祭りの宝箱（2 / ${BOXES.length}）`).waitFor(); await page.getByText(`聴きとどけた声（1 / ${OUT.length}）`).scrollIntoViewIfNeeded(); await page.waitForTimeout(300); await shot("library"); await fits("図書館");
  assert.equal(await laps(page), "", "歌っている間、文字が重ならない"); assert.deepEqual(errors, []);
  console.log("outside ui: ok", W + "x" + H);
} catch (e) { if (SHOT) await browser.contexts()[0]?.pages()[0]?.screenshot({ path: SHOT + "-fail.png" }).catch(() => {}); throw e; } finally { await browser.close(); }
