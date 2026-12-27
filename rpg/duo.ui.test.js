// node rpg/duo.ui.test.js（サーバー起動後）: ふたりで歌う。バーのある歌と、自分の歌。歌声は合成（1オクターブちがう、ふたりの声）
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { clear, enter, fakeMic, laps, lapWatch, plain } from "./check.js";
import { CLASSICS } from "./songbook.js";
import { keyFor } from "./range.js";
import { partsOf } from "./duo.js";
import { pagesOf } from "../phrase.js";
const W = +(process.env.W || 1280), H = +(process.env.H || 720), SHOT = process.env.SHOT, BASE = process.env.BASE || "http://localhost:3000", HERO = process.env.HERO || "hero_m";
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] }), errors = [], all = [];
const run = async (name, f) => {
  const page = await (await browser.newContext({ locale: "ja-JP", viewport: { width: W, height: H }, serviceWorkers: "block", hasTouch: W < 900 || H < 500 })).newPage(); all.push([name, page]); plain(page); page.on("pageerror", (e) => errors.push(name + String(e)));
  await page.addInitScript(lapWatch); await page.addInitScript(fakeMic); await page.addInitScript((h) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpgPhones ??= "0"; localStorage.rpgFin = "1"; localStorage.rpg ??= JSON.stringify({ v: 4, name: "みなと", hero: h, at: 5, best: 5, xp: 300, coin: 10 }); }, HERO);
  await page.goto(BASE + "/app/#rpg");
  const x = { page, button: (n, exact = true) => page.getByRole("button", { name: n, exact }), shot: (n) => SHOT && page.screenshot({ path: `${SHOT}-${name}-${n}.png` }), read: (k = "rpg") => page.evaluate((k) => JSON.parse(localStorage[k] || "null"), k) };
  x.fits = async (n) => assert(await page.evaluate(() => [...document.querySelectorAll(".rpg, .slip, .singing, .leaf, .turn")].every((e) => e.scrollWidth <= e.clientWidth + 1 || ["hidden", "clip"].includes(getComputedStyle(e).overflowX))), name + " 横にはみ出さない: " + n) || assert.equal(await clear(page), "", name + n);
  x.turns = () => page.evaluate(() => { window.turns = []; setInterval(() => { const t = document.querySelector(".turn b")?.textContent.replace(/\u200b/g, ""), z = window.turns; if (t && z.at(-1) !== t) z.push(t); }, 60); });
  await enter(page, "好きな曲で戦う"); await page.getByRole("button", { name: /^ふたりで/ }).click(); assert.equal(await page.locator(".pals").count(), 0, "仲間のかわりに、ともだち"); await page.waitForTimeout(500); await x.shot("choose"); await x.fits("曲えらび");
  await f(x); assert.equal(await laps(page), "", name + ": 歌っている間、文字が重ならない"); await page.context().close();
};
try {
  await Promise.all([
    run("bar", async ({ page, button, shot, read, fits, turns }) => {
      await page.getByRole("tab", { name: "みんなの歌" }).click(); await page.locator(".songs .song", { hasText: "ロンドン橋" }).click();
      const q = CLASSICS.find((x) => x.title === "ロンドン橋"), qs = 60 / q.bpm, key = keyFor(q.notes, (await read()).voice), pages = pagesOf(q), who = partsOf(pages.map((p) => (p.b - p.a) * qs)); assert.deepEqual(who, [0, 1, 2, 2]);
      await page.getByText("名前が出た人が歌います。").waitFor(); await shot("ready"); await fits("歌う前");
      await page.evaluate((l) => { window.sing = l; window.withBand = true; }, q.notes.map((n) => [0.12 + n.t * qs, n.len * qs * 0.96, n.p - (who[pages.findIndex((p) => n.t >= p.a && n.t < p.b)] === 1 ? 0 : 12) + key])); await button("歌う").click(); await turns();
      await page.locator(".turn.t0").waitFor({ timeout: 15000 }); await page.waitForTimeout(2500); await shot("a"); await fits("ひとりめ"); await page.locator(".turn.t1").waitFor({ timeout: 15000 }); await page.waitForTimeout(1200); await shot("b"); await page.locator(".turn.t2").waitFor({ timeout: 15000 }); await page.waitForTimeout(1500); await shot("c");
      await page.locator(".pairup").waitFor({ timeout: 40000 }); await page.waitForTimeout(700); await shot("result"); await fits("結果");
      assert.deepEqual(await page.evaluate(() => window.turns), ["みなとの番", "ともだちの番", "ふたりで"]);
      const text = await page.locator(".result").innerText(); assert.match(text, /うた　みなと と ともだち/); assert.match(text, /つないだバトン\s*2\/2/); assert.equal((text.match(/が、よく届いた/g) || []).length, 2, "ひとりずつ、よかったところ"); assert(!/回目|はじめて/.test(text));
      const s = await read(); assert(s.xp > 300 && !s.log?.length && !s.open?.length, "ふたりの声は、本人の記録に混ぜない " + JSON.stringify([s.xp, s.log, s.open]));
    }),
    run("own", async ({ page, button, shot, read, fits, turns }) => {
      await page.locator("#newsong").fill("試験の曲"); await button("書いて歌う").click(); await page.waitForTimeout(400); await button(/ほかの音/).click(); await button(/^サビだけ/).click(); await page.waitForTimeout(400); await shot("ready"); await fits("歌う前");
      const wail = []; for (let i = 0, t = 7.4; t < 60; i++) { wail.push([t, 0.44, [57, 60, 62, 64, 62, 60, 59, 57][i % 8] + (t > 17.5 && t < 27 ? -12 : 0)]); t += i % 8 === 7 ? 1.1 : 0.5; }
      await page.evaluate((l) => { window.sing = l; }, wail); await button("歌う").click(); await turns();
      await page.locator(".turn.t0").waitFor({ timeout: 20000 }); await page.waitForTimeout(3000); await shot("a"); await fits("ひとりめ"); await page.locator(".turn.t1").waitFor({ timeout: 20000 }); await page.waitForTimeout(700); await shot("b"); await page.locator(".turn.t2").waitFor({ timeout: 20000 }); await page.waitForTimeout(900); await shot("c"); await fits("ふたりで");
      await page.waitForTimeout(6000); await button("歌い終わった").click(); await page.locator(".pairup").waitFor({ timeout: 9000 }); await page.waitForTimeout(500); await shot("result"); await fits("結果");
      assert.deepEqual(await page.evaluate(() => window.turns), ["みなとの番", "ともだちの番", "ふたりで"]);
      const text = await page.locator(".result").innerText(), s = await read(), [book] = await read("rpgSongs"); assert.match(text, /つないだバトン\s*[12]\/2/); assert(!/\d点|回目|はじめて/.test(text), text);
      assert(s.xp > 300 && !s.open?.length && book.n === 0 && book.best == null, "本人の記録に混ぜない " + JSON.stringify([s.xp, s.open, book]));
    }),
  ]);
  // YouTubeを流しながら。プレーヤーの上には、番の札も重ならない（プレーヤーと検索は代役）
  await run("yt", async ({ page, button, shot, fits }) => {
    await page.route("https://www.youtube.com/iframe_api", (r) => r.fulfill({ contentType: "text/javascript", body: `window.YT = { Player: class { constructor(el, o) { this.o = o; this.t = 0; const f = document.createElement("iframe"); f.src = "https://www.youtube-nocookie.com/embed/" + o.videoId; el.replaceWith(f); this.f = f; setTimeout(() => o.events.onReady({}), 50); }
      getDuration() { return 240; } getCurrentTime() { return this.on ? this.t + (performance.now() - this.at) / 1000 : this.t; } seekTo(t) { this.t = t; this.at = performance.now(); } mute() {} unMute() {} isMuted() { return false; }
      playVideo() { if (this.on) return; setTimeout(() => { this.on = 1; this.at = performance.now(); this.o.events.onStateChange({ data: 1 }); }, 300); } pauseVideo() { if (this.on) this.t = this.getCurrentTime(); this.on = 0; this.o.events.onStateChange({ data: 2 }); } destroy() { this.f.remove(); } } }; onYouTubeIframeAPIReady();` }));
    await page.route("https://www.youtube-nocookie.com/**", (r) => r.fulfill({ contentType: "text/html", body: "<body style='margin:0;height:100vh;background:linear-gradient(135deg,#fff,#ffd84a,#7fe3ff)'>代役の動画" }));
    await page.route("**/api/youtube*", (r) => r.fulfill({ json: new URL(r.request().url()).searchParams.get("q") ? [{ id: "M7lc1UVf-VE", title: "試験の曲 カラオケ", channel: "試験", image: "/rpg/port.webp" }] : { enabled: true } })); await page.route("**/api/spot*", (r) => r.fulfill(r.request().method() === "GET" ? { json: {} } : { status: 204 }));
    await page.locator("#newsong").fill("試験の曲"); await button("書いて歌う").click(); await page.waitForTimeout(400); await button(/^YouTube/).click(); await button(/試験の曲 カラオケ/).click(); await page.locator(".yt-box iframe").waitFor(); await page.waitForTimeout(500); await shot("ready"); await fits("歌う前");
    const wail = []; for (let i = 0, t = 7.6; t < 60; i++) { wail.push([t, 0.44, [57, 60, 62, 64, 62, 60, 59, 57][i % 8]]); t += i % 8 === 7 ? 1.1 : 0.5; }
    await page.evaluate((l) => { window.sing = l; }, wail); await button("歌う").click(); await page.locator(".turn.t0").waitFor({ timeout: 20000 });
    for (const n of [0, 1]) {
      await page.locator(".turn.t" + n).waitFor({ timeout: 24000 }); await page.waitForTimeout(1200); await shot("t" + n); await fits("番" + n);
      assert.equal(await page.evaluate(() => { const el = document.querySelector(".yt-box iframe"), b = el.getBoundingClientRect(), f = document.querySelector(".lanefoot button:last-child").getBoundingClientRect(), t = document.querySelector(".turn").getBoundingClientRect(); if (b.width < 200 || b.height < 200 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) return "プレーヤーが小さい・はみ出す"; if (f.bottom > innerHeight + 1 || f.right > innerWidth + 1) return "ボタンが画面の外"; if (t.top < b.bottom && t.bottom > b.top && t.left < b.right && t.right > b.left) return "札が重なる"; for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const x = document.elementFromPoint(b.left + (b.width * i) / 12, b.top + (b.height * j) / 12); if (x !== el) return x?.className || x?.tagName; } return ""; }), "", "プレーヤーの上には、何も重ねない");
    }
  });
  assert.deepEqual(errors, []); console.log("duo ui: ok", W + "x" + H);
} catch (e) { if (SHOT) for (const [n, p] of all) await p.screenshot({ path: `${SHOT}-${n}-fail.png` }).catch(() => {}); throw e; } finally { await browser.close(); }
