// node freescore.ui.test.js（サーバー起動後）: YouTube画面の採点（簡易・タブ共有）を仮想マイクで確認
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { login } from "./tests/login.js";
// 埋め込みプレーヤーの代役: 本物と同じ形のメッセージ（listening → infoDelivery）で再生時刻を返す
const PLAYER = `<body style='margin:0;height:100vh;background:linear-gradient(135deg,#fff,#ffd84a,#7fe3ff)'><script>
let on = false, base = 0, at = 0, to;
const now = () => base + (on ? (performance.now() - at) / 1000 : 0);
const tell = () => to && to.postMessage(JSON.stringify({ event: "infoDelivery", info: { currentTime: now(), playerState: on ? 1 : 2, playbackRate: 1 } }), "*");
addEventListener("message", (e) => { const m = JSON.parse(e.data); to = e.source;
  if (m.func === "playVideo" && !on) { at = performance.now(); on = true; }
  if (m.func === "pauseVideo") { base = 0; on = false; }
  tell(); });
setInterval(tell, 250);
</script>`;
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/opt/pw-browsers/chromium",
  args: ["--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + (process.env.SING_WAV || "/tmp/sing.wav"), "--use-fake-ui-for-media-stream", "--auto-accept-this-tab-capture", "--autoplay-policy=no-user-gesture-required"],
});
try {
  const page = await browser.newPage({ permissions: ["microphone"], serviceWorkers: "block", viewport: { width: +(process.env.W || 1280), height: +(process.env.H || 720) } });
  // この試験環境ではタブの実キャプチャができないため、伴奏（Cメジャー和音）を流すタブ共有に置き換える
  await page.addInitScript(() => {
    navigator.mediaDevices.getDisplayMedia = async () => {
      const c = new AudioContext(), d = c.createMediaStreamDestination(), g = c.createGain();
      g.gain.value = 0.2; g.connect(d);
      for (const f of [130.81, 261.63, 329.63, 392]) { const o = c.createOscillator(); o.frequency.value = f; o.connect(g); o.start(); }
      const v = document.createElement("canvas").captureStream(1).getVideoTracks()[0];
      return new MediaStream([...d.stream.getAudioTracks(), v]);
    };
  });
  // 動画の代わりに明るい画面を出す（明るい映像の上でも音程が読めるかを画像で確かめるため）
  await page.route("https://www.youtube-nocookie.com/**", (r) => r.fulfill({ contentType: "text/html", body: PLAYER }));
  await page.goto(process.env.BASE || "http://localhost:3000");
  await login(page);
  await page.locator(".video-link").click();
  await page.locator("#yt-query").fill("https://youtu.be/M7lc1UVf-VE");
  await page.locator(".yt form button").click();
  // 1) 簡易採点
  await page.getByText("採点スタート").click();
  await page.getByRole("heading", { name: "採点中" }).waitFor();
  await page.waitForTimeout(3000);
  await page.getByRole("button", { name: "歌い終わった", exact: true }).click();
  await page.getByRole("heading", { name: "採点結果" }).waitFor();
  const msg = await page.locator(".voice").innerText();
  assert(/10秒未満|点/.test(msg), msg);
  // 2) タブの音（ページ内で鳴らした和音）と合わせる
  await page.getByLabel(/伴奏とのキー合わせ採点/).check();
  await page.getByText("採点スタート").click();
  await page.getByRole("heading", { name: "採点中" }).waitFor({ timeout: 8000 });
  await page.waitForTimeout(13000);
  // 歌唱画面: バーの描画とコンボ表示
  await page.locator(".yt-sing canvas:not(.fx)").waitFor();
  assert(/PERFECT|GREAT|GOOD/.test(await page.locator(".yt-sing .k-status").innerText()));
  await page.screenshot({ path: "screenshot-ytsing.png" });
  // 規約: プレーヤーは 200px 四方以上で画面内にあり、手前に何も重ならない（どの点を押してもプレーヤーに届く）
  const covered = await page.evaluate(() => {
    const el = document.querySelector(".yt-stage iframe"),
      b = el.getBoundingClientRect();
    if (b.width < 200 || b.height < 200 || b.top < 0 || b.left < 0 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) return JSON.stringify(b);
    for (let i = 1; i < 12; i++)
      for (let j = 1; j < 12; j++) {
        const top = document.elementFromPoint(b.left + (b.width * i) / 12, b.top + (b.height * j) / 12);
        if (top !== el) return top?.className || top?.tagName;
      }
    const c = document.querySelector(".yt-sing canvas:not(.fx)").getBoundingClientRect();
    return c.top < b.bottom - 1 && c.left < b.right - 1 ? "lane is under the player" : c.height < 100 ? "lane too small" : null;
  });
  assert.equal(covered, null);
  const live = await page.locator(".voice").innerText();
  console.log(live.split("\n").filter((l) => /調和|時間|揺れ/.test(l)).join(" / "));
  await page.getByRole("button", { name: "歌い終わった", exact: true }).click();
  await page.getByRole("heading", { name: "採点結果" }).waitFor();
  // 発表演出: 数え上げが止まると順位の言葉と詳細が出る
  await page.locator(".reveal.landed .reveal-rank").waitFor({ timeout: 6000 });
  await page.waitForTimeout(900);
  const out = await page.locator(".voice").innerText();
  console.log(out.split("\n").slice(0, 12).join(" | "));
  assert(!/伴奏の音が届いていません/.test(live), "tab audio reached");
  assert(/キー合わせ採点（推定キー/.test(out) && /伴奏との調和/.test(out), "key mode result");
  await page.screenshot({ path: "screenshot-ytscore.png", fullPage: false });
  // 3) 今の歌をお手本にして、もう一度: 普通の歌唱と同じバーが流れ、一致率が出る
  await page.getByRole("button", { name: "今の歌をお手本にする" }).click();
  await page.getByText(/前に歌った自分の声/).waitFor();
  await page.getByLabel(/伴奏とのキー合わせ採点/).uncheck();
  await page.getByText("採点スタート").click();
  await page.getByText("流れてくるバーの高さに").waitFor({ state: "attached", timeout: 8000 });
  await page.waitForTimeout(12000);
  await page.screenshot({ path: "screenshot-ytguide.png" });
  await page.getByRole("button", { name: "歌い終わった", exact: true }).click();
  await page.locator(".reveal.landed .reveal-rank").waitFor({ timeout: 9000 });
  const guided = await page.getByText(/との一致/).innerText();
  console.log(guided);
  assert(/\d+%/.test(guided));
  console.log("YouTube free scoring UI OK");
} finally {
  await browser.close();
}
