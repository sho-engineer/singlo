// 小さい画面で、なぞ解き・数える場面・歌本・推理・道場の稽古が一画面に収まり、押す所が隠れていないこと
//   BASE=http://localhost:3000 [SIZES="320x568 844x390"] [SHOT=dir] node rpg/fit.ui.test.js
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { big, enter, plain } from "./check.js";
import { STEPS, CLUES } from "./story.js";
const BASE = process.env.BASE || "http://localhost:3000", SHOT = process.env.SHOT, SIZES = (process.env.SIZES || "320x568 360x640 390x664 412x730 568x320 667x331 667x375 780x300 740x360 814x370 844x390 1280x720").split(" ");
if (SHOT) mkdirSync(SHOT, { recursive: true });
const steps = STEPS.map((s, at) => ({ s, at })).filter(({ s }) => ["puzzle", "count", "hum", "book", "dojo", "guess"].includes(s.type));
const wrong = () => {
  const out = new Set(), W = innerWidth, H = innerHeight, box = (e) => { const r = e.getBoundingClientRect(); return r.width > 2 && r.height > 2 && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ? r : null; };
  const x = document.querySelector(".rpg .close"), xr = x && box(x);
  for (const e of document.querySelectorAll(".rpg *")) {
    if (e.closest("svg, canvas, .actor, .backdrop")) continue;
    const r = box(e); if (!r) continue;
    const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.data.replace(/\u200b/g, "").trim()), name = e.textContent.slice(0, 12) || e.className || e.tagName;
    if ((own || e.matches("button, input, li, i")) && (r.right > W + 1 || r.left < -1)) out.add("画面の横にはみ出す: " + name);
    if (own && e.clientWidth && e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).display !== "inline") out.add("字がはみ出す: " + name);
    if (own && xr && !x.contains(e)) { const g = document.createRange(); g.selectNodeContents(e); for (const q of g.getClientRects()) if (q.width > 2 && q.right > xr.left + 4 && q.left < xr.right - 4 && q.bottom > xr.top + 4 && q.top < xr.bottom - 4) out.add("×に重なる: " + name); }
  }
  for (const e of document.querySelectorAll(".rpg :is(.slip, .sheet, .beats, .rounds, .lock, .program, .lips)")) if (box(e) && e.scrollWidth > e.clientWidth + 1) out.add("箱が横にはみ出す: " + e.className);
  const go = [...document.querySelectorAll(".rpg .go")].map(box).filter(Boolean); if (go.length && !go.some((r) => r.top >= 0 && r.bottom <= H + 1)) out.add("大きなボタンが画面の外");
  const look = [...document.querySelectorAll(".looks button")].map((e) => e.offsetTop); if (look.some((y) => Math.abs(y - look[0]) > 2)) out.add("調べる所が1行に並んでいない");
  const lesson = document.querySelector(".sheet.lesson"), kids = lesson ? [...lesson.children].map((e) => [e, box(e)]).filter(([, r]) => r) : [];
  for (const [i, [e, a]] of kids.entries()) for (const [f, b] of kids.slice(i + 1)) if (Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3) out.add(`重なる: ${e.className || e.tagName} と ${f.className || f.tagName}`);
  return [...out];
};
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] }), jobs = SIZES.flatMap((size) => steps.map((x) => ({ size, ...x }))), bad = [];
await Promise.all([0, 1].map(async () => {
  while (jobs.length) {
    const { size, s, at } = jobs.shift(), [width, height] = size.split("x").map(Number), ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: "block", locale: "ja-JP", hasTouch: true, permissions: ["microphone"] }); await big(ctx); const page = await ctx.newPage(); plain(page);
    const see = async (tag = "") => { await page.waitForTimeout(500); if (SHOT) await page.screenshot({ path: `${SHOT}/${size}-${s.id}${tag}.png` }); bad.push(...(await page.evaluate(wrong)).map((m) => `${size} ${s.id}${tag} ${m}`)); };
    await page.addInitScript(([at, clues]) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpgPhones = "0"; localStorage.rpgPoll = "1"; localStorage.rpg ??= JSON.stringify({ v: 4, name: "ミナト", hero: "hero_f", at, best: at, xp: 300, coin: 10, asked: 1, clues }); }, [at, Object.keys(CLUES).slice(0, 6)]);
    await page.goto(BASE + "/app/"); await enter(page); await page.locator({ puzzle: ".puzzle", count: ".counting", hum: ".rpg:not(.menu):not(.title)", book: ".booklet", dojo: ".lesson", guess: ".letterbox" }[s.type]).first().waitFor(); await page.waitForTimeout(700); await see();
    if (s.type === "puzzle") for (let k = 0; k < s.look.length + 2; k++) { // 手がかりとヒントを順に開いても、その文と次に押す所が見えている
      await page.locator(k < s.look.length ? ".looks button" : ".hint button").nth(k < s.look.length ? k : 0).click(); await page.waitForTimeout(700);
      const off = await page.evaluate((q) => [q, ".hint button"].filter((x) => { const r = document.querySelector(x).getBoundingClientRect(); return r.top < -1 || r.bottom > innerHeight + 1; }), k < s.look.length ? ".seen" : ".hint p:last-of-type"); if (off.length) bad.push(`${size} ${s.id} ${k + 1}つめを開くと画面の外: ${off}`);
    }
    if (s.kind === "crowd") { // どの席も、まん中を押せる（前の列の人にかくれていない）
      const off = await page.locator(".seat").evaluateAll((l) => l.filter((e) => { e.scrollIntoView({ block: "center", behavior: "instant" }); const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !e.contains(t) || Math.min(r.width, r.height) < 28; }).length); if (off) bad.push(`${size} ${s.id} 押しにくい席 ${off}`);
    }
    if (s.kind === "word") { const i = page.locator(".word input"); await i.fill("あ".repeat(s.answer[0].length)); if (await i.evaluate((e) => e.scrollWidth > e.clientWidth)) bad.push(`${size} ${s.id} 答えが欄に入りきらない`); }
    if (s.type === "count") { await page.getByRole("button", { name: "手で叩く" }).click(); await page.waitForTimeout(2200); await see("-run"); }
    if (s.type === "dojo") { await page.getByRole("button", { name: "稽古をはじめる" }).click(); await page.locator(".verdict").waitFor({ timeout: 40000 }); await see("-end"); }
    await ctx.close();
  }
}));
await browser.close();
assert.deepEqual(bad, [], "小さい画面で、切れたり重なったりしない");
console.log("fit ui: ok", SIZES.join(" "));
