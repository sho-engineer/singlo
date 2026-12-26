// node rpg/page.ui.test.js（サーバー起動後）: 予告サムネ・マイページ・ご意見箱
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { EPISODES, MADE, firstOf } from "./story.js";
import { CAST } from "./people.js";
import { menu } from "./check.js";
const W = +(process.env.W || 1280), H = +(process.env.H || 720), SHOT = process.env.SHOT, BASE = process.env.BASE || "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, serviceWorkers: "block" }), errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpg ??= JSON.stringify({ v: 2, name: "ソラ", hero: "hero_f", at: 5, best: 5, xp: 200, clues: ["clock"] }); });
  const shot = async (n) => { if (SHOT) { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOT}-${n}.png` }); } };
  const fits = async (n) => assert(await page.evaluate(() => [...document.querySelectorAll(".sheet, .desk")].every((e) => e.scrollWidth <= e.clientWidth + 1)), "横にはみ出さない: " + n);
  const save = () => page.evaluate(() => JSON.parse(localStorage.rpg));
  await page.goto(BASE + "/app/#rpg");
  await menu(page); await page.getByRole("button", { name: "話をえらぶ" }).click(); await page.locator(".episodes").waitFor();
  assert.equal(await page.locator(".soon").count(), EPISODES.length - MADE, "まだない話は Coming soon");
  assert.equal(await page.locator(".episodes button.ep").count(), 1, "進んだ話だけ、場面をえらべる"); assert.equal(await page.getByText("話のあとに").count(), MADE - 1);
  await page.locator(".episodes").scrollIntoViewIfNeeded();
  await page.evaluate(() => document.querySelector(".episodes").scrollIntoView());
  await shot("eps"); await fits("episodes"); await page.getByRole("button", { name: "もどる" }).click();
  await page.getByRole("button", { name: "マイページ" }).click();
  await shot("me"); await fits("me");
  await page.getByRole("button", { name: "黒髪の主人公" }).click();
  await page.getByLabel("名前").fill("  ミナト ");
  // 変えただけでは、まだ保存されない。もとにもどせる
  const bar = page.locator(".savebar"), tap = (name) => page.getByRole("button", { name, exact: true }).click(), was = await save(); assert.match((await bar.innerText()).replaceAll("\u200b", ""), /見た目・名前[\s\S]*を変えました[\s\S]*まだ保存していません/); await shot("change"); await fits("change"); await tap("もとにもどす"); assert(await bar.getByRole("button", { name: "保存する" }).isDisabled()); assert.equal(await page.getByLabel("名前").inputValue(), was.name); assert.deepEqual(await save(), was);
  // 名前を消したままでは、保存できない（もとの名前のまま）。保存せずに出ようとしたら、聞く
  await page.getByLabel("名前").fill("  ミナト "); await tap("もどる"); const ask = page.locator("dialog.surebox"); await ask.getByText("保存していません").waitFor(); await shot("leave"); await tap("もう少し、えらぶ"); await tap("もどる"); await tap("保存しないで、もどる"); await page.locator(".rpg.menu").waitFor(); assert.deepEqual(await save(), was); await tap("マイページ");
  // 名前は、もう一度たしかめてから
  await tap("黒髪の主人公"); await page.getByLabel("名前").fill("  ミナト "); await page.getByLabel("名前").press("Enter"); await ask.getByText("「ミナト」で").waitFor(); await shot("rename"); await tap("書きなおす"); assert.deepEqual(await save(), was); await tap("保存する"); await tap("はい、保存する"); await bar.getByText("保存しました").waitFor(); await shot("saved");
  assert.deepEqual([(await save()).name, (await save()).hero], ["ミナト", "hero_m"]); await tap("もどる"); await tap("マイページ"); await page.reload(); await menu(page); await tap("マイページ"); assert.equal(await page.getByLabel("名前").inputValue(), "ミナト");
  await page.getByRole("heading", { name: "ミナト" }).waitFor();
  await page.getByRole("button", { name: "出会った人" }).click();
  await page.getByText("コブシ師範").waitFor();
  assert.equal(await page.getByText("まだ会っていない").count(), CAST.length + 1 - 3, "会ったのは三人。枠は、いつもひとつ多い");
  await shot("cast"); await fits("cast");
  await page.getByRole("button", { name: "もどる" }).click();
  await page.getByRole("button", { name: "ご意見", exact: true }).click();
  await page.getByRole("button", { name: "ほしい" }).click();
  await page.getByLabel("内容").fill("第2話が待ち遠しい");
  await shot("fb"); await fits("feedback");
  await page.getByRole("button", { name: "送る", exact: true }).click();
  await page.getByText("届きました").waitFor();
  // 第1話まで終えた人: 表紙の一覧で第2話を押すと、アンケートになる。送れなくても開き、次に開いたときに送る
  await page.evaluate((at) => { localStorage.rpg = JSON.stringify({ ...JSON.parse(localStorage.rpg), at: 2, best: at }); }, firstOf(2)); // 第1話を遊び直している途中でも、第2話が開く
  await page.reload(); await menu(page); await page.getByRole("button", { name: "話をえらぶ" }).click();
  await page.route("**/api/feedback", (r) => r.abort()); await page.getByRole("button", { name: /アンケートで開く/ }).click(); await page.locator(".poll").waitFor(); await shot("poll"); await fits("poll");
  for (const n of ["楽しかった", "気持ちよかった", "町を歩く"]) await page.getByRole("button", { name: n, exact: true }).click(); await page.getByLabel(/ひとこと/).fill("港の灯りが好き"); await page.getByRole("button", { name: "第2話をひらく" }).click(); await page.locator(".epcard").waitFor(); assert((await save()).asked > 0 && (await save()).at === firstOf(2));
  assert(await page.evaluate(() => localStorage.rpgPoll), "送れなかった答えは、残しておく"); await page.unroute("**/api/feedback"); await page.reload(); await page.waitForFunction(() => !localStorage.rpgPoll); assert.equal(await page.getByText("アンケート").count(), 0);
  if (process.env.FEEDBACK_KEY) {
    const p2 = await browser.newPage({ viewport: { width: W, height: H } });
    await p2.goto(BASE + "/office/");
    const cdp = await p2.context().newCDPSession(p2); await cdp.send("WebAuthn.enable"); await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
    const add = async (key) => { await p2.getByLabel("運営の鍵").fill(key); await p2.getByRole("button", { name: "この端末を登録する" }).click(); };
    await add("wrong"); await p2.getByText("鍵がちがいます").waitFor(); await add(process.env.FEEDBACK_KEY); await p2.getByText("どこまで進んだか").waitFor();
    await p2.reload(); await p2.getByText("どこまで進んだか").waitFor(); // 入ったまま
    await p2.getByRole("button", { name: "入口" }).click(); await p2.getByText("この端末", { exact: true }).waitFor(); await p2.getByRole("button", { name: "端末を追加できるようにする" }).click(); await p2.getByText("受付中").waitFor(); assert(await p2.evaluate(() => document.querySelector(".office").scrollWidth <= innerWidth));
    await p2.getByRole("button", { name: "出る" }).click(); await p2.getByRole("button", { name: "Face ID・指紋で入る" }).click(); await p2.getByText("どこまで進んだか").waitFor(); assert.equal(await p2.evaluate(async (k) => (await fetch("/api/stats", { credentials: "omit", headers: { "x-office": "1", Authorization: "Bearer " + k } })).status, process.env.FEEDBACK_KEY), 401, "鍵だけでは読めない"); await p2.getByRole("button", { name: /届いた声/ }).click();
    await p2.getByText("第2話が待ち遠しい").first().waitFor(); await p2.getByText("港の灯りが好き").waitFor(); assert.match(await p2.locator(".polls .bars li", { hasText: "気持ちよかった" }).innerText(), /1[\s\S]*100%/); if (SHOT) await p2.screenshot({ path: SHOT + "-polls.png", fullPage: true }); assert.match((await p2.locator(".polls ~ .mails small").first().innerText()).replace(/\u200b/g, ""), /第1話　.+　日本語/, "どの場面で書いたかが、名前で分かる");
    await p2.getByRole("button", { name: "集計", exact: true }).click(); await p2.getByText("どこまで進んだか").waitFor();
    for (const n of ["今日", "90日", "7日"]) await p2.getByRole("button", { name: n, exact: true }).click();
    assert(await p2.evaluate(() => { const o = document.querySelector(".office"); return o.scrollWidth <= o.clientWidth; }), "横にはみ出さない");
  }
  assert.deepEqual(errors, []);
  console.log("page ui: ok", W + "x" + H);
} finally { await browser.close(); }
