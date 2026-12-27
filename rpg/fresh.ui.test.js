// node rpg/fresh.ui.test.js（サーバー起動後）: 開いたままのタブ。戻ったときに新しい版が出ていたら読み直す。話の途中や、同じ版では読み直さない
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { plain } from "./check.js";
import { names, same } from "./fresh.js";
const BASE = process.env.BASE || "http://localhost:3000", errors = [];
assert.deepEqual(names('<script src="/assets/app-a1.js"></script><link href="/assets/app-b2.css"><link href="/assets/yuji-c.woff2">'), ["/assets/app-a1.js", "/assets/app-b2.css"]);
assert(same(["a", "b"], (x) => "ab".includes(x)) && !same(["a", "c"], (x) => "ab".includes(x)) && same([], () => false), "部品が全部そろっていれば同じ版");
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
const open = async () => {
  const c = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", locale: "ja-JP" }), p = await c.newPage(), v = { next: false, asks: 0, loads: 0 }; plain(p); p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpg ??= JSON.stringify({ v: 4, name: "ミナト", hero: "hero_f", at: 8, best: 8, xp: 200, won: { b1: true }, clues: ["clock"], items: [] }); const now = Date.now; window.skip = 0; Date.now = () => now() + window.skip; let s = "visible"; Object.defineProperty(document, "visibilityState", { get: () => s }); window.see = (x) => { s = x; document.dispatchEvent(new Event("visibilitychange")); }; });
  await p.route("**/app/", async (r) => { if (r.request().resourceType() === "document") { v.loads++; return r.continue(); } v.asks++; const got = await r.fetch(), t = await got.text(); return r.fulfill({ response: got, body: v.next ? t.replace(/\/assets\/app-[\w-]+\.js/, "/assets/app-next.js") : t }); });
  await p.goto(BASE + "/app/"); await p.locator(".rpg.title").waitFor(); await p.waitForTimeout(500);
  return [p, v, async (sec) => { await p.evaluate((n) => { window.see("hidden"); window.skip += n * 1000; window.see("visible"); }, sec); await p.waitForTimeout(1200); }];
};
{ const [p, v, back] = await open(); await back(5); assert.equal(v.asks, 0, "すぐ戻ったときは、たずねない"); await back(120); assert.deepEqual([v.asks, v.loads], [1, 1], "同じ版なら、読み直さない");
  v.next = true; await back(120); await p.locator(".rpg.title").waitFor(); assert.equal(v.loads, 2, "表紙にいて新しい版が出ていたら、読み直す"); await back(120); assert.equal(v.loads, 2, "同じ版のための読み直しは1回だけ"); await p.context().close(); }
{ const [p, v, back] = await open(); await p.getByRole("button", { name: /はじめる/ }).first().click(); await p.locator(".rpg.menu").waitFor(); v.next = true; await back(120); await p.locator(".rpg.title").waitFor(); assert.equal(v.loads, 2, "えらぶ画面でも読み直す"); await p.context().close(); }
{ const [p, v, back] = await open(); await p.getByRole("button", { name: /はじめる/ }).first().click(); await p.locator(".menu form .go").click(); await p.locator(".rpg.story, .rpg.town, .rpg.choose, .rpg.puzzle").first().waitFor(); v.next = true; await back(120); await p.waitForTimeout(2500); assert.equal(v.loads, 1, "遊んでいる途中では読み直さない");
  await p.evaluate(() => { const d = document.createElement("div"); d.className = "rpg title"; document.body.append(d); }); await p.waitForTimeout(2200); assert.equal(v.loads, 2, "表紙に戻ったら読み直す"); await p.context().close(); }
await browser.close(); assert.deepEqual(errors, []); console.log("fresh ui: ok");
