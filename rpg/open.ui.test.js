// node rpg/open.ui.test.js（サーバー起動後）: J-POPなど、自分の歌で戦う画面。歌声は合成、YouTubeのプレーヤーと検索は代役
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { clear, laps, lapWatch, plain } from "./check.js";
const W = +(process.env.W || 1280), H = +(process.env.H || 720), SHOT = process.env.SHOT, ID = "M7lc1UVf-VE";
const API = `window.YT = { Player: class { constructor(el, o) { this.o = o; this.t = 0; this.log = []; const f = document.createElement("iframe"); f.src = "https://www.youtube-nocookie.com/embed/" + o.videoId; el.replaceWith(f); this.f = f; window.yt = this; setTimeout(() => { o.events.onReady({}); if (o.videoId === "blockedXXXX") o.events.onError({ data: 150 }); }, 50); }
  getDuration() { return 240; } getCurrentTime() { return this.on ? this.t + (performance.now() - this.at) / 1000 : this.t; } seekTo(t) { this.t = t; this.at = performance.now(); } mute() { this.m = 1; this.log.push("mute"); } unMute() { this.m = 0; this.log.push("unmute"); } isMuted() { return !!this.m; }
  playVideo() { if (this.on) return; setTimeout(() => { this.on = 1; this.at = performance.now(); this.o.events.onStateChange({ data: 1 }); }, 400); } pauseVideo() { if (this.on) this.t = this.getCurrentTime(); this.on = 0; this.o.events.onStateChange({ data: 2 }); } destroy() { this.f.remove(); } } }; onYouTubeIframeAPIReady();`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, serviceWorkers: "block", hasTouch: W < 900 }), errors = [], sent = [], asked = [], spots = []; plain(page);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.route("https://www.youtube.com/iframe_api", (r) => r.fulfill({ contentType: "text/javascript", body: API }));
  await page.route("https://www.youtube-nocookie.com/**", (r) => r.fulfill({ contentType: "text/html", body: "<body style='margin:0;height:100vh;background:linear-gradient(135deg,#fff,#ffd84a,#7fe3ff)'>代役の動画" }));
  await page.route("**/api/youtube*", (r) => { const q = new URL(r.request().url()).searchParams.get("q"); if (q) asked.push(q); return r.fulfill({ json: q ? [{ id: ID, title: "試験の曲 カラオケ", channel: "試験", image: "/rpg/port.webp" }, { id: "blockedXXXX", title: "埋め込み不可の曲", channel: "試験", image: "/rpg/night.webp" }] : { enabled: true } }); });
  await page.route("**/api/spot*", (r) => { const q = r.request(); if (q.method() === "GET") return r.fulfill({ json: {} }); spots.push(q.postDataJSON()); return r.fulfill({ status: 204 }); });
  await page.route("**/api/listen", (r) => {
    if (r.request().method() === "GET") return r.fulfill({ json: { enabled: true, provider: "試験用AI" } });
    sent.push(r.request().postDataBuffer());
    return r.fulfill({ json: { heard: true, verdict: "again", title: "夜明け前の声", loved: "のばした音の終わりが、そっと消えるところ。", wish: "もう少しゆっくりした歌も。" } });
  });
  await page.addInitScript(lapWatch);
  await page.addInitScript(() => {
    localStorage.rpgAgreed = "2026-12-25"; localStorage.rpg ??= JSON.stringify({ v: 2, name: "ソラ", hero: "hero_f", at: 5, best: 5 });
    navigator.mediaDevices.getUserMedia = async () => {
      const c = new AudioContext(), out = c.createMediaStreamDestination(), o = c.createOscillator(), g = c.createGain();
      await c.resume();
      o.type = "triangle"; g.gain.value = window.room || 0; o.connect(g).connect(out); o.start();
      const t0 = c.currentTime;
      for (const [a, len, p] of window.sing || []) { o.frequency.setValueAtTime(440 * 2 ** ((p - 69) / 12), t0 + a); g.gain.setValueAtTime(0.3, t0 + a); g.gain.setValueAtTime(window.room || 0, t0 + a + len); }
      return out.stream;
    };
  });
  const shot = (n) => SHOT && page.screenshot({ path: `${SHOT}-${n}.png` }), button = (name, exact = true) => page.getByRole("button", { name, exact }), press = (name) => button(name).click();
  const fits = async (n) => assert(await page.evaluate(() => [...document.querySelectorAll(".rpg, .arena .slip, .leaf, .singing")].every((e) => e.scrollWidth <= e.clientWidth + 1 || getComputedStyle(e).overflowX === "hidden")), "横にはみ出さない: " + n) || assert.equal(await clear(page), "", n);
  const set = (o) => page.evaluate((x) => Object.assign(window, x), o), read = (k = "rpg") => page.evaluate((k) => JSON.parse(localStorage[k] || "null"), k);
  await page.goto((process.env.BASE || "http://localhost:3000") + "/app/#rpg");
  // 1) 曲名を書く。題と歌手名の手がかりは出るが、決めるのは本人
  await button(/好きな曲で/).click();
  await page.getByText("J-POP", { exact: true }).or(page.locator(".jpop h3")).first().waitFor();
  await page.locator("#newsong").fill("試験の曲"); await press("書いて歌う"); // 一覧にない歌の色は、たずねずに、歌ってから決まる
  assert.equal(await page.locator(".fighting .songname").innerText(), "試験の曲");
  await shot("open-setup"); await fits("setup");
  // 2) 伴奏が大きすぎる → 測定不能
  await button(/ほかの音/).click(); await set({ room: 0.3, sing: [] }); await press("歌う");
  await page.getByRole("heading", { name: "まだ歌わないで" }).waitFor();
  await page.getByRole("heading", { name: "測定不能" }).waitFor({ timeout: 15000 });
  await shot("open-loud"); await press("やめる");
  // 3) 歌わずに終える → 報酬も記録もない
  await set({ room: 0, sing: [] }); await press("歌う");
  await page.getByText("声を待っています").waitFor({ timeout: 15000 }); await page.waitForTimeout(2500); await press("歌い終わった");
  await page.getByRole("heading", { name: "声を測れませんでした" }).waitFor();
  const s0 = await read(); assert(!s0.xp && !s0.open?.length && (await read("rpgSongs"))[0].n === 0, "無音では報酬も記録もない");
  await press("もう一度歌う");
  // 4) YouTube: 検索 → 埋め込み不可の案内 → 共有リンクで開く → サビの始まりを決める
  await button(/^YouTube/).click(); assert.equal(await page.locator("#ytq").inputValue(), "試験の曲", "書いた曲名が、検索のことばになる");
  await page.getByText("埋め込み不可の曲").waitFor(); assert.deepEqual(asked, ["試験の曲"], "YouTubeを押すと、書いた曲名で1回だけ探す");
  await shot("yt-search"); await fits("search");
  await button(/埋め込み不可の曲/).click(); await page.getByText("再生が許可されていません").waitFor();
  assert.equal(await button("歌う").count(), 0); await button("ほかの音で歌う").waitFor();
  await press("別の動画にする"); await page.locator("#ytq").fill("https://youtu.be/" + ID); await press("開く"); await page.locator(".yt-box iframe").waitFor();
  await button(/^サビだけ/).click(); await page.locator(".sabiat b", { hasText: "1:00" }).waitFor(); // 印がなくても、見当をつけて、近くから流れる（長さは、鳴りはじめてから分かる）
  assert.equal(await button(/秒進める|ここがサビ/).count(), 0, "自分で合わせに行くボタンはない");
  await page.locator(".sabiat summary").click(); const at = page.getByLabel("サビの始まり"); await at.fill("17"); await at.press("ArrowRight"); await page.locator(".sabiat b", { hasText: "0:18" }).waitFor(); await page.waitForTimeout(600); assert(await page.evaluate(() => window.yt.getCurrentTime() >= 18), "直すと、そこから流れる");
  await shot("yt-setup"); await fits("yt");
  // 規約: プレーヤーは200px以上で画面に収まり、歌っている間も上に何も重ならない
  const covered = () => page.evaluate(() => {
    const el = document.querySelector(".yt-box iframe"), b = el.getBoundingClientRect();
    if (b.width < 200 || b.height < 200 || b.top < 0 || b.left < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) return JSON.stringify(b);
    for (let i = 1; i < 12; i++) for (let j = 1; j < 12; j++) { const t = document.elementFromPoint(b.left + (b.width * i) / 12, b.top + (b.height * j) / 12); if (t !== el) return t?.className || t?.tagName; }
    return null;
  });
  const wail = []; for (let i = 0, t = 7.3; i < 220; i++) { wail.push([t, 0.44, [57, 60, 62, 64, 62, 60, 59, 57][i % 8]]); t += i % 8 === 7 ? 1 : 0.5; }
  await set({ sing: wail }); await press("歌う"); await page.getByRole("heading", { name: "まだ歌わないで" }).waitFor(); assert.equal(await covered(), null);
  await page.locator(".voicelane").waitFor({ timeout: 15000 }); assert.equal(await covered(), null);
  assert.deepEqual(spots, [{ v: ID, at: 18 }], "サビの場所は、動画の番号と秒だけを送る"); assert(await page.evaluate(() => Math.abs(window.yt.getCurrentTime() - 12) < 4), "サビの少し前から始まる");
  await page.locator(".until").waitFor({ timeout: 9000 }); await page.locator(".sabicut").waitFor({ timeout: 20000 }); await shot("yt-sabi");
  // 伴奏が消えるのは数秒だけ。終わったら、必ず音をもどす
  await page.getByText("歌いつづけて").waitFor({ timeout: 25000 }); assert.deepEqual(await page.evaluate(() => window.yt.log), ["mute"]); assert.equal(await covered(), null); await page.waitForTimeout(600); await shot("yt-hush");
  await page.locator(".strike.big").waitFor({ timeout: 9000 }); assert.deepEqual(await page.evaluate(() => window.yt.log), ["mute", "unmute"]);
  await fits("fight");
  const lane = await page.locator(".lanefoot button").last().boundingBox();
  assert(lane.y + lane.height <= H + 1 && lane.x + lane.width <= W + 1, "操作が画面に収まる");
  await page.waitForTimeout(5000); await shot("yt-fight"); await press("歌い終わった");
  await page.locator(".result .sungcard").waitFor({ timeout: 9000 });
  assert(!(await page.evaluate(() => window.yt.on)) && !(await page.evaluate(() => window.yt.m)), "終わったら動画も止まり、消音も残らない");
  await page.waitForTimeout(400); await shot("yt-result"); await fits("result");
  assert(!/\d点/.test(await page.locator(".result").innerText()), "点数を出さない");
  await page.getByText("次に歌うときのバーにしました").waitFor();
  // 5) AIの感想: 同意するまで、声を送らない
  assert.equal(sent.length, 0);
  await press("いちばん心地よかったところ"); await page.waitForFunction(() => document.querySelector(".listener audio").duration > 1);
  await press("AIに聴いてもらう"); assert(await button("送って聴いてもらう").isDisabled());
  await page.getByLabel("18歳以上").check(); await press("送って聴いてもらう"); await page.getByText("「夜明け前の声」").waitFor();
  const wav = sent[0], peak = Array.from({ length: (wav.length - 44) >> 1 }, (_, i) => Math.abs(wav.readInt16LE(44 + i * 2))).reduce((a, b) => Math.max(a, b), 0);
  assert(sent.length === 1 && wav.toString("latin1", 0, 4) === "RIFF" && wav.length <= 1e6 && peak > 1000, "30秒以内の、音の入った録音 " + wav.length + " " + peak);
  await page.locator(".listener blockquote").scrollIntoViewIfNeeded(); await shot("yt-ai"); await fits("ai");
  const s = await read(), [book] = await read("rpgSongs");
  assert(s.xp > 0 && s.xp <= 150 && s.open.length === 1 && s.open[0].name === "試験の曲" && s.open[0].feel >= 0 && !("total" in s.open[0]), JSON.stringify([s.xp, s.open]));
  assert(!s.log?.length, "正解のメロディで測った記録とは混ぜない");
  assert(!JSON.stringify(s).includes("M7lc1UVf") && book.video === ID && ["fire", "wind", "water"].includes(book.hue) && book.n === 1 && book.keep >= 1, "動画の番号は、歌本だけに残す " + JSON.stringify(book));
  // 6) 2回目は、前に歌った自分の声がバーになる
  await press("もう一度歌う"); await page.getByText("前に歌った声から作ったバーが出ます。").waitFor(); await shot("yt-again");
  // 7) サビの場所がわからない動画: 歌いながら、サビで一度押すだけ。次からは、そこへ飛ぶ
  await page.evaluate(() => { const l = JSON.parse(localStorage.rpgSongs); l[0].hook = null; l[0].end = null; localStorage.rpgSongs = JSON.stringify(l); }); await press("曲をえらび直す"); await page.locator(".songs .song", { hasText: "試験の曲" }).click();
  await button(/^サビだけ/).click(); await page.locator(".sabiat b", { hasText: "0:56" }).waitFor(); await press("歌う"); await button("ここからサビ").waitFor({ timeout: 15000 }); await page.waitForTimeout(4200); await shot("yt-mark"); await press("ここからサビ"); await page.locator(".finishcut").waitFor(); await shot("yt-finish");
  const hook = (await read("rpgSongs"))[0].hook; assert(hook > 31 && hook < 45 && spots.length === 2 && spots[1].at === hook, "押した所を覚える " + hook);
  await page.waitForTimeout(1500); await press("戦いをやめる"); await button(/好きな曲で/).click();
  await page.locator(".song", { hasText: "試験の曲" }).waitFor(); assert.match(await page.locator(".song", { hasText: "試験の曲" }).innerText(), /(燃える|はずむ|泣ける)歌[\s\S]*YouTube[\s\S]*サビ 0:[34]/); await shot("book");
  await press("やめる"); await page.locator(".rpg.title, .town").first().waitFor();
  assert.equal(await laps(page), "", "歌っている間、文字が重ならない");
  assert.deepEqual(errors, []);
  console.log("open ui: ok", W + "x" + H);
} catch (e) { if (SHOT) await browser.contexts()[0]?.pages()[0]?.screenshot({ path: SHOT + "-fail.png" }).catch(() => {}); throw e; } finally { await browser.close(); }
