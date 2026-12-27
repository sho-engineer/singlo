// node rpg/back.ui.test.js（サーバー起動後）: スマホの「戻る」と Esc、歌の途中で画面を離れたとき・マイクが切れたとき。W・H で大きさ、SHOT で写真
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { enter, fakeMic, goSing, menu, plain } from "./check.js";
const W = +(process.env.W || 390), H = +(process.env.H || 844), BASE = process.env.BASE || "http://localhost:3000", SHOT = process.env.SHOT, ID = "M7lc1UVf-VE";
const API = `window.YT = { Player: class { constructor(el, o) { this.o = o; this.t = 0; this.log = []; const f = document.createElement("iframe"); f.src = "https://www.youtube-nocookie.com/embed/" + o.videoId; el.replaceWith(f); this.f = f; window.yt = this; setTimeout(() => { o.events.onReady({}); if (o.videoId === "blockedXXXX") o.events.onError({ data: 150 }); }, 50); }
  getDuration() { return 240; } getCurrentTime() { return this.on ? this.t + (performance.now() - this.at) / 1000 : this.t; } seekTo(t) { this.t = t; this.at = performance.now(); } mute() { this.m = 1; this.log.push("mute"); } unMute() { this.m = 0; this.log.push("unmute"); } isMuted() { return !!this.m; }
  playVideo() { if (this.on) return; setTimeout(() => { this.on = 1; this.at = performance.now(); this.o.events.onStateChange({ data: 1 }); }, 400); } pauseVideo() { if (this.on) this.t = this.getCurrentTime(); this.on = 0; this.o.events.onStateChange({ data: 2 }); } destroy() { this.f.remove(); } } }; onYouTubeIframeAPIReady();`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] }), errors = [];
