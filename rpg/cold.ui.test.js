// node rpg/cold.ui.test.js（サーバー起動後）: 第1話の、いちばんはじめの戦い。声でも、ボタンでも、とばしても、はじまりの映像へつながる。マイクを断っても止まらない
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fakeMic } from "./check.js";
const W = +(process.env.W || 390), H = +(process.env.H || 844), BASE = process.env.BASE || "http://localhost:3000", SHOT = process.env.SHOT;
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" }), errors = [], ago = "すこし、前のこと。";
const open = async ({ save, init = [], ...o } = {}) => {
  const c = await browser.newContext({ viewport: { width: W, height: H }, serviceWorkers: "block", locale: "ja-JP", ...o }), p = await c.newPage(); p.setDefaultTimeout(20000); p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript((s) => { sessionStorage.rpgMaker = 1; localStorage.rpgAgreed = "2026-12-25"; if (s) localStorage.rpg ??= JSON.stringify(s); }, save); for (const f of init) await p.addInitScript(f);
  await p.goto(BASE + "/app/"); return [c, p, (n) => p.getByRole("button", { name: n }), p.locator(".coldopen"), p.locator(".opening")];
};
// 文字とボタンは画面の中にあり、おたがいに重ならない。人物の上半身にもかからない
const tidy = (p) => p.evaluate(() => { const l = [...document.querySelectorAll(".cry h2, .cry p, .cry .acts > button, .skipall")].filter((e) => e.textContent.trim()).map((e) => { const r = e.getBoundingClientRect(); return { n: e.textContent, l: r.left, t: r.top, r: r.right, b: r.bottom }; }), bad = l.filter((a) => a.l < 0 || a.t < 0 || a.r > innerWidth || a.b > innerHeight).map((a) => "外: " + a.n); for (const [i, a] of l.entries()) for (const b of l.slice(i + 1)) if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 2 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 2) bad.push(`重なり: ${a.n}×${b.n}`); if (Math.min(...l.filter((a) => a.n !== "とばす").map((a) => a.t)) < innerHeight * 0.5) bad.push("文字が高すぎる"); if (document.documentElement.scrollWidth > innerWidth) bad.push("横にはみ出す"); return bad.join("、"); });
const shot = async (p, n) => SHOT && p.screenshot({ path: `${SHOT}-${n}.png` });
const jobs = {
  async tap() { // 声を出さずに。冒頭の戦い → 白い画面 → はじまりの映像。もう一度「はじめる」を押しても、二度は出ない
    const [c, p, button, , film] = await open(); await button("第1話をはじめる").click(); await p.locator(".is-call").waitFor(); await p.waitForTimeout(650); assert.equal(await tidy(p), ""); await shot(p, "call"); await button("声を出さずに").click(); await p.locator(".is-burst").waitFor(); await p.waitForTimeout(500); await shot(p, "burst"); await p.locator(".is-again").waitFor(); await p.waitForTimeout(650); assert.equal(await tidy(p), ""); await shot(p, "again"); await button("力をこめる").click();
    await p.getByText(ago).waitFor(); assert.equal(await p.locator("canvas").evaluate((e) => getComputedStyle(e.parentElement, "::after").opacity > 0), true); await film.waitFor(); await film.click(); await p.locator(".epcard").waitFor(); assert.equal(await p.evaluate(() => JSON.parse(localStorage.rpg).best), 0);
    await p.reload(); await button("第1話をはじめる").click(); await film.waitFor(); assert.equal(await p.locator(".coldopen").count(), 0); await c.close(); },
  async voice() { // 声で。小さな声でも届く。だまっている間は進まない
    const [c, p, button, , film] = await open({ init: [fakeMic, () => { window.sing = [[2.6, 0.7, 60, 0.05], [9.5, 1.1, 62, 0.05]]; }] }); await button("第1話をはじめる").click(); await button("声を出す").click(); await p.getByText("「あー」だけで、届く。").waitFor(); assert.equal(await tidy(p), ""); await p.waitForTimeout(1200); assert(await p.locator(".is-call").count(), "だまっていたら、進まない"); await p.locator(".is-burst").waitFor(); await p.locator(".is-again").waitFor(); await shot(p, "voice"); await p.locator(".is-white").waitFor(); await film.waitFor(); await c.close(); },
  async skip() { // とばす・マイクを断る・動きをひかえる設定
    { const [c, p, button, , film] = await open(); await button("第1話をはじめる").click(); await button("とばす").click(); await film.waitFor(); await c.close(); }
    { const [c, p, button, , film] = await open({ init: [() => { navigator.mediaDevices.getUserMedia = () => Promise.reject(new DOMException("no", "NotAllowedError")); }] }); await button("第1話をはじめる").click(); await button("声を出す").click(); await p.getByRole("alert").waitFor(); assert.equal(await tidy(p), ""); await shot(p, "deny"); await button("声を出さずに").click(); await p.locator(".is-again").waitFor(); await button("とばす").click(); await film.waitFor(); await c.close(); }
    { const [c, p, button, cold] = await open({ reducedMotion: "reduce" }); await button("第1話をはじめる").click(); await p.locator(".epcard").waitFor(); assert.equal(await cold.count(), 0); await c.close(); } },
  async again() { // 遊んでいる人: 続きからでは出ない。第1話を読み返すときは出る
    const [c, p, button, cold] = await open({ save: { v: 4, name: "ソラ", hero: "hero_m", at: 2, best: 2, clues: [] } }); await button("つづきから").click(); await p.locator(".story").waitFor(); assert.equal(await cold.count(), 0); await p.reload();
    await p.locator(".steps button", { hasText: "最後の夜" }).click(); await cold.waitFor(); await c.close(); },
};
try { await Promise.all(Object.entries(jobs).map(async ([k, f]) => { try { await f(); } catch (e) { e.message = k + ": " + e.message; throw e; } })); assert.deepEqual(errors, []); console.log("cold ui: ok", W + "x" + H); } finally { await browser.close(); }
