// node rpg/menu.ui.test.js（サーバー起動後）: 表紙は1画面で止まる。えらぶ画面は、えらぶと絵とロロのふきだしが変わり、もう一度押すと入る
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { enter, headOff, menu, plain } from "./check.js";
import { STEPS, firstOf } from "./story.js";
const BASE = process.env.BASE || "http://localhost:3000", SHOT = process.env.SHOT, SIZES = [[390, 844], [390, 664], [320, 568], [844, 390], [1280, 800]], errors = [];
const SAYS = { story: "ストーリー！", dojo: "道場！", song: "好きな曲で、戦う！", town: "町を、歩く！" }; // ロロのふきだし
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--autoplay-policy=no-user-gesture-required"] });
const NEW = { v: 4, name: "", hero: "hero_m", at: 0, best: 0, clues: [] }, MID = { v: 4, name: "ミナト", hero: "hero_f", at: 8, best: 8, xp: 200, won: { b1: true }, clues: ["clock"], items: ["mic0", "wear0", "mic1"], equip: { mic: "mic0", wear: "wear0", charm: null } };
const open = async (w, h, save) => {
  const c = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block", locale: "ja-JP" }), p = await c.newPage(); plain(p); p.setDefaultTimeout(15000); p.on("pageerror", (e) => errors.push(w + ": " + e.message));
  await p.addInitScript((s) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpg ??= JSON.stringify(s); }, save); await p.goto(BASE + "/app/"); return [c, p];
};
const said = async (p, k) => assert.equal((await p.locator(".menu .guide p").innerText()).replace(/\u200b|\n/g, ""), SAYS[k], "ロロのふきだし");
// 画面からはみ出さない。ボタンはどれも画面の中にあり、小さすぎず、重ならない
const tidy = (p) => p.evaluate(() => {
  const r = document.querySelector(".rpg"), bad = []; if (r.scrollHeight > r.clientHeight + 1) bad.push("下へ続く " + (r.scrollHeight - r.clientHeight)); if (r.scrollWidth > r.clientWidth + 1) bad.push("横へ続く");
  const l = [...document.querySelectorAll(".rpg button, .menu label, .rpg h1, .menu .about p, .menu .guide p, .title .tagline, .title .voices-by a")].filter((e) => e.checkVisibility()).map((e) => { const b = e.getBoundingClientRect(); return { n: e.textContent.replace(/\u200b/g, "").slice(0, 12), t: b.top, l: b.left, r: b.right, b: b.bottom, tap: e.matches("button, label"), h: b.height }; });
  for (const [i, a] of l.entries()) { if (a.l < -1 || a.t < -1 || a.r > innerWidth + 1 || a.b > innerHeight + 1) bad.push("外: " + a.n); if (a.tap && a.h < 43) bad.push("小さい: " + a.n); for (const b of l.slice(i + 1)) if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 3) bad.push(`重なり: ${a.n}×${b.n}`); }
  return bad.join("、");
});
const pick = (p, n) => p.locator(".menu label", { hasText: n }).click(), on = (p) => p.locator(".menu label.on").innerText();
const jobs = SIZES.map(([w, h]) => async () => {
  const shot = (p, n) => SHOT && p.screenshot({ path: `${SHOT}-${w}x${h}-${n}.png` });
  { const [c, p] = await open(w, h, NEW); await p.locator(".rpg.title").waitFor(); await p.waitForTimeout(900); assert.equal(await tidy(p), "", w + "x" + h + " 表紙（はじめて）"); assert.deepEqual(await p.evaluate(() => { const c = getComputedStyle(document.documentElement); return [c.backgroundColor, getComputedStyle(document.body).backgroundColor, c.textSizeAdjust || c.webkitTextSizeAdjust]; }), ["rgb(10, 15, 34)", "rgb(10, 15, 34)", "100%"], "iPhoneを横にしたとき: 左右のはしが白い帯にならず、文字も勝手に大きくならない"); await shot(p, "title"); await p.mouse.move(w / 2, h / 2); await p.mouse.wheel(0, 600); await p.waitForTimeout(200); assert.equal(await p.evaluate(() => document.querySelector(".rpg").scrollTop + scrollY), 0, "表紙は、下へ動かない");
    await menu(p); await p.waitForTimeout(700); assert.equal(await tidy(p), "", w + "x" + h + " えらぶ画面（はじめて）"); await said(p, "story"); assert.equal(await p.getByRole("button", { name: "話を選ぶ" }).count(), 0); await p.getByRole("button", { name: "第1話をはじめる" }).waitFor();
    await pick(p, "町を歩く"); await said(p, "town"); assert(await p.locator(".menu form .go").isDisabled(), "町は、第1話を進めてから"); await pick(p, "町を歩く"); await p.waitForTimeout(300); assert.equal(await p.locator(".menu").count(), 1); await c.close(); }
  const [c, p] = await open(w, h, MID); await p.locator(".rpg.title").waitFor(); await p.waitForTimeout(700); assert.equal(await tidy(p), "", w + "x" + h + " 表紙"); await menu(p); await said(p, "story");
  const seen = new Set(); for (const [k, n] of [["dojo", "コブシ道場"], ["song", "好きな曲で戦う"], ["town", "町を歩く"], ["story", "ストーリー"]]) { await pick(p, n); await said(p, k); assert.equal((await on(p)).replace(/\u200b|\n/g, ""), n); await p.waitForTimeout(600); assert.equal(await tidy(p), "", `${w}x${h} ${n}`); seen.add(await p.locator(".menu .who").getAttribute("src")); await shot(p, k); } assert.equal(seen.size, 4, "えらぶと、絵が変わる");
  if (w === 1280) { // 矢印のキーでえらび、Enter で入る
    await p.keyboard.press("ArrowRight"); await said(p, "dojo"); await p.keyboard.press("ArrowRight"); await said(p, "song"); await p.keyboard.press("ArrowLeft"); await said(p, "dojo"); await p.keyboard.press("Enter"); await p.getByRole("heading", { name: /道場/ }).first().waitFor(); await p.getByRole("button", { name: "戻る" }).first().click(); await p.locator(".rpg.menu").waitFor(); assert.match(await on(p), /道場/, "戻ると、さっきえらんだものが、えらばれている"); await pick(p, "ストーリー"); }
  // 話を選ぶ → 場面から読み返す
  await p.getByRole("button", { name: "話を選ぶ" }).click(); await p.locator(".episodes").waitFor(); assert.equal(await headOff(p), "", w + "x" + h + " 見出し"); assert(await p.evaluate(() => { const e = document.querySelector(".rpg"); return e.scrollWidth <= e.clientWidth; })); await p.locator(".steps button", { hasText: STEPS[3].name }).click(); await p.locator(".rpg.menu, .rpg.title, .episodes").first().waitFor({ state: "detached" });
  await p.reload(); await enter(p, "コブシ道場"); await p.getByRole("heading", { name: /道場/ }).first().waitFor(); await p.getByRole("button", { name: "戻る" }).first().click(); await pick(p, "町を歩く"); await pick(p, "町を歩く"); await p.locator(".town").waitFor(); // えらんだものを、もう一度押しても入る
  await p.reload(); await menu(p);
  for (const [n, back] of [["設定", /戻る|とじる|閉じる/], ["ご意見", /戻る/]]) { await p.getByRole("button", { name: n, exact: true }).click(); await p.waitForTimeout(300); assert.equal(await headOff(p), "", w + "x" + h + " 見出し"); await p.getByRole("button", { name: back }).first().click(); await p.locator(".rpg.menu").waitFor(); await p.waitForTimeout(200); }
  // マイページ: 変えたら帯が出る → 保存すると、ロロが言う
  await p.getByRole("button", { name: "マイページ" }).click(); assert.equal(await headOff(p), "", w + "x" + h + " 見出し"); await p.getByRole("button", { name: "装備する" }).first().click(); const bar = p.locator(".savebar.hot"); await bar.waitFor(); const fit = (e) => { const b = e.getBoundingClientRect(), l = [...e.querySelectorAll("p, button")].map((x) => x.getBoundingClientRect()); return b.top >= 0 && b.bottom <= innerHeight && l.every((x, i) => x.right <= b.right && l.every((y, j) => j <= i || Math.min(x.right, y.right) - Math.max(x.left, y.left) < 2 || Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) < 2)) && e.querySelector(".go").getBoundingClientRect().height >= 43; }; assert(await bar.evaluate(fit), w + " 保存の帯が、画面の中にある"); assert.match(await p.locator(".herocard").innerText(), /\+4/, "強さの差が見える"); await shot(p, "me");
  await p.getByLabel("名前").click(); await p.getByLabel("名前").fill("レン"); await p.waitForTimeout(500); assert(await p.evaluate(() => document.activeElement.getBoundingClientRect().bottom <= document.querySelector(".savebar").getBoundingClientRect().top + 1), w + " 書いている欄が、帯にかくれない"); await shot(p, "name");
  await bar.getByRole("button", { name: "保存する" }).click(); await p.waitForTimeout(300); await shot(p, "sure"); await p.getByRole("button", { name: "はい、保存する" }).click(); await p.getByText("保存しました").waitFor(); await shot(p, "saved"); const s = await p.evaluate(() => JSON.parse(localStorage.rpg)); assert.deepEqual([s.name, s.equip.mic, s.hero], ["レン", "mic1", "hero_f"]); await c.close();
});
// 「手に入れた」の知らせは、字が読めて、上のボタンの下に出る（.rpg の外に置かれるので、色や書体を引きつがない）
for (const [w, h] of [[390, 844], [320, 568], [844, 390], [780, 300], [1280, 720]]) jobs.push(async () => {
  const at = STEPS.findIndex((s, i) => i > firstOf(2) && s.type === "story" && !s.place), [c, p] = await open(w, h, { ...MID, at, best: at, asked: 1 }); await p.evaluate(() => { localStorage.rpgPoll = "1"; }); await p.reload(); await enter(p); await p.getByRole("button", { name: "場面を飛ばす" }).click();
  const g = p.locator(".gift"); await g.waitFor(); await p.waitForTimeout(600); if (SHOT) await p.screenshot({ path: `${SHOT}-${w}x${h}-gift.png` });
  assert.equal(await g.evaluate((e) => { const lum = (c) => c.match(/[\d.]+/g).slice(0, 3).reduce((a, x, i) => a + x * [0.21, 0.72, 0.07][i], 0), s = getComputedStyle(e), b = e.getBoundingClientRect(), bad = []; if (lum(s.color) - lum(s.backgroundColor) < 120) bad.push("字が読めない"); if (b.left < 0 || b.right > innerWidth || b.top < 0 || b.bottom > innerHeight) bad.push("外に出る"); if (getComputedStyle(document.querySelector(".rpg")).zIndex >= +s.zIndex) bad.push("裏にかくれる");
    for (const x of document.querySelectorAll(".rpg button:not([aria-label=次へ])")) { const q = x.getBoundingClientRect(); if (q.width && Math.min(q.right, b.right) - Math.max(q.left, b.left) > 0 && Math.min(q.bottom, b.bottom) - Math.max(q.top, b.top) > 0) bad.push("ボタンに重なる " + (x.getAttribute("aria-label") || x.textContent)); } return bad.join("、"); }), "", `${w}x${h} 手に入れた`); await c.close();
});
try { for (let i = 0; i < jobs.length; i += 3) await Promise.all(jobs.slice(i, i + 3).map((f) => f())); assert.deepEqual(errors, []); console.log("menu ui: ok"); } finally { await browser.close(); }
