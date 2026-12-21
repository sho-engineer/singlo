// node tests/phase47.ui.test.js（サーバー起動後・ADMIN_USERS=admin1）: Phase 4〜7 の画面を実ブラウザで操作する結合テスト
// 仮想マイク（SING_WAV）・実サーバー・実 DB を使う。表示される利用者・点数はすべてこのテストで作った実データ。
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { writeMidi } from "../audio/midi.js";
import { encodeWav } from "../audio/dsp.js";
import { songs } from "../music.js";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const BASE = process.env.BASE || "http://localhost:3000";
// 仮想マイク用の歌声: きらきら星を、前奏・後奏は無音、音程は少し高め（+12¢）、のばす音にビブラートをつけて合成する
// （ガイド音そのままの完璧な音程だと「回り込み」と判定されるため、人の歌らしいずれを入れる）
function sungWav() {
  const s = songs[0],
    sr = 48000,
    beat = 60 / s.bpm,
    x = new Float32Array(Math.ceil((s.end + 2) * beat * sr));
  let seed = 3;
  for (let i = 0; i < x.length; i++) x[i] = ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 0.002;
  for (const n of s.notes) {
    const a = Math.round(n.t * beat * sr),
      b = Math.round((n.t + n.len * 0.94) * beat * sr);
    let ph = 0;
    for (let i = a; i < b; i++) {
      const t = (i - a) / sr,
        cents = 12 + (n.len >= 2 ? 30 * Math.sin(2 * Math.PI * 5.5 * Math.max(0, t - 0.25)) * Math.min(1, Math.max(0, t - 0.25) * 4) : 0);
      ph += (2 * Math.PI * 440 * 2 ** ((n.p - 69 + cents / 100) / 12)) / sr;
      const env = Math.min(1, t / 0.03, (b - i) / sr / 0.03) * (0.25 + 0.1 * Math.sin(n.t));
      x[i] += env * (Math.sin(ph) + 0.35 * Math.sin(2 * ph) + 0.15 * Math.sin(3 * ph));
    }
  }
  const file = join(tmpdir(), "singlo-e2e-sung.wav");
  writeFileSync(file, Buffer.from(encodeWav([x], sr)));
  return file;
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/opt/pw-browsers/chromium",
  args: ["--use-fake-device-for-media-stream", "--use-file-for-fake-audio-capture=" + sungWav(), "--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"],
});
const ctxOpts = { permissions: ["microphone"], serviceWorkers: "block", acceptDownloads: true };
const tag = Date.now().toString(36).slice(-5);
const log = (...a) => console.log("  ·", ...a);
const errors = [];
async function open(path = "/", opts = {}) {
  const c = await browser.newContext({ ...ctxOpts, ...opts });
  const p = await c.newPage();
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(BASE + path);
  return p;
}
// C メジャーの音階を歌った合成音（ファイル分析用）
function scaleWav() {
  const sr = 22050,
    x = new Float32Array(sr * 5);
  [60, 62, 64, 65, 67, 69, 71, 72].forEach((p, k) => {
    let ph = 0;
    for (let i = Math.round((0.2 + k * 0.55) * sr); i < Math.round((0.2 + k * 0.55 + 0.5) * sr); i++) {
      ph += (2 * Math.PI * 440 * 2 ** ((p - 69) / 12)) / sr;
      x[i] = 0.3 * (Math.sin(ph) + 0.3 * Math.sin(2 * ph));
    }
  });
  return Buffer.from(encodeWav([x, x], sr));
}
try {
  // ---------- 1. ゲスト → 同意 → プロフィール ----------
  const pc = await open();
  await pc.locator("aside .n13").click();
  await pc.getByRole("button", { name: "ゲストで始める" }).click();
  await pc.getByText("利用規約とプライバシーポリシーへの同意").waitFor();
  assert(await pc.getByRole("button", { name: "同意する" }).isDisabled(), "consent needs the checkbox");
  await pc.getByLabel("内容を確認し、同意します").check();
  await pc.getByRole("button", { name: "同意する" }).click();
  await pc.getByRole("tab", { name: "プロフィール" }).waitFor();
  await pc.getByLabel("表示名").fill("テスト" + tag);
  await pc.getByRole("button", { name: "髪型 bun" }).click();
  await pc.getByRole("button", { name: "保存" }).click();
  await pc.getByText("保存しました").waitFor();
  log("guest, consent, profile, avatar");

  // ---------- 2. 1曲通しで歌い、サーバーに記録 ----------
  await pc.locator("aside .n1").click();
  await pc.locator(".cover").getByText("きらきら星", { exact: true }).first().click();
  await pc.getByRole("button", { name: "マイクで歌う" }).click();
  await pc.locator("canvas").first().waitFor();
  await pc.locator(".server-status").waitFor({ timeout: 70000 });
  await pc.waitForFunction(() => !/送信中/.test(document.querySelector(".server-status")?.textContent || "送信中"), null, { timeout: 15000 });
  const status = await pc.locator(".server-status").innerText();
  log("score:", status);
  assert(/ランキングに記録しました/.test(status), status);
  const algo = await pc.getByText(/採点 v1\.1/).count();
  assert(algo >= 1, "scored with algorithm 1.1");
  await pc.locator(".close").click();

  // ---------- 3. ランキング（実データのみ） ----------
  await pc.locator("aside .n13").click();
  await pc.getByRole("tab", { name: "ランキング" }).click();
  await pc.getByText(/検算に通り/).waitFor();
  const rows = await pc.locator(".ranking li").count();
  await pc.locator(".ranking li", { hasText: "テスト" + tag }).waitFor();
  log("rankings rows:", rows);

  // ---------- 4. 成長: メニュー・遅延補正・取り込み・ファイル分析・ジョブ ----------
  await pc.locator("aside .n14").click();
  await pc.getByText("今日の練習メニュー").waitFor();
  assert((await pc.locator(".menu li").count()) >= 1);
  await pc.getByRole("tab", { name: "マイク遅延補正" }).click();
  await pc.locator('input[type="range"]').fill("120");
  assert.equal(await pc.evaluate(() => localStorage.micLatency), "120");
  await pc.getByRole("tab", { name: "取り込み" }).click();
  await pc.getByLabel("曲名").fill("テスト曲" + tag);
  const mel = [60, 62, 64, 65, 67, 65, 64, 62].map((p, i) => ({ start: 1 + i * 0.6, dur: 0.55, p }));
  await pc.getByLabel(/旋律（MIDI/).setInputFiles({ name: "m.mid", mimeType: "audio/midi", buffer: Buffer.from(writeMidi(mel, 100)) });
  await pc.getByLabel(/同期歌詞/).setInputFiles({ name: "l.lrc", mimeType: "text/plain", buffer: Buffer.from("[00:01.00]ドレミファ\n[00:03.40]ソファミレ\n") });
  await pc.getByRole("button", { name: "読み込んで確認" }).click();
  await pc.getByText(/音符 8 ・ 歌詞 2 行/).waitFor();
  await pc.getByLabel("この素材を使う権利があることを確認しました").check();
  await pc.getByRole("button", { name: "マイソングに保存" }).click();
  await pc.locator(".row", { hasText: "テスト曲" + tag }).getByRole("button", { name: "歌う" }).waitFor();
  log("import MIDI + LRC → my song");
  await pc.getByRole("tab", { name: "ファイル分析" }).click();
  await pc.locator('input[type="file"]').setInputFiles({ name: "scale.wav", mimeType: "audio/wav", buffer: scaleWav() });
  await pc.getByRole("button", { name: "分析する" }).click();
  await pc.getByText(/キー C/).waitFor({ timeout: 30000 });
  const analysis = await pc.locator(".card").last().innerText();
  log("analysis:", analysis.split("\n")[0]);
  assert(/音符 [5-9]|音符 1\d/.test(analysis), analysis);
  await pc.getByRole("tab", { name: /ジョブ/ }).click();
  await pc.getByText("完了").first().waitFor();

  // ---------- 5. アドベンチャー（任意・設定でオン） ----------
  assert.equal(await pc.locator("aside .n15").count(), 0, "adventure hidden until opted in");
  await pc.locator("aside .n8").click();
  await pc.getByLabel(/アドベンチャー（RPG）をメニューに表示/).check();
  await pc.locator("aside .n15").click();
  await pc.getByText("ワールドマップ").waitFor();
  await pc.getByText(/^レベル \d+/).waitFor();
  assert.equal(await pc.locator(".stage-card").count(), 6);
  log("adventure: level + stages");

  // ---------- 6. 通常アカウント化 → テスト決済 → 解約 ----------
  await pc.locator("aside .n13").click();
  await pc.getByPlaceholder("ユーザー名（3〜20文字）").fill("u" + tag);
  await pc.getByPlaceholder("パスワード（8文字以上）").fill("password123");
  await pc.getByRole("button", { name: "登録" }).click();
  await pc.getByText("ゲスト", { exact: true }).waitFor({ state: "detached" });
  await pc.locator("aside .n8").click();
  await pc.getByRole("button", { name: "プラン" }).click();
  await pc.getByText(/テスト決済（実際の請求は発生しません）/).waitFor();
  await pc.locator(".plan", { hasText: "Plus" }).getByRole("button", { name: "テスト決済で試す" }).click();
  await pc.waitForURL(/test-checkout/);
  await pc.getByRole("button", { name: "テスト決済を完了する" }).click();
  await pc.waitForURL((u) => !/test-checkout/.test(u.href));
  await pc.getByText("テスト決済が完了しました（実際の請求はありません）").waitFor();
  await pc.locator(".close").click();
  await pc.locator("aside .n8").click();
  await pc.getByRole("button", { name: "プラン" }).click();
  await pc.locator(".plan.current", { hasText: "Plus" }).waitFor();
  pc.once("dialog", (d) => d.accept());
  await pc.getByRole("button", { name: "解約" }).click();
  await pc.locator(".plan.current", { hasText: "Free" }).waitFor();
  log("plans: test checkout + cancel");

  // ---------- 7. 規約・データ書き出し ----------
  await pc.locator("aside .n8").click();
  await pc.getByRole("button", { name: "規約とプライバシー" }).click();
  const dl = pc.waitForEvent("download");
  await pc.getByRole("button", { name: "JSON で書き出す" }).click();
  const file = await (await dl).path();
  const data = JSON.parse(await (await import("node:fs/promises")).readFile(file, "utf8"));
  assert.equal(data.server.user.name, "u" + tag);
  log("export JSON");

  // ---------- 8. ルーム: スマホをリモコン・マイクに ----------
  await pc.locator("aside .n13").click();
  await pc.getByRole("tab", { name: "ルーム" }).click();
  await pc.getByRole("button", { name: /部屋を作る（カラオケ）/ }).click();
  const code = (await pc.locator(".room-code").innerText()).trim();
  assert.match(code, /^[A-Z2-9]{6}$/);
  const remote = await open("/#live=" + code, { viewport: { width: 390, height: 844 } });
  await remote.getByRole("button", { name: "リモコンとして参加" }).click();
  await pc.locator(".members li", { hasText: "リモコン" }).waitFor();
  const before = await pc.evaluate(() => JSON.parse(localStorage.queue || "[]").length);
  await remote.getByRole("button", { name: "予約 ＋ さくらさくら" }).click();
  await pc.waitForFunction((n) => JSON.parse(localStorage.queue || "[]").length === n + 1, before);
  const mic = await open("/#live=" + code, { viewport: { width: 390, height: 844 } });
  await mic.getByRole("button", { name: "マイクとして参加" }).click();
  await mic.getByText("PC に声を送信中").waitFor({ timeout: 15000 });
  await pc.getByText(/スマホのマイクを受信中/).waitFor({ timeout: 15000 });
  log("room: remote reserve + phone mic over WebRTC");
  // 再接続: リモコンの通信が切れても同じ席に戻る
  await remote.evaluate(() => window.dispatchEvent(new Event("offline")));
  await remote.reload();
  await remote.getByText(code + " ・ リモコン").waitFor();
  await pc.getByRole("button", { name: "退出" }).click();
  await mic.getByText("ホストが部屋を閉じました").waitFor({ timeout: 70000 }).catch(() => {});
  await remote.context().close();
  await mic.context().close();

  // ---------- 9. リアルタイム対戦: 同じサーバー時刻に開始 ----------
  await pc.getByRole("button", { name: /部屋を作る（リアルタイム対戦）/ }).click();
  const code2 = (await pc.locator(".room-code").innerText()).trim();
  const player = await open("/#live=" + code2);
  await player.getByRole("button", { name: "プレイヤーとして参加" }).click();
  await pc.locator(".members li", { hasText: "プレイヤー" }).waitFor();
  await pc.getByRole("button", { name: "対戦を始める" }).click();
  await Promise.all([pc.locator(".countdown").waitFor(), player.locator(".countdown").waitFor()]);
  const t0 = Date.now();
  await Promise.all([pc.locator("canvas").first().waitFor({ timeout: 12000 }), player.locator("canvas").first().waitFor({ timeout: 12000 })]);
  log("battle started together after", Date.now() - t0, "ms");
  await pc.waitForTimeout(3000);
  await pc.getByRole("button", { name: "閉じる" }).first().click();
  await player.getByRole("button", { name: "閉じる" }).first().click();
  await pc.locator(".close").click();
  await pc.locator(".standings").waitFor();
  await pc.getByText("結果").first().waitFor({ timeout: 10000 });
  log("battle result:", (await pc.locator(".standings").innerText()).replace(/\n/g, " / "));
  await player.context().close();

  // ---------- 10. 管理画面（ADMIN_USERS=admin1） ----------
  const adm = await open();
  const r = await adm.evaluate(async () => {
    const body = JSON.stringify({ name: "admin1", password: "password123" });
    const h = { "Content-Type": "application/json" };
    let x = await fetch("/api/auth/signup", { method: "POST", headers: h, body });
    if (!x.ok) x = await fetch("/api/auth/login", { method: "POST", headers: h, body });
    return x.status;
  });
  assert.equal(r, 200, "admin login");
  await adm.reload();
  await adm.locator("aside .n18").click();
  await adm.getByText("利用者").first().waitFor();
  await adm.locator(".kpi").first().waitFor();
  const users = await adm.locator(".kpi", { hasText: "利用者" }).first().innerText();
  log("admin KPI", users.replace(/\n/g, " "));
  await adm.getByRole("tab", { name: "楽曲と権利" }).click();
  await adm.locator("td", { hasText: "s:0" }).waitFor();
  await adm.getByRole("tab", { name: "監視・監査・バックアップ" }).click();
  await adm.getByRole("button", { name: "今すぐバックアップ" }).click();
  await adm.getByText(/保存しました: /).waitFor();
  log("admin: KPI, catalog, backup");

  // ---------- 11. スマホ縦・横、タブレット ----------
  for (const vp of [{ width: 390, height: 844 }, { width: 844, height: 390 }, { width: 820, height: 1180 }]) {
    await pc.setViewportSize(vp);
    for (const n of [13, 14, 16]) {
      await pc.locator("aside .n" + n).click().catch(() => pc.goto(BASE + "/"));
    }
    const overflow = await pc.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert(overflow <= 1, "no horizontal overflow at " + JSON.stringify(vp) + ": " + overflow);
  }
  await pc.setViewportSize({ width: 1280, height: 800 });
  await pc.locator("aside .n14").click();
  await pc.screenshot({ path: "screenshot-grow.png" });
  await pc.locator("aside .n13").click();
  await pc.screenshot({ path: "screenshot-online.png" });
  assert.deepEqual(errors, [], "no page errors");
  console.log("phase 4-7 UI: guest/consent/profile, scored + submitted run, rankings, grow (latency/import/analysis/jobs), adventure opt-in, test billing, export, rooms (remote/mic/reconnect), live battle, admin, responsive OK");
} finally {
  await browser.close();
}
