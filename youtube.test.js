import assert from "node:assert/strict";
import { login } from "./tests/login.js";
import { chromium } from "playwright-core";
import { videoId, summarize, deviation } from "./youtube.js";
const id = "M7lc1UVf-VE";
for (const url of [
  "https://music.youtube.com/watch?v=" + id + "&list=example",
  "https://www.youtube.com/watch?v=" + id,
  "https://youtu.be/" + id + "?si=x",
  "https://youtube.com/shorts/" + id,
])
  assert.equal(videoId(url), id);
for (const url of [
  "javascript:alert(1)",
  "https://youtube.com.invalid/watch?v=" + id,
  "https://music.youtube.com/playlist?list=abc",
  "https://youtu.be/no",
])
  assert.equal(videoId(url), "");
assert.equal(deviation(Array(10).fill(60)), 0);
assert.equal(deviation([60, 61]), null);
assert.deepEqual(summarize(Array(30).fill(62)), [62, 62]);
console.log("URL and pitch checks passed");
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/opt/pw-browsers/chromium",
  args: ["--no-sandbox", "--use-fake-device-for-media-stream"],
});
try {
  const page = await browser.newPage({
    permissions: ["microphone"],
    serviceWorkers: "block",
  });
  page.setDefaultTimeout(6000);
  await page.addInitScript(() => {
    const get = navigator.mediaDevices.getUserMedia.bind(
      navigator.mediaDevices,
    );
    navigator.mediaDevices.getUserMedia = async (opts) =>
      (window.testStream = await get(opts));
  });
  await page.goto("http://localhost:3000");
  await login(page);
  assert.equal(
    (await (await page.request.get("http://localhost:3000/api/youtube")).json())
      .enabled,
    false,
  );
  await page.locator(".video-link").click();
  const input = page.locator("#yt-query");
  await input.fill("https://music.youtube.com/watch?v=" + id + "&si=example");
  await page.locator(".yt form button").click();
  assert.equal(
    await page.locator("iframe").getAttribute("src"),
    "https://www.youtube-nocookie.com/embed/" + id + "?playsinline=1&enablejsapi=1&origin=" + encodeURIComponent(new URL(page.url()).origin),
  );
  for (const width of [320, 390, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    assert(await page.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  await page.getByText("採点スタート").click();
  await page.getByRole("heading", { name: "採点中" }).waitFor();
  await page.waitForTimeout(1300);
  console.log(
    "embed frame:",
    page.frames()[1]?.url(),
    (
      await page
        .frames()[1]
        ?.locator("body")
        .innerText({ timeout: 1500 })
        .catch(() => "")
    )?.slice(0, 160),
  );
  if(process.env.TEST_PLAYBACK){
    const player=page.frames()[1]
    await page.locator("iframe").click()
    await page.waitForTimeout(15000)
    console.log("player status",await player.locator("body").innerText().then(t=>t.slice(0,420)))
    console.log("time",await player.locator(".ytp-time-current").first().textContent({timeout:1500}).catch(()=>"not available"))
  }
  // 歌唱画面は動画の上に重なるので、画面の「歌い終わった」で終えるとマイクが止まる
  await page.getByRole("button", { name: "歌い終わった", exact: true }).click();
  await page.waitForFunction(() => window.testStream.active === false);
  await page.getByText("動画を閉じる").click();
  assert.equal(await page.locator("iframe").count(), 0);
  console.log("embed URL, responsive layout and mic release passed");
} finally {
  await browser.close();
}
