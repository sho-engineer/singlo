import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { yin, score, hz } from "./sound.js";
import { songs } from "./music.js";
for (let sr of [44100, 48000])
  for (let p of [45, 57, 69, 70, 81]) {
    let buf = Float32Array.from(
      { length: 2048 },
      (_, i) => 0.2 * Math.sin((i * 2 * Math.PI * hz(p)) / sr),
    );
    assert(Math.abs(yin(buf, sr).pitch - p) < 0.05);
    assert(!yin(buf.fill(0), sr).pitch);
    assert(
      !yin(
        buf.map(() => Math.random() - 0.5),
        sr,
      ).pitch,
    );
  }
for (const track of songs.slice(8)) {
  assert.equal(track.chords.length * 2, track.end);
  let t = 4;
  for (const n of track.notes) {
    assert(Number.isFinite(n.p));
    assert.equal(n.t, t);
    t += n.len;
  }
  assert.equal(t, track.end - 4);
}
let s = songs[0],
  points = (e, lag = 0) =>
    score(
      s.notes.flatMap((n) =>
        Array.from({ length: 10 }, (_, i) => ({
          n,
          t: n.t + (i * n.len) / 10 + lag,
          e,
          rms: 0.1 + i * 0.01,
        })),
      ),
      s,
    ).total;
assert(
  points(0) > points(100) && points(0) > points(0, 0.2) && points(NaN) === 0,
);
console.log("DSP OK");
let browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/chromium",
  args: ["--no-sandbox", "--use-fake-device-for-media-stream"],
});
try {
  let p = await browser.newPage({ permissions: ["microphone"] });
  p.setDefaultTimeout(7500);
  p.on("pageerror", (e) => console.log(e));
  await p.goto("http://localhost:3000/app/#singlo");
  let click = (t) => p.getByText(t, { exact: true }).first().click();
  for (let [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [768, 1024],
    [1366, 900],
    [1920, 1080],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(180);
    if (width === 1366 || width === 390)
      await p.screenshot({ path: "../" + width + ".png" });
    assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  for (const song of songs.slice(8)) {
    await p.locator(".cover").getByText(song.title,{exact:true}).first().click();
    await click("伴奏のみ再生");
    await p.locator("canvas:not(.fx)").waitFor();
    await p.waitForTimeout(170);
    assert(
      await p.locator("canvas:not(.fx)").evaluate((c) =>
        c
          .getContext("2d")
          .getImageData(0, 0, c.width, c.height)
          .data.some((v, i) => i % 4 === 0 && v > 150),
      ),
    );
    await click("終了");
    await p.locator(".close").click();
  }
  console.log("10 public-domain songs OK");
  await click("今すぐ歌う");
  await click("伴奏のみ再生");
  await p.waitForTimeout(400);
  await p.locator(".controls .primary").click();
  await p.locator(".controls .primary").click();
  await click("終了");
  await click("もう一度");
  await click("録音して歌う");
  await p.waitForTimeout(3100);
  await click("終了");
  await p.locator("[role=dialog] audio").waitFor();
  await p.locator("[role=dialog] audio").evaluate((a) => a.play());
  console.log("UI OK");
  await p.locator("[role=dialog] summary").first().click();
  await p.getByRole("dialog").getByText("元の録音を読み込む").click();
  await p.getByRole("dialog").getByText("編集を試聴").click();
  await p.locator('a[download="vocal.wav"]').waitFor();
  p.on("dialog", (d) => d.accept());
  await p
    .locator("[role=dialog] audio")
    .first()
    .evaluate((a) => a.pause());
  await p.locator("[role=dialog] audio + a + button").click();
  await p.locator("audio").first().waitFor({ state: "detached" });
  await p.locator(".close").click();
  await p.locator(".search input").fill("Amazing");
  assert((await p.locator(".cover").count()) === 1);
  await p.locator(".cover").click();
  await click("伴奏のみ再生");
  await p.locator(".controls button").first().click();
  for (let el of await p.locator(".panel input").all())
    await el.press("ArrowRight");
  await click("閉じる");
  await click("終了");
  await p.locator(".close").click();
  await p.locator("aside .n8").click();
  await p.locator("input[type=checkbox]").first().uncheck();await p.locator("input[type=checkbox]").first().check();
  for (let i = 0; i < 5; i++) await p.locator("select").last().selectOption(String(i));
  await p.locator("aside .n0").click();
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await p.waitForFunction(async () => { for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (/\/assets\/main-.*js$/.test(r.url)) return true; }); // 前からあるアプリの控えができるまで
  await p.context().setOffline(true);
  await p.reload();
  await p.locator(".hero-live").waitFor();
  console.log("delete search sliders dark languages offline OK");
} finally {
  await browser.close();
}
