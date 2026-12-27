// node rpg/typing.ui.test.js（サーバー起動後）: 文字を打つとき、キーボードの分だけ画面が低くなる端末（AndroidのLINEの中など）。欄が見えたままで、並びも変わらないか
//   BASE=http://localhost:3000 [ONLY="song yt"] [SHOT=dir] node rpg/typing.ui.test.js
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { enter, menu, plain } from "./check.js";
import { STEPS } from "./story.js";
const BASE = process.env.BASE || "http://localhost:3000", SHOT = process.env.SHOT, browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" }), bad = [], on14 = { at: 14, best: 14 }, wordAt = STEPS.findIndex((s) => s.kind === "word"), sleep = (p, ms) => p.waitForTimeout(ms), room = (name) => async (p) => { await menu(p); await p.getByRole("button", { name, exact: true }).click(); };
const book = async (p) => enter(p, "好きな曲で戦う"), jobs = {
  song: [on14, "#newsong", book], me: [on14, ".sheet input:not([type=radio])", room("マイページ")], talk: [on14, "textarea", room("ご意見")], login: [on14, "input[type=password]", room("ログイン")], word: [{ at: wordAt, best: wordAt }, ".word input", (p) => enter(p)],
  yt: [on14, "#ytq", async (p) => { await book(p); await p.locator("#newsong").fill("試験の曲"); await p.getByRole("button", { name: "書いて歌う" }).click(); await sleep(p, 500); await p.getByRole("button", { name: /^YouTube/ }).click(); }],
  story: [{ at: 0, best: 0, name: "" }, ".story input", async (p) => { await enter(p); for (let k = 0; k < 40 && !(await p.locator(".rpg.story").count()); k++) { const q = p.getByRole("button", { name: /飛ばす|スキップ|進む/ }).first(); if (await q.count()) await q.click().catch(() => {}); await sleep(p, 300); } await p.getByRole("button", { name: "場面を飛ばす" }).click(); await sleep(p, 500); await p.locator(".story .scene").click(); }],
};
const list = [[390, 760, 330], [360, 640, 300]].flatMap((z) => Object.keys(jobs).filter((n) => !process.env.ONLY || process.env.ONLY.split(" ").includes(n)).map((n) => [z, n]));
await Promise.all([0, 1, 2].map(async () => { while (list.length) {
  const [[w, h, k], n] = list.shift(), [save, q, go] = jobs[n], c = await browser.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block", locale: "ja-JP", hasTouch: true }), p = await c.newPage(), tag = `${w}x${h} ${n}`; p.setDefaultTimeout(15000); plain(p); p.on("pageerror", (e) => bad.push(`${tag} ${e}`));
  try {
    await p.route("**/api/youtube*", (r) => r.fulfill({ json: { enabled: true } })); await p.route("**/api/auth/**", (r) => r.fulfill({ json: { user: null } })); await p.addInitScript((s) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpgPhones ??= "0"; localStorage.rpg ??= JSON.stringify({ v: 4, name: "ソラ", hero: "hero_m", asked: 1, clues: [], ...s }); }, save);
    await p.goto(BASE + "/app/"); await go(p); const i = p.locator(q).first(); await i.waitFor(); await i.scrollIntoViewIfNeeded(); await i.click(); await sleep(p, 300);
    const wide = () => i.evaluate((e) => Math.round(e.getBoundingClientRect().width)), before = await wide(); await p.setViewportSize({ width: w, height: h - k }); await sleep(p, 600); if (SHOT) await p.screenshot({ path: `${SHOT}/${w}-${n}.png` });
    const o = await i.evaluate((e) => { const r = e.getBoundingClientRect(), m = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return [document.activeElement === e ? "" : "焦点が外れた", r.top < 0 || r.bottom > innerHeight ? `画面の外 ${Math.round(r.top)}〜${Math.round(r.bottom)}/${innerHeight}` : "", m && (m === e || e.contains(m) || m.contains(e)) ? "" : "隠れている"].filter(Boolean).join(" "); }), after = await wide();
    if (o) bad.push(`${tag} ${o}`); if (Math.abs(after - before) > 2) bad.push(`${tag} 並びが変わった ${before} → ${after}`);
    await p.setViewportSize({ width: w, height: h }); await sleep(p, 300); assert.equal(await p.evaluate(() => "typing" in document.documentElement.dataset), false, "キーボードがしまわれたら、もとの決まりに戻る");
    await i.evaluate((e) => e.blur()); await sleep(p, 900); await p.setViewportSize({ width: 740, height: 360 }); await sleep(p, 300); assert.equal(await p.evaluate(() => [...document.styleSheets].some((s) => [...s.cssRules].some((r) => r.media && /^(not )?all$/.test(r.media.mediaText)))), false, "止めたままの決まりがない");
  } catch (e) { bad.push(`${tag} ${e.message.slice(0, 160)}`); } await c.close();
} })); await browser.close();
assert.deepEqual(bad, [], "文字を打つ間、欄が見えていて、並びも変わらない"); console.log("typing ui: ok");