const open = async (save) => {
  const c = await browser.newContext({ viewport: { width: W, height: H }, serviceWorkers: "block", locale: "ja-JP" }), p = await c.newPage(); p.setDefaultTimeout(15000); plain(p); p.on("pageerror", (e) => errors.push(String(e)));
  await p.route("https://www.youtube.com/iframe_api", (r) => r.fulfill({ contentType: "text/javascript", body: API })); await p.route("https://www.youtube-nocookie.com/**", (r) => r.fulfill({ contentType: "text/html", body: "<body style='margin:0;height:100vh;background:#345'>代役の動画" }));
  await p.route("**/api/youtube*", (r) => r.fulfill({ json: { enabled: true } })); await p.route("**/api/spot*", (r) => (r.request().method() === "GET" ? r.fulfill({ json: {} }) : r.fulfill({ status: 204 })));
  await p.addInitScript(fakeMic); await p.addInitScript(([s, id]) => {
    localStorage.rpgAgreed = "2026-12-25"; localStorage.rpgPhones ??= "0"; localStorage.rpg ??= JSON.stringify({ v: 4, name: "ソラ", hero: "hero_m", asked: 1, clues: [], ...s });
    localStorage.rpgSongs ??= JSON.stringify([{ id: "s1", title: "試験の曲", by: "だれか", hue: "wind", src: "yt", video: id, hook: 30, end: 60, n: 0, best: null, keep: 0, to: [], at: 1, length: 240 }]);
    window.sing = Array.from({ length: 200 }, (_, i) => [7.5 + i * 0.6, 0.5, [57, 60, 62, 64][i % 4]]);
    // にせの「画面を離れる」: away(true) → away(false)
    let gone = false; Object.defineProperty(document, "hidden", { configurable: true, get: () => gone }); window.away = (x) => { gone = x; document.dispatchEvent(new Event("visibilitychange")); };
  }, [save, ID]);
  await p.goto(BASE + "/privacy/"); await p.goto(BASE + "/app/"); const at = (q) => p.locator(q).first().waitFor(), back = () => p.evaluate(() => history.back()), press = (name) => p.getByRole("button", { name, exact: true }).first().click(), away = (x) => p.evaluate((x) => window.away(x), x);
  return { c, p, at, back, press, away, shot: (n) => SHOT && p.screenshot({ path: `${SHOT}-${n}.png` }) };
};
// 板とボタンが画面に収まり、動画にかからない
const tidy = (p) => p.evaluate(() => { const s = document.querySelector(".slip.halt, .slip.rest"), r = s.getBoundingClientRect(), bad = []; for (const e of [...s.querySelectorAll("h2, p, button")]) { const q = e.getBoundingClientRect(); if (q.left < 0 || q.top < 0 || q.right > innerWidth + 1 || q.bottom > innerHeight + 1 || q.top < r.top - 1 || q.bottom > r.bottom + 1) bad.push("はみ出す: " + e.textContent); if (e.matches("button") && e.scrollWidth > e.clientWidth + 1) bad.push("字があふれる: " + e.textContent); } const v = document.querySelector(".yt-box iframe")?.getBoundingClientRect(); if (v && Math.min(v.right, r.right) - Math.max(v.left, r.left) > 1 && Math.min(v.bottom, r.bottom) - Math.max(v.top, r.top) > 1) bad.push("動画に重なる"); const b = [...s.querySelectorAll("button")].map((e) => e.getBoundingClientRect()); b.forEach((x, i) => b.slice(i + 1).forEach((y) => { if (Math.min(x.right, y.right) - Math.max(x.left, y.left) > 1 && Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 1) bad.push("ボタンどうしが重なる"); })); return bad.join("、"); });
const jobs = {
  async line() { // 物語: 読んでいた行から続く（読み直し・メニューへ戻る）。ほかのタブで進んだら、その続きを使う
    const { c, p, at, press } = await open({ at: 16, best: 16 }), kept = () => p.evaluate(() => JSON.parse(localStorage.rpgLine || "null")), words = () => p.locator(".talkbox").first().innerText();
    await enter(p, "ストーリー"); await at(".rpg.story"); while ((await kept()).i < 5) { await p.locator(".story .scene").click(); await p.waitForTimeout(60); } await p.waitForTimeout(2500); const now = await words(); await p.reload(); await enter(p, "ストーリー"); await at(".rpg.story"); await p.waitForTimeout(2500); assert.equal(await words(), now, "読み直しても、同じ行から");
    await press("メニューへ戻る"); await at(".rpg.menu"); await enter(p, "ストーリー"); await at(".rpg.story"); await p.waitForTimeout(2500); assert.equal(await words(), now, "メニューへ戻っても、同じ行から"); assert.equal((await kept()).i, 5); await press("場面を飛ばす"); await p.locator(".rpg.story").waitFor({ state: "detached" }); assert.equal(await kept(), null, "読み終えたら、消す");
    const q = await c.newPage(); await q.goto(BASE + "/privacy/"); await q.evaluate(() => { const s = JSON.parse(localStorage.rpg); s.coin = 777; localStorage.rpg = JSON.stringify(s); }); await at(".rpg.title"); await p.waitForTimeout(300); await enter(p, "町を歩く"); await at(".town"); assert.equal(await p.evaluate(() => JSON.parse(localStorage.rpg).coin), 777, "ほかのタブで進んだ分を、消さない"); await c.close(); },
  async rooms() { // 部屋 → えらぶ画面 → 表紙 → ゲームの前のページ
    const { c, p, at, back, press } = await open({ at: 5, best: 5 });
    await menu(p); await press("設定"); await p.getByRole("heading", { name: "設定" }).waitFor(); await back(); await at(".rpg.menu"); await back(); await at(".rpg.title"); await back(); await p.waitForURL("**/privacy/"); await p.goForward(); await at(".rpg.title");
    await menu(p); await press("話を選ぶ"); await p.getByRole("heading", { name: "話を選ぶ" }).waitFor(); await p.keyboard.press("Escape"); await at(".rpg.menu"); await p.locator(".menu.on-story").waitFor(); await p.keyboard.press("Escape"); await at(".rpg.title"); await p.keyboard.press("Escape"); await p.waitForTimeout(300); assert.equal(await p.locator(".rpg.title").count(), 1);
    await c.close(); },
  async town() { // 町: 開いている板 → えらぶ画面。読み直しても、戻る先は残る
    const { c, p, at, back, press } = await open({ at: 5, best: 5 });
    await enter(p, "町を歩く"); await at(".town"); await p.getByRole("button", { name: "町の案内" }).click(); await p.getByRole("dialog", { name: "町の案内" }).waitFor(); await back(); await p.getByRole("dialog", { name: "町の案内" }).waitFor({ state: "detached" }); assert.equal(await p.locator(".town").count(), 1);
    await press("メニュー"); await p.getByRole("dialog", { name: "メニュー" }).waitFor(); await p.keyboard.press("Escape"); await p.getByRole("dialog", { name: "メニュー" }).waitFor({ state: "detached" });
    await p.reload(); await menu(p); await back(); await at(".rpg.title"); await c.close(); },
  async sure() { // 同意の板・保存していない変更は、戻るで閉じる／たしかめる
    const { c, p, at, back, press } = await open({ at: 5, best: 5 });
    await menu(p); await press("マイページ"); await p.getByRole("heading", { name: "マイページ" }).waitFor(); await back(); await at(".rpg.menu"); await c.close(); },
  async book() { // 伴奏のある歌: 離れたら止まり、戻っても勝手に始まらない。戻る → ひと休み → 戦いをやめる
    const { c, p, at, back, press, away, shot } = await open({ at: 5, best: 5 });
    await enter(p, "好きな曲で戦う"); await p.getByRole("tab", { name: "みんなの歌" }).click(); await p.locator(".songs .song, .names button, .song").first().click(); await at(".battle.in-ready"); await goSing(p); await at(".battle.in-sing .pause"); assert.equal(await p.getByRole("button", { name: "戦いをやめる" }).count(), 0, "歌っている間、押しまちがえてもやめない");
    await p.waitForTimeout(1500); await away(true); await away(false); await p.getByRole("dialog", { name: "ひと休み" }).waitFor(); await p.waitForTimeout(400); await shot("rest"); assert.equal(await tidy(p), ""); const pos = () => p.locator(".phrases .past, .phrases .now").count(), a = await pos(); await p.waitForTimeout(2500); assert.equal(await pos(), a, "止まったまま");
    await press("続ける"); await at(".pause"); await p.waitForTimeout(600); await back(); await p.getByRole("dialog", { name: "ひと休み" }).waitFor(); await back(); await at(".choose, .rpg.menu, .town"); await c.close(); },
  async tube() { // YouTube の歌: 離れたら、動画も敵も止まる。戻って「続ける」で、動画もいっしょに動く
    const { c, p, back, press, away, shot, at } = await open({ at: 5, best: 5 });
    await enter(p, "好きな曲で戦う"); await p.locator(".song", { hasText: "試験の曲" }).click(); await at(".in-ready"); await goSing(p); await p.getByRole("heading", { name: "まだ歌わないで" }).waitFor(); await p.waitForTimeout(500);
    await away(true); await away(false); await at(".in-ready"); assert.equal(await p.evaluate(() => !!window.yt.on), false); await shot("left"); // 測っている間に離れたら、はじめから
    await goSing(p); await at(".voicelane"); await p.waitForTimeout(3500); await away(true); await p.waitForTimeout(100); assert.equal(await p.evaluate(() => !!window.yt.on), false, "動画も止まる"); await away(false);
    await p.getByRole("alertdialog", { name: "ひと休み" }).waitFor(); await p.waitForTimeout(400); await shot("halt"); assert.equal(await tidy(p), ""); const t = await p.evaluate(() => window.yt.getCurrentTime()); await p.waitForTimeout(1500); assert.equal(await p.evaluate(() => window.yt.getCurrentTime()), t);
    await press("続ける"); await at(".voicelane"); await p.waitForFunction(() => window.yt.on); await p.waitForTimeout(800); await press("一時停止"); await p.getByRole("alertdialog").waitFor(); await p.evaluate(() => window.yt.playVideo()); await at(".voicelane"); // 動画の再生ボタンで戻ってもよい
    await p.waitForTimeout(800); await p.evaluate(() => { for (const [, d] of window.voices) d.stream.getTracks().forEach((t) => t.dispatchEvent(new Event("ended"))); }); await p.getByRole("alertdialog", { name: "マイクが切れました" }).waitFor(); await p.waitForTimeout(400); await shot("cut"); assert.equal(await tidy(p), "");
    await press("はじめから歌う"); await at(".in-ready"); await back(); await at(".choose, .rpg.menu"); await c.close(); },
  async small() { // 稽古・まねっこなど: 離れたら、聞くのをやめて、はじめに戻る
    const { c, p, press, away, at, shot } = await open({ at: 5, best: 5 });
    await enter(p, "コブシ道場"); await p.locator(".rpg.dojo button", { hasText: "一音" }).first().click(); await press("稽古をはじめる"); await p.waitForTimeout(900); await away(true); await away(false); await p.getByText("画面を離れたため、一時停止しました。").waitFor(); await p.getByRole("button", { name: "稽古をはじめる" }).waitFor(); await shot("dojo");
    assert(await p.evaluate(() => window.voices.every(([, d]) => d.stream.getTracks().every((t) => t.readyState === "ended"))), "マイクも離す"); await c.close(); },
};
const only = process.env.ONLY?.split(" ");
try { const r = await Promise.allSettled(Object.entries(jobs).filter(([k]) => !only || only.includes(k)).map(async ([k, f]) => { try { await f(); } catch (e) { e.message = k + ": " + e.message; throw e; } })), bad = r.filter((x) => x.status === "rejected"); for (const b of bad) console.log(String(b.reason?.stack || b.reason).slice(0, 900)); assert.deepEqual(errors, []); assert.equal(bad.length, 0); console.log("back ui: ok", W + "x" + H); } finally { await browser.close(); }
