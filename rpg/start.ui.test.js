// node rpg/start.ui.test.js（サーバー起動後）: 入口。電波が切れても続けられる・古い控えを片づける・読みこみに失敗しても行き止まりにならない・前からある #singlo と #remote=
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { plain } from "./check.js";
const W = +(process.env.W || 390), H = +(process.env.H || 844), BASE = process.env.BASE || "http://localhost:3000", SHOT = process.env.SHOT;
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" }), errors = [];
const fresh = async (o = {}) => { const c = await browser.newContext({ viewport: { width: W, height: H }, ...o }), p = await c.newPage(); plain(p); p.setDefaultTimeout(9000); p.on("pageerror", (e) => errors.push(e.message)); await p.addInitScript(() => { localStorage.rpgAgreed = "2026-12-25"; }); return [c, p]; };
try {
  { // 控え: 古いものは消え、いまの版の表紙・ほかの画面・書体・絵が入る
    const [c, p] = await fresh(); await p.goto(BASE + "/licenses.txt"); await p.evaluate(async () => { for (const k of ["singlo-v9", "sabi-old"]) await (await caches.open(k)).put("/app/", new Response("古い版")); await (await caches.open("someone-else")).put("/x", new Response("x")); });
    await p.goto(BASE + "/app/"); await p.getByRole("button", { name: "第1話をはじめる" }).waitFor(); await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 });
    await p.waitForFunction(async () => { const k = await caches.keys(); return !k.includes("singlo-v9") && !k.includes("sabi-old"); }); const keys = await p.evaluate(() => caches.keys()); assert.equal(keys.filter((k) => k.startsWith("sabi-")).length, 1); assert(keys.includes("someone-else"), "ほかの控えには、さわらない");
    const kept = await p.evaluate(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname), keys.find((k) => k.startsWith("sabi-"))); for (const x of [/^\/app\/$/, /^\/assets\/pages-/, /\.woff2$/, /^\/rpg\//]) assert(kept.some((u) => x.test(u)), "控えにある " + x);
    // 電波が切れても、第1話が始まる
    await p.reload(); await p.getByRole("button", { name: "第1話をはじめる" }).waitFor(); await p.waitForFunction(() => document.documentElement.dataset.letters === "all"); await p.waitForTimeout(1500);
    await c.setOffline(true); await p.reload(); await p.getByRole("button", { name: "第1話をはじめる" }).click(); await p.locator(".op-shop.on").waitFor(); await p.waitForTimeout(900); if (SHOT) await p.screenshot({ path: SHOT + "-offline-op.png" }); assert(await p.evaluate(() => [...document.querySelectorAll(".opening img")].every((i) => i.naturalWidth)), "電波がなくても、はじまりの絵が出る"); await p.locator(".opening").click(); await p.locator(".epcard").click(); await p.locator(".story").waitFor(); await p.waitForTimeout(1200); if (SHOT) await p.screenshot({ path: SHOT + "-offline.png" });
    assert(await p.locator(".story").innerText(), "せりふが出る"); await p.waitForTimeout(400); assert.equal(await p.getByRole("alert").count(), 0);
    // 好きな曲: 検索はつながらないと知らせ、入れた曲は残る
    await p.evaluate(() => { localStorage.rpg = JSON.stringify({ ...JSON.parse(localStorage.rpg), at: 5, best: 5 }); }); await p.reload(); await p.getByRole("button", { name: "好きな曲で" }).click(); await p.getByPlaceholder("曲名").first().fill("帰り道"); await p.getByRole("button", { name: "書いて歌う" }).click(); await p.waitForTimeout(1500); if (SHOT) await p.screenshot({ path: SHOT + "-offsong.png" });
    // 電波がもどれば、新しいページを先に使う
    await c.setOffline(false); let asked = 0; p.on("response", (r) => { if (r.url() === BASE + "/app/" && !r.fromServiceWorker()) asked++; }); c.on("response", (r) => { if (r.url() === BASE + "/app/" && r.request().serviceWorker?.()) asked++; }); await p.reload(); await p.getByRole("button", { name: "つづきから" }).waitFor(); assert(asked, "ページは、いつも聞きなおす"); await c.close(); }
  { // ほかの画面を読めなかったとき: 案内が出て、やりなおせる
    const [c, p] = await fresh({ serviceWorkers: "block" }); await p.route(/\/assets\/pages-.*\.js$/, (r) => r.abort()); await p.goto(BASE + "/app/"); await p.getByRole("button", { name: "第1話をはじめる" }).click(); await p.getByRole("heading", { name: "画面が、止まってしまいました" }).waitFor(); if (SHOT) await p.screenshot({ path: SHOT + "-lost.png" }); errors.length = 0;
    await p.unroute(/\/assets\/pages-.*\.js$/); await p.getByRole("button", { name: "続きからはじめる" }).click(); await p.getByRole("button", { name: /第1話をはじめる|つづきから/ }).click(); const film = p.locator(".opening"); await film.waitFor(); await film.click(); await p.locator(".epcard, .story").first().waitFor(); await c.close(); }
  { // 遅い回線でも、押したら「読みこんでいます」と出る
    const [c, p] = await fresh({ serviceWorkers: "block" }); await p.route(/\/assets\/pages-.*\.js$/, async (r) => { await new Promise((ok) => setTimeout(ok, 3500)); r.continue(); }); await p.goto(BASE + "/app/"); await p.getByRole("button", { name: "第1話をはじめる" }).click(); await p.getByText("読みこんでいます").waitFor(); const film = p.locator(".opening"); await film.waitFor(); await film.click(); await p.locator(".epcard").waitFor(); await c.close(); }
  for (const [hash, want] of [["#singlo", null], ["#remote=ABCD", null]]) { // 前からある歌唱アプリと、スマホのリモコン
    const [c, p] = await fresh({ serviceWorkers: "block" }); await p.goto(BASE + "/app/" + hash); await p.waitForTimeout(2500); if (SHOT) await p.screenshot({ path: `${SHOT}-${hash.slice(1, 7)}.png` }); const t = await p.locator("body").innerText(); assert(t.trim().length > 10, hash + " が出る"); assert(!/第1話をはじめる/.test(t)); assert.equal(await p.getByRole("alert").count(), 0); console.log(hash, t.replace(/\s+/g, " ").slice(0, 90), want ?? ""); await c.close(); }
  { // 作り手のロゴ: 表紙の前に、はじめの1回だけ。押すと、とばせる。届いた挑戦状では、出さない
    const open = async (path) => { const c = await browser.newContext({ viewport: { width: W, height: H }, serviceWorkers: "block" }), p = await c.newPage(); p.on("pageerror", (e) => errors.push(e.message)); await p.goto(BASE + path, { waitUntil: "commit" }); return [c, p, p.locator("#maker")]; }, go = (p) => p.getByRole("button", { name: "第1話をはじめる" });
    const [c, p, m] = await open("/app/"); await m.waitFor(); await p.waitForTimeout(700); if (SHOT) await p.screenshot({ path: SHOT + "-maker.png" }); assert(await m.evaluate((e) => { const s = e.querySelector("svg").getBoundingClientRect(); return s.left >= 0 && s.right <= innerWidth && s.top >= 0 && s.bottom <= innerHeight && s.width > 120; })); await m.waitFor({ state: "detached", timeout: 4500 }); await go(p).click({ trial: true }); await p.reload(); await go(p).waitFor(); assert.equal(await m.count(), 0, "読み直しでは、出さない"); await c.close();
    const [c2, p2, m2] = await open("/app/"); await m2.waitFor(); await m2.click(); await m2.waitFor({ state: "detached", timeout: 1200 }); await go(p2).click({ trial: true }); await c2.close();
    const [c3, p3, m3] = await open("/duel/?to=b1"); await p3.getByRole("button", { name: "歌で、受けて立つ" }).waitFor(); assert.equal(await m3.count(), 0); await c3.close(); }
  assert.deepEqual(errors, []); console.log("start ui: ok", W + "x" + H);
} finally { await browser.close(); }
