// node rpg/open.ui.test.js（サーバー起動後）: 外の音・YouTubeで戦う画面。歌声は合成、YouTubeのプレーヤーと検索は代役
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const W = +(process.env.W || 1280), H = +(process.env.H || 720), SHOT = process.env.SHOT;
const API = `window.YT = { Player: class { constructor(el, o) { this.o = o; const f = document.createElement("iframe"); f.src = "https://www.youtube-nocookie.com/embed/" + o.videoId; el.replaceWith(f); this.f = f; window.yt = this; setTimeout(() => { o.events.onReady({}); if (o.videoId === "blockedXXXX") o.events.onError({ data: 150 }); }, 50); }
  playVideo() { this.on = 1; setTimeout(() => this.o.events.onStateChange({ data: 1 }), 600); } pauseVideo() { this.on = 0; this.o.events.onStateChange({ data: 2 }); } destroy() { this.f.remove(); } } }; onYouTubeIframeAPIReady();`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, serviceWorkers: "block", hasTouch: W < 900 }), errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route("https://www.youtube.com/iframe_api", (r) => r.fulfill({ contentType: "text/javascript", body: API }));
  await page.route("https://www.youtube-nocookie.com/**", (r) => r.fulfill({ contentType: "text/html", body: "<body style='margin:0;height:100vh;background:linear-gradient(135deg,#fff,#ffd84a,#7fe3ff)'>代役の動画" }));
  await page.route("**/api/youtube*", (r) => r.fulfill({ json: r.request().url().includes("q=") ? [{ id: "M7lc1UVf-VE", title: "試験の曲 カラオケ", channel: "試験", image: "/rpg/port.webp" }, { id: "blockedXXXX", title: "埋め込み不可の曲", channel: "試験", image: "/rpg/night.webp" }] : { enabled: true } }));
  const sent = [];
  await page.route("**/api/listen", (r) => {
    if (r.request().method() === "GET") return r.fulfill({ json: { enabled: true, provider: "試験用AI" } });
    sent.push(r.request().postDataBuffer());
    return r.fulfill({ json: { heard: true, verdict: "again", title: "夜明け前の声", loved: "のばした音の終わりが、そっと消えるところ。", wish: "もう少しゆっくりした歌も。" } });
  });
  await page.addInitScript(() => {
    localStorage.rpg ??= JSON.stringify({ v: 2, name: "ソラ", hero: "hero_f", at: 5, best: 5 });
    navigator.mediaDevices.getUserMedia = async () => {
      const c = new AudioContext(), out = c.createMediaStreamDestination(), o = c.createOscillator(), g = c.createGain();
      await c.resume();
      o.type = "triangle"; g.gain.value = window.room || 0; o.connect(g).connect(out); o.start();
      const t0 = c.currentTime;
      for (const [a, len, p] of window.sing || []) { o.frequency.setValueAtTime(440 * 2 ** ((p - 69) / 12), t0 + a); g.gain.setValueAtTime(0.3, t0 + a); g.gain.setValueAtTime(window.room || 0, t0 + a + len); }
      return out.stream;
    };
  });
  const shot = (n) => SHOT && page.screenshot({ path: `${SHOT}-${n}.png` });
  const fits = async (n) => assert(await page.evaluate(() => [...document.querySelectorAll(".rpg.choosing, .sheet, .arena .slip, .singing")].every((e) => e.scrollWidth <= e.clientWidth + 1)), "横にはみ出さない: " + n);
  const melody = (from, times) => Array.from({ length: times }, (_, k) => [55, 57, 59, 62, 60].map((p, i) => [from + k * 3.6 + i * 0.45, i === 4 ? 1.1 : 0.44, p])).flat();
  const set = (o) => page.evaluate((x) => Object.assign(window, x), o);
  const save = () => page.evaluate(() => JSON.parse(localStorage.rpg));
  await page.goto((process.env.BASE || "http://localhost:3000") + "/app/#rpg");
  await page.getByRole("button", { name: "好きな曲で戦う" }).click();
  await shot("open-setup0");
  // 1) 伴奏が大きすぎる → 測定不能
  await page.getByRole("button", { name: /外の音/ }).click();
  await shot("open-setup");
  await fits("setup");
  await set({ room: 0.3, sing: [] });
  await page.getByRole("button", { name: "戦いをはじめる" }).click();
  await page.getByRole("heading", { name: "まだ歌わないで" }).waitFor();
  await page.getByRole("heading", { name: "測定不能" }).waitFor({ timeout: 15000 });
  await shot("open-loud");
  await page.getByRole("button", { name: "やめる", exact: true }).click();
  // 2) 歌わずに終える → 報酬も記録もない
  await set({ room: 0, sing: [] });
  await page.getByRole("button", { name: "戦いをはじめる" }).click();
  await page.getByText("声を待っています").waitFor({ timeout: 15000 });
  await page.waitForTimeout(2500);
  await page.getByRole("button", { name: "歌い終わった" }).click();
  await page.getByRole("heading", { name: "声を測れませんでした" }).waitFor();
  const s0 = await save();
  assert(!s0.xp && !s0.open?.length, "無音では報酬も記録もない");
  await page.getByRole("button", { name: "もう一度" }).click();
  // 3) YouTube: 検索 → 埋め込み不可の案内 → 別の動画 → 戦う
  await page.getByRole("button", { name: /YouTube/ }).first().click();
  await page.getByLabel(/曲名、または/).fill("試験の曲");
  await page.getByRole("button", { name: "検索", exact: true }).click();
  await page.getByText("埋め込み不可の曲").waitFor();
  await shot("yt-search");
  await fits("search");
  await page.getByRole("button", { name: /埋め込み不可の曲/ }).click();
  await page.getByText("再生が許可されていません").waitFor();
  assert(await page.getByRole("button", { name: "戦いをはじめる" }).isDisabled());
  await page.getByRole("button", { name: "別の動画にする" }).click();
  await page.getByLabel(/曲名、または/).fill("https://youtu.be/M7lc1UVf-VE");
  await page.getByRole("button", { name: "開く" }).click();
  await page.locator(".yt-box iframe").waitFor();
  await page.getByLabel(/曲名（記録用/).fill("試験の曲");
  await shot("yt-setup");
  await set({ sing: melody(8, 7) });
  await page.getByRole("button", { name: "戦いをはじめる" }).click();
  await page.getByRole("heading", { name: "まだ歌わないで" }).waitFor();
  // 規約: プレーヤーは200px以上で画面に収まり、戦闘中も上に何も重ならない
  const covered = () => page.evaluate(() => {
    const el = document.querySelector(".yt-box iframe"), b = el.getBoundingClientRect();
    if (b.width < 200 || b.height < 200 || b.top < 0 || b.left < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) return JSON.stringify(b);
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const t = document.elementFromPoint(b.left + (b.width * i) / 12, b.top + (b.height * j) / 12); if (t !== el) return t?.className || t?.tagName; }
    return null;
  });
  assert.equal(await covered(), null);
  await page.locator(".strike").waitFor({ timeout: 25000 });
  await shot("yt-hit");
  assert.equal(await covered(), null);
  await fits("fight");
  const lane = await page.locator(".lanefoot button").boundingBox();
  assert(lane.y + lane.height <= H && lane.x + lane.width <= W, "操作が画面に収まる");
  await page.waitForTimeout(16000);
  await shot("yt-fight");
  await page.getByRole("button", { name: "歌い終わった" }).click();
  await page.getByRole("heading", { name: /体 祓った/ }).waitFor();
  assert.equal(await page.evaluate(() => window.yt.on), 0, "終わったら動画も止まる");
  await shot("yt-result");
  await fits("result");
  assert(!/\d点/.test(await page.locator(".result").innerText()), "点数を出さない");
  assert.equal(sent.length, 0, "同意するまで声を送らない");
  await page.getByRole("button", { name: "いちばん心地よかったところ" }).click();
  await page.waitForFunction(() => document.querySelector(".listener audio").duration > 1);
  await page.getByRole("button", { name: "AIに聴いてもらう" }).click();
  assert(await page.getByRole("button", { name: "送って聴いてもらう" }).isDisabled());
  await page.getByLabel(/18歳以上/).check();
  await page.getByRole("button", { name: "送って聴いてもらう" }).click();
  await page.getByText("「夜明け前の声」").waitFor();
  const wav = sent[0], peak = Array.from({ length: (wav.length - 44) >> 1 }, (_, i) => Math.abs(wav.readInt16LE(44 + i * 2))).reduce((a, b) => Math.max(a, b), 0);
  assert(sent.length === 1 && wav.toString("latin1", 0, 4) === "RIFF" && wav.length <= 1e6 && peak > 1000, "30秒以内の、音の入った録音 " + wav.length + " " + peak);
  await page.locator(".listener blockquote").scrollIntoViewIfNeeded();
  await shot("yt-ai");
  await fits("ai");
  console.log((await page.locator(".result").innerText()).split("\n").filter(Boolean).slice(0, 9).join(" "));
  const s = await save();
  assert(s.xp > 0 && s.xp <= 150 && s.open.length === 1 && s.open[0].name === "試験の曲" && s.open[0].feel >= 1 && !("total" in s.open[0]));
  assert(!s.log?.length, "正解のメロディで測った記録とは混ぜない");
  assert(!JSON.stringify(s).includes("M7lc1UVf"), "動画の情報は保存しない");
  await page.getByRole("button", { name: "おわる" }).click();
  await page.locator(".poster, .place").first().waitFor();
  assert.deepEqual(errors, []);
  console.log("open ui: ok", W + "x" + H);
} finally {
  await browser.close();
}
