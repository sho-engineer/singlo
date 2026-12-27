// node rpg/letter.ui.test.js（サーバー起動後）: 挑戦状を開く → 歌って勝つ → つぎの人へ送る → 第1話へ。歌声は合成
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { clear, fakeMic, laps, lapWatch, plain, goSing } from "./check.js";
import { CLASSICS } from "./songbook.js";
import { keyFor } from "./range.js";
const W = +(process.env.W || 1280), H = +(process.env.H || 720), SHOT = process.env.SHOT, BASE = process.env.BASE || "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
try {
  const open = async (path, was) => {
    const page = await (await browser.newContext({ locale: "ja-JP", viewport: { width: W, height: H }, serviceWorkers: "block", hasTouch: W < 900 || H < 500 })).newPage(); page.errors = []; plain(page); page.on("pageerror", (e) => page.errors.push(String(e)));
    await page.addInitScript(lapWatch); await page.addInitScript(fakeMic); if (was) await page.addInitScript((s) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpg ??= s; }, JSON.stringify(was));
    await page.goto(BASE + path); return page;
  };
  const page = await open("/duel/?to=x4&from=duel"), shot = (n, p = page) => SHOT && p.screenshot({ path: `${SHOT}-${n}.png` }), read = () => page.evaluate(() => JSON.parse(localStorage.rpg)), button = (name, exact = true) => page.getByRole("button", { name, exact });
  const fits = async (n) => assert(await page.evaluate(() => [...document.querySelectorAll(".rpg, .slip, .sheet, .leaf")].every((e) => e.scrollWidth <= e.clientWidth + 1 || ["hidden", "clip"].includes(getComputedStyle(e).overflowX))), "横にはみ出さない: " + n) || assert.equal(await clear(page), "", n);
  // 1) はじめての人: 表紙を通らずに、相手とお題が出る。主人公をえらんで、同意して、歌う
  await page.locator(".dared h1").waitFor(); assert.match((await page.locator(".dared").innerText()).replace(/\u200b/g, ""), /挑戦状が届いた[\s\S]*ぬれた手紙[\s\S]*あなたなら、何を歌う？[\s\S]*元気ですか/); await page.waitForTimeout(700); await shot("letter"); await fits("挑戦状");
  await button("ポニーテールの主人公").click(); await button("歌で受けて立つ").click(); await button("同意してはじめる").click();
  await page.locator(".odai").waitFor(); assert.equal((await read()).hero, "hero_f"); assert.equal(await page.getByRole("tab", { name: "この場面の歌" }).count(), 0); await page.waitForTimeout(500); await shot("choose"); await fits("曲えらび");
  await page.getByRole("tab", { name: "みんなの歌" }).click(); await page.locator(".songs .song", { hasText: "ロンドン橋" }).click();
  const q = CLASSICS.find((x) => x.title === "ロンドン橋"), qs = 60 / q.bpm, key = keyFor(q.notes, (await read()).voice); await button("歌う").waitFor();
  await page.evaluate((l) => { window.sing = l; window.withBand = true; }, q.notes.map((n) => [0.12 + n.t * qs, n.len * qs * 0.96, n.p - 12 + key])); await goSing(page, () => fits("イヤホン"));
  await page.locator(".victory").waitFor({ timeout: 90000 }); await page.waitForTimeout(900); await shot("won"); await fits("勝ち");
  // 2) つぎの人へ。リンクには、相手の番号だけ
  const send = async (n) => {
    await page.locator("dialog.postbox").waitFor(); await page.locator("dialog.postbox img").waitFor({ timeout: 20000 }); await page.waitForTimeout(500); await shot(n); assert(await page.evaluate(() => { const d = document.querySelector("dialog.postbox"); return d.scrollWidth <= d.clientWidth + 1; }), "横にはみ出さない");
    assert.match(decodeURIComponent(await page.locator('dialog.postbox a[href*="line.me"]').getAttribute("href")), /^https:\/\/line\.me\/R\/share\?text=「ぬれた手紙」に勝った。[\s\S]*\n\S+\/duel\/\?to=x4&from=duel$/); await button("リンクをコピー").click(); await page.getByRole("button", { name: "コピーしました" }).or(page.locator(".rawlink")).waitFor();
    const x = new URL(await page.locator('dialog.postbox a[href*="x.com"]').getAttribute("href")); assert.match(x.searchParams.get("url"), /\/duel\/\?to=x4&from=duel$/); assert.match(x.searchParams.get("text"), /ぬれた手紙.*あなたなら、何を歌う？/); assert(!x.href.includes("%E3%82%BD%E3%83%A9"), "名前は入らない");
    await page.locator("dialog.postbox").getByRole("button", { name: /とじる|閉じる/ }).first().click();
  };
  await button("この相手への挑戦状を送る").click(); await send("send");
  await button("次へ").click(); await page.locator(".dared.won").waitFor(); await page.waitForTimeout(800); assert.match(await page.locator(".dared").innerText(), /声がほどけた[\s\S]*びんの中の手紙[\s\S]*返事は書ける/); await shot("after"); await fits("勝ったあと");
  const s = await read(); assert(s.won["d-x4"] && !s.won.x4 && !s.best && s.xp > 0, JSON.stringify([s.won, s.best, s.xp])); assert.deepEqual(s.outside || [], []);
  await button("次の人へ挑戦状を送る").click(); await send("send2");
  // 3) 物語へ。第1話の頭から。住所も、ふつうのものに戻る
  await button("第1話をはじめる").click(); await page.locator(".epcard, .opening, .story, .line").first().waitFor({ timeout: 20000 }); assert.equal(new URL(page.url()).pathname, "/app/"); assert(!page.url().includes("to=")); await page.waitForTimeout(700); await shot("story");
  assert.equal(await laps(page), "", "歌っている間、文字が重ならない"); assert.deepEqual(page.errors, []); await page.context().close();
  // 4) 遊んでいる人には、主人公えらびを出さない。戦わなければ、いつもの表紙。知らない番号なら、はじめから表紙
  const old = await open("/duel/?to=b1", { v: 4, name: "ソラ", hero: "hero_m", at: 6, best: 6, won: { b1: true }, xp: 900, coin: 10 }); await old.locator(".dared h1").waitFor(); assert.equal(await old.locator(".dared .maker").count(), 0); assert.match(await old.locator(".dared h1").innerText(), /忘れられた/); await old.waitForTimeout(500); await shot("old", old);
  await old.getByRole("button", { name: "戦わずに表紙へ" }).click(); await old.locator(".rpg.title").waitFor(); assert.equal(new URL(old.url()).pathname, "/app/"); await old.getByRole("button", { name: "はじめる", exact: true }).waitFor(); assert.deepEqual(old.errors, []); await old.context().close();
  const bad = await open("/duel/?to=nobody"); await bad.locator(".rpg.title").waitFor(); assert.equal(await bad.locator(".dared").count(), 0); assert.deepEqual(bad.errors, []);
  console.log("letter ui: ok", W + "x" + H);
} catch (e) { if (SHOT) await browser.contexts()[0]?.pages()[0]?.screenshot({ path: SHOT + "-fail.png" }).catch(() => {}); throw e; } finally { await browser.close(); }
