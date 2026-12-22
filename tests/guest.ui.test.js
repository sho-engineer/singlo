// node tests/guest.ui.test.js（ビルドとサーバー起動後）: 初回画面 → 登録せずに試す → 対象外の曲 → 登録 → 選んだ曲へ戻る
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { songs } from "../music.js";
import { GUEST_DEFAULTS } from "../accessdefs.js";
import { sungWav } from "./sung.js";
const BASE = process.env.BASE || "http://localhost:3000",
  SHOTS = process.env.SHOTS;
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/opt/pw-browsers/chromium",
  args: ["--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + sungWav(), "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
});
const errors = [];
const c = await browser.newContext({ permissions: ["microphone"], serviceWorkers: "block", viewport: { width: 390, height: 844 } });
const p = await c.newPage();
p.setDefaultTimeout(15000);
p.on("pageerror", (e) => errors.push(e.message));
const shot = (n) => SHOTS && p.screenshot({ path: SHOTS + "/" + n + ".png" });
async function openSong(s) {
  await p.locator(".n2:visible").first().click();
  await p.locator("button:visible", { has: p.getByText(s.title, { exact: true }) }).first().click();
  await p.getByRole("button", { name: "マイクで歌う" }).waitFor();
}
const user = "g" + Date.now().toString(36).slice(-8);
try {
  await p.goto(BASE);
  for (const n of ["ログイン", "新規登録", "登録せずに試す"]) await p.getByRole("button", { name: n, exact: true }).waitFor();
  await shot("welcome");
  await p.getByRole("button", { name: "登録せずに試す" }).click();
  await p.locator(".welcome").waitFor({ state: "detached" });
  console.log("  · welcome -> trial");
  // 指定曲をひと通り歌う（最短の指定曲ではなく、仮想マイクの歌と同じ きらきら星）
  await openSong(songs[0]);
  await shot("song-guest");
  await p.getByRole("button", { name: "マイクで歌う" }).click();
  await p.getByRole("dialog").getByText("お試し中", { exact: false }).waitFor({ timeout: 120000 });
  await shot("result");
  assert.equal(await p.evaluate(() => JSON.parse(sessionStorage.guestHistory || "[]").length), 1);
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.history || "[]").length), 0);
  await p.getByRole("dialog").getByText("詳細採点", { exact: false }).waitFor();
  console.log("  · guest sang; result is temporary; detail locked");
  await p.getByLabel("閉じる").click();
  // 対象外の曲: 歌えない・試聴はできる・ログインへ進める
  const allowed = Object.values(GUEST_DEFAULTS.categories).flat();
  const target = songs.find((s) => !allowed.includes("s:" + s.id));
  await openSong(target);
  assert(await p.getByRole("button", { name: "マイクで歌う" }).isDisabled());
  await p.locator("[role=dialog] select").first().selectOption("2");
  await shot("song-locked");
  await p.getByRole("dialog").getByRole("button", { name: /ログインすると利用可能/ }).click();
  await p.getByRole("tab", { name: "新規登録" }).click();
  await shot("signup");
  await p.getByLabel(/引き継ぐ/).check();
  const form = p.locator("form").filter({ has: p.locator("input[type=password]") });
  await form.locator("input:not([type=checkbox])").first().fill(user);
  await form.locator("input[type=password]").fill("password123");
  await form.locator("button[type=submit], button.primary").first().click();
  // 登録後: 選んでいた曲とキーに戻り、歌える
  await p.getByRole("dialog").getByRole("heading", { name: target.title }).waitFor({ timeout: 20000 });
  await shot("returned");
  assert(await p.getByRole("button", { name: "マイクで歌う" }).isEnabled());
  assert.equal(await p.locator("[role=dialog] select").first().inputValue(), "2");
  await p.waitForTimeout(1500);
  const mine = await p.evaluate(() => fetch("/api/v1/scores/mine").then((r) => r.json()));
  console.log("  · guest score", mine.scores[0]?.total);
  assert.equal(mine.scores.length, 1, "carried over with consent");
  assert.equal(mine.scores[0].visibility, "private");
  assert.equal(await p.evaluate(() => JSON.parse(localStorage.history).length), 1);
  const me = await p.evaluate(() => fetch("/api/v1/me").then((r) => r.json()));
  assert.equal(me.me.needsConsent, false);
  await p.getByRole("button", { name: "マイクで歌う" }).click();
  await p.locator(".veil").waitFor({ state: "detached" });
  await p.waitForTimeout(1500);
  await shot("singing");
  console.log("  · signup returned to the chosen song and key, carried over the result, and can sing it");
  assert.deepEqual(errors, []);
  console.log("guest UI OK");
} catch (e) {
  await p.screenshot({ path: (SHOTS || ".") + "/fail.png" });
  throw e;
} finally {
  if (errors.length) console.log("page errors", errors);
  if (!process.env.KEEP) await browser.close();
}
