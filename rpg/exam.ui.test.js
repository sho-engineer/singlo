// 昇級審査・昇段審査: 呼ばれる → 歌う → 届かなければ受け直し → 2つ（黒帯は3つ）届けば帯が変わる。画面の収まりも見る
//   BASE=http://localhost:3000 [SIZES="320x568 844x390"] [SHOT=dir] node rpg/exam.ui.test.js
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { chromium } from "playwright-core";
import { big, fakeMic, enter } from "./check.js";
import { LESSONS, modelSec, lessonOf, listenSec } from "./core.js";
const BASE = process.env.BASE || "http://localhost:3000", SHOT = process.env.SHOT, SIZES = (process.env.SIZES || "320x568 360x640 390x844 568x320 667x375 844x390 768x1024 1280x720").split(" ");
if (SHOT) mkdirSync(SHOT, { recursive: true });
const wrong = () => {
  const out = [], W = innerWidth, H = innerHeight, box = (e) => e.getBoundingClientRect();
  if (document.documentElement.scrollWidth > W || [...document.querySelectorAll(".won, .exams, .stamps, .acts, .belts")].some((e) => e.scrollWidth > e.clientWidth + 1)) out.push("横にはみ出す");
  for (const e of document.querySelectorAll(".dojo :is(h1, h2, p, li, b, small, button)")) { const r = box(e); if (r.width && (r.left < -1 || r.right > W + 1)) out.push("画面の外: " + e.textContent.slice(0, 12)); }
  for (const go of document.querySelectorAll(".beltup .go, .lesson .acts button")) if (box(go).bottom > H + 1 || box(go).top < 0) out.push("ボタンが画面の外: " + go.textContent);
  const obi = document.querySelector(".beltup .obi svg"), won = document.querySelector(".beltup .won small"); if (obi && Math.min(box(obi).right, box(won).right) > Math.max(box(obi).left, box(won).left) && box(obi).bottom > box(won).top + 2) out.push("帯が文字にかかる");
  const kids = [...(document.querySelector(".sheet.lesson, .won") || { children: [] }).children].filter((e) => box(e).height); for (const [i, a] of kids.entries()) for (const b of kids.slice(i + 1)) { const p = box(a), q = box(b); if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3) out.push(`重なる: ${a.className || a.tagName} と ${b.className || b.tagName}`); }
  return out;
};
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
const full = Object.fromEntries(LESSONS.map((l) => [l.id, 3])), name = Object.fromEntries(LESSONS.map((l) => [l.name, l.id]));
async function open(size, stars, belt, hero) {
  const [width, height] = size.split("x").map(Number), c = await browser.newContext({ viewport: { width, height }, locale: "ja-JP", serviceWorkers: "block", permissions: ["microphone"] }); await big(c);
  const p = await c.newPage(); p.on("pageerror", (e) => { throw e; }); await p.addInitScript(fakeMic);
  await p.addInitScript(([stars, belt, hero]) => { sessionStorage.rpgMaker = 1; localStorage.rpgAgreed = "2026-12-25"; localStorage.rpg ??= JSON.stringify({ v: 4, name: "ミナト", hero, at: 8, best: 8, xp: 200, stars, belt, won: { b1: true }, clues: ["clock"], items: belt ? ["mic0", "wear0", "wear2"] : ["mic0", "wear0"], equip: { mic: "mic0", wear: "wear0" } }); }, [stars, belt, hero]);
  await p.goto(BASE + "/app/"); await enter(p, "コブシ道場"); await p.locator(".belts").waitFor();
  const see = async (tag) => { await p.waitForTimeout(350); if (SHOT) await p.screenshot({ path: `${SHOT}/${size}-${tag}.png` }); assert.deepEqual(await p.evaluate(wrong), [], `${size} ${tag}`); };
  return { c, p, see, held: () => p.evaluate(() => JSON.parse(localStorage.rpg).belt) };
}
const press = (p, n) => p.getByRole("button", { name: n }).click();
// 次に出る稽古に合う声を作って歌う。off = 外す高さ（半音）
async function sing(p, off = 0) {
  const l = lessonOf(name[(await p.locator(".lesson h1").innerText()).replace(/\u200b/g, "").trim()]), n = +(await p.evaluate(() => localStorage.rpgVoice || 1)) && 55, t = 0.1 + modelSec(l) + 0.3 + 1.8;
  await p.evaluate((v) => { window.sing = v; window.withBand = true; /* 声は、お手本の始まりに合わせて出す */ }, (l.notes || [[0, 8, 0]]).map(([a, d, q]) => [t + a + 0.02, d, n + q + off])); await p.getByRole("button", { name: /^(もう一度|歌う)$/ }).click(); return l;
}
const verdict = (p, l) => p.locator(".verdict").waitFor({ timeout: (listenSec(l, 2) + modelSec(l) + 8) * 1000 });
async function rise(size, hero) { // 白帯 → 黄帯（一音を合わせる の一段と二段）
  const { c, p, see, held } = await open(size, { one: 3 }, 0, hero);
  assert.equal(await p.locator(".belts .here b").innerText(), "白帯"); await see("1-list"); assert(await p.locator(".belts .go").evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.offsetHeight < 84), size + " 審査のボタンが折れる"); await press(p, "黄帯の審査を受ける");
  assert.equal(await p.locator(".exams li").count(), 2); await see("2-hello"); await press(p, "審査をはじめる"); await see("3-ready");
  let l = await sing(p, 3.4); await verdict(p, l); await p.getByRole("heading", { name: /もう一歩/ }).waitFor(); await see("4-miss"); assert.equal(await held(), 0, "届かなければ、帯はそのまま");
  await press(p, "受け直す"); await press(p, "審査をはじめる");
  l = await sing(p); await p.getByText("あなたの番").waitFor({ timeout: 9000 }); await see("5-sing"); await verdict(p, l); await p.getByRole("heading", { name: /^合格/ }).waitFor(); await see("6-ok"); assert.equal(await held(), 0, "1つだけでは、まだ上がらない");
  await press(p, "次の稽古へ"); assert.equal(await p.locator(".verdict").count(), 0); l = await sing(p); await verdict(p, l); await p.getByRole("heading", { name: /^合格/ }).waitFor(); await press(p, "帯を受けとる");
  await p.locator(".beltup").waitFor(); assert.equal(await held(), 1); await p.waitForTimeout(2600); await see("7-belt"); assert.equal(await p.locator(".gift").count(), 0, "帯の場面に、知らせを重ねない"); await press(p, "道場へもどる");
  assert.equal(await p.locator(".belts .here b").innerText(), "黄帯"); assert.equal(await p.getByRole("button", { name: /審査を受ける/ }).count(), 0); await p.locator(".gift").waitFor(); await see("8-after"); await c.close();
}
async function black(size) { // 昇段審査は3つ。途中でやめても、帯はそのまま
  const { c, p, see, held } = await open(size, full, 3, "hero_f"); await press(p, "黒帯の審査を受ける"); await p.getByRole("heading", { name: "昇段審査" }).waitFor();
  assert.equal(await p.locator(".exams li").count(), 3); await see("b1-hello"); await press(p, "審査をはじめる"); const l = await sing(p); await verdict(p, l); await p.getByRole("heading", { name: /^合格/ }).waitFor(); await press(p, "次の稽古へ");
  assert.match(await p.locator(".lesson h1").innerText(), /のばす/); await see("b2-long"); await p.evaluate(() => { window.sing = []; }); await press(p, "歌う"); await verdict(p, lessonOf("long")); await p.getByRole("heading", { name: "測定不能" }).waitFor(); await see("b3-none"); await press(p, /^やめる$/); assert.equal(await held(), 3); await c.close();
}
const jobs = SIZES.flatMap((s, i) => [() => rise(s, i % 2 ? "hero_m" : "hero_f"), ...(i % 3 ? [] : [() => black(s)])]);
await Promise.all([0, 1].map(async () => { while (jobs.length) await jobs.shift()(); }));
await browser.close(); console.log("exam ui: ok " + SIZES.join(" "));
