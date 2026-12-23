// node rpg/rpg.ui.test.js（サーバー起動後）: 第1話を最初から最後まで、合成した歌声をマイクに入れて遊ぶ
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { STEPS } from "./story.js";
import { SONGS } from "./songs.js";
import { songs } from "../music.js";
import { lessonOf, modelSec } from "./core.js";
const W = +(process.env.W || 1280), H = +(process.env.H || 720), SHOT = process.env.SHOT;
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, serviceWorkers: "block", hasTouch: W < 900 });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // window.sing = [[開始秒, 長さ, 音の高さ], ...]: マイクがつながった時刻からの歌
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = new AudioContext(), out = c.createMediaStreamDestination(), o = c.createOscillator(), g = c.createGain();
      await c.resume();
      o.type = "triangle"; g.gain.value = 0; o.connect(g).connect(out); o.start();
      const t0 = c.currentTime;
      for (const [a, len, p] of window.sing || []) {
        o.frequency.setValueAtTime(440 * 2 ** ((p - 69) / 12), t0 + a);
        g.gain.setValueAtTime(0.4, t0 + a);
        g.gain.setValueAtTime(0, t0 + a + len);
      }
      return out.stream;
    };
  });
  await page.goto((process.env.BASE || "http://localhost:3000") + "/app/#rpg");
  const shot = async (n) => SHOT && page.screenshot({ path: `${SHOT}-${n}.png` });
  const fits = async (n) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll(".rpg")].every((e) => e.scrollWidth <= innerWidth + 1 || getComputedStyle(e).overflowX === "hidden")), "横にはみ出さない: " + n);
  // まだ文字が出ている途中のときだけEnterを送り、全文にする（判定と送信の間に文字が出きって、次へ進んでしまうのを防ぐ）
  const fill = () => page.evaluate(() => { if (document.querySelector(".talkbox .rest")?.textContent) document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
  const sing = (list) => page.evaluate((l) => (window.sing = l), list);
  await page.waitForTimeout(900);
  await shot("title");
  await fits("title");
  await page.getByRole("button", { name: "ポニーテールの主人公" }).click();
  await page.getByLabel("名前").fill("ソラ");
  await page.getByRole("button", { name: "第1話をはじめる" }).click();
  let walked = false;
  for (const [k, step] of STEPS.entries()) {
    if (step.place) {
      await page.locator(".town canvas").waitFor();
      await page.waitForTimeout(600);
      await shot(`${k}-town`);
      await fits("town");
      if (!walked) {
        // 歩いて、人と話し、テープを拾う
        walked = true;
        const x = () => page.evaluate(() => JSON.parse(localStorage.rpg).x);
        await page.keyboard.down("ArrowRight");
        await page.waitForFunction(() => document.querySelector(".pad .go")?.textContent.includes("拾う"), null, { timeout: 9000 });
        await page.keyboard.up("ArrowRight");
        await shot("walk");
        await page.getByRole("button", { name: /拾う/ }).click();
        await page.locator(".talkbox").click();
        await page.locator(".talkbox").click();
        assert((await x()) > 1300, "歩いた分だけ進む");
        assert.equal((await page.evaluate(() => JSON.parse(localStorage.rpg).tapes)).length, 1);
        await page.keyboard.down("ArrowRight");
        await page.waitForFunction(() => document.querySelector(".pad .go")?.textContent.includes("配信者の兄"), null, { timeout: 9000 });
        await page.keyboard.up("ArrowRight");
        await page.getByRole("button", { name: /配信者の兄/ }).click();
        await page.getByText("ハーイ！").waitFor();
        await page.waitForTimeout(400);
        await shot("talk");
        await page.locator(".talkbox").click();
        await page.locator(".talkbox").click();
      }
      await page.getByRole("button", { name: "町の案内" }).click();
      await shot("guide");
      await page.getByRole("button", { name: /目的地へ/ }).click();
      await page.getByRole("button", { name: /進む/ }).click();
    }
    if (step.type === "story") {
      let shots = 0;
      for (const [i, l] of step.lines.entries()) {
        await page.locator(`.talkbox p[aria-label="${l[1].replaceAll("{name}", "ソラ")}"]`).waitFor();
        if (l[2]?.clue || l[2]?.show || (i && l[0] && shots < 1)) { shots++; if (SHOT) { await page.waitForTimeout(700); await shot(`${k}-${step.id}-${i}`); } }
        await fill();
        if (l[2]?.ask) { await page.getByRole("button", { name: l[2].ask[0][0] }).waitFor(); await shot(`${k}-ask`); await page.getByRole("button", { name: l[2].ask[0][0] }).click(); await page.waitForTimeout(80); await fill(); }
        await page.locator(".talkbox .more").waitFor(); // 全文が出てから次へ
        await page.waitForTimeout(60);
        await page.keyboard.press("Enter");
      }
    } else if (step.type === "puzzle") {
      await page.getByRole("heading", { name: step.name }).waitFor();
      await page.getByRole("button", { name: step.look[0][0] }).click();
      if (step.kind === "code") {
        await page.getByRole("button", { name: "まわす" }).click();
        await page.getByText("錠は動かない").waitFor();
        await shot("q1");
        for (const [d, n] of [...step.answer].entries()) for (let j = 0; j < +n; j++) await page.getByRole("button", { name: `${d + 1}つ目の数字を増やす` }).click();
        await page.getByRole("button", { name: "まわす" }).click();
      } else if (step.kind === "voice") {
        await sing([[0.6, 1, 50], [2, 1, 54], [3.4, 1, 58]]);
        await page.getByRole("button", { name: "三つの音を歌う" }).click();
        await page.getByText("形がちがう").waitFor({ timeout: 17000 });
        await shot("q2");
        await sing([[0.6, 1, 50], [2, 1, 58], [3.4, 1, 54]]);
        await page.getByRole("button", { name: "三つの音を歌う" }).click();
      } else {
        await page.getByLabel("隠れたことば").fill("よあけ");
        await page.getByRole("button", { name: "これだ" }).click();
        await page.getByText("ちがうみたい").waitFor();
        await shot("q3");
        await page.getByLabel("隠れたことば").fill("となりでうたうよ");
        await page.getByRole("button", { name: "これだ" }).click();
      }
      await fits(step.id);
      await page.getByRole("button", { name: "先へ進む" }).click({ timeout: 17000 });
    } else if (step.type === "dojo") {
      const l = lessonOf(step.lesson);
      await sing([[0.1 + modelSec(l) + 0.3 + 1.8 + 0.05, 2.6, 55]]);
      await page.getByRole("button", { name: "稽古をはじめる" }).click();
      await page.getByText("あなたの番").waitFor({ timeout: 9000 });
      await page.waitForTimeout(1500);
      await shot("lesson");
      await page.getByRole("heading", { name: /合格/ }).waitFor({ timeout: 9000 });
      await fits("dojo");
      await page.getByRole("button", { name: "物語へ進む" }).click();
    } else {
      const s = SONGS[step.song], sec = 60 / s.bpm;
      if (step.id === "b1") {
        // 無音では攻撃にならず、測定不能になる
        await sing([]);
        await page.getByRole("button", { name: "サビを歌う" }).click();
        await page.getByRole("heading", { name: "声を測れませんでした" }).waitFor({ timeout: 30000 });
        assert.equal(await page.getByText("測定不能").count(), 4);
        const s0 = await page.evaluate(() => JSON.parse(localStorage.rpg));
        assert.equal(s0.log.length, 0, "測れない声は記録しない");
        assert.equal(s0.xp, 45, "無音の戦いでは経験値が入らない（謎15・稽古20・テープ10）");
        await page.getByRole("button", { name: "もう一度歌う" }).click();
      }
      if (step.boss) await page.getByLabel(/この端末に残す/).check();
      await page.waitForTimeout(500);
      await shot(step.id + "-ready");
      await sing(s.notes.map((n) => [0.17 + n.t * sec, n.len * sec * 0.96, n.p - 12]));
      await page.getByRole("button", { name: "サビを歌う" }).click();
      const at = async (beat, n) => { await page.waitForTimeout(Math.max(0, t0 + beat * sec * 1000 - Date.now())); await shot(step.id + "-" + n); };
      const t0 = Date.now() + 250;
      await at(9.6, "sing");
      const board = await page.locator(".board").boundingBox();
      assert(board.y + board.height <= H && board.height >= 120, "音程バーが画面に収まる");
      await at(s.notes.find((n) => n.i === 1).t + 0.2, "hit");
      if (step.boss) { await at(s.drop + 2.6, "hush"); await at(s.chorusAt + 9, "dawn"); }
      await page.getByRole("heading", { name: "サビを取り戻した！" }).waitFor({ timeout: 45000 });
      await page.waitForTimeout(300);
      await shot(step.id + "-result");
      await page.getByText("くわしく").click();
      const r = await page.locator(".result li b").allInnerTexts();
      await shot(step.id + "-more");
      console.log(step.id, r.join(" "), await page.locator(".total").innerText());
      await fits(step.id);
      await page.getByRole("button", { name: "冒険を続ける" }).click();
    }
  }
  await page.getByRole("heading", { name: /おわり/ }).waitFor();
  await page.waitForTimeout(600);
  await shot("ending");
  await fits("ending");
  await page.getByRole("button", { name: "町を歩く" }).click();
  const into = async (n) => { await page.getByRole("button", { name: "町の案内" }).click(); await page.getByRole("button", { name: n, exact: true }).click(); await page.waitForTimeout(500); };
  const leave = () => page.getByRole("button", { name: "町へもどる" }).click();
  await page.waitForTimeout(600);
  await shot("town-end");
  await into("記憶の図書館");
  await page.getByText("手帳（11 / 11）").waitFor();
  await page.getByLabel("はじめての歌声").waitFor();
  await shot("library");
  await fits("library");
  await page.getByRole("button", { name: /歌声を消す/ }).click();
  await page.getByText("まだありません").waitFor();
  await leave();
  await into("楽器工房");
  await page.getByRole("button", { name: "夜光貨 90 と交換" }).click();
  await page.getByRole("button", { name: "装備する" }).first().click();
  await shot("craft");
  await fits("craft");
  await leave();
  await page.getByRole("button", { name: "持ち物" }).click(); await page.waitForTimeout(500);
  const saved = await page.evaluate(() => JSON.parse(localStorage.rpg));
  assert(saved.xp > 200 && saved.log.length === 4 && saved.equip.mic === "mic1", JSON.stringify([saved.xp, saved.log.length, saved.equip]));
  await shot("status");
  const radar = async () => { await page.getByRole("button", { name: "ほんとうの歌声" }).click(); return page.locator(".radar5").innerText().catch(() => page.locator(".radar5").textContent()); };
  const voice = await radar();
  await page.waitForTimeout(200);
  await shot("voice");
  await fits("status");
  await page.evaluate(() => { const s = JSON.parse(localStorage.rpg); s.xp = 9999; localStorage.rpg = JSON.stringify(s); });
  await page.reload();
  await page.getByRole("button", { name: "町を歩く" }).click();
  await page.getByRole("button", { name: "持ち物" }).click(); await page.waitForTimeout(500);
  assert.equal(await radar(), voice, "レベルを上げても、ほんとうの歌声は変わらない");
  await leave();
  // フリークエスト: 定番曲から作った戦い
  await into("カラオケ夜明け");
  await shot("karaoke");
  await fits("karaoke");
  await page.getByRole("button", { name: /ロンドン橋/ }).click();
  const q = songs.find((x) => x.title === "ロンドン橋"), qs = 60 / q.bpm;
  await sing(q.notes.map((n) => [0.05 + n.t * qs, n.len * qs * 0.96, n.p - 12]));
  await page.getByRole("button", { name: "歌う", exact: true }).click();
  await page.waitForTimeout((q.notes[14].t * qs + 0.4) * 1000);
  await shot("quest");
  await page.getByRole("heading", { name: "祓った" }).waitFor({ timeout: 40000 });
  await shot("quest-result");
  await page.getByRole("button", { name: "冒険を続ける" }).click();
  await leave();
  await into("コブシ道場");
  await shot("dojo");
  await fits("dojo");
  // 技の稽古: しゃくり
  await page.getByRole("button", { name: /しゃくり/ }).click();
  const up = [];
  for (const a of [0.5, 3]) { for (let i = 0; i < 12; i++) up.push([a + i * 0.02, 0.02, 53 + (2 * i) / 12]); up.push([a + 0.24, 1.1, 55]); }
  await sing(up.map(([a, l, p]) => [a + 0.1 + 4 + 0.3 + 1.8, l, p]));
  await page.getByRole("button", { name: "稽古をはじめる" }).click();
  await page.getByRole("heading", { name: /合格/ }).waitFor({ timeout: 20000 });
  await shot("tech");
  await page.getByRole("button", { name: "もどる" }).click();
  await page.getByRole("button", { name: "もどる" }).click();
  await page.getByRole("button", { name: "メニュー" }).click();
  await page.getByRole("button", { name: "表紙へもどる" }).click();
  assert.equal(await page.getByText("SINGLO").count(), 0); assert.equal(await page.getByRole("button", { name: "SINGLOへもどる" }).count(), 0);
  await page.locator(".rpg.title").waitFor();
  await page.waitForTimeout(500);
  await shot("home");
  assert.deepEqual(errors, []);
  console.log("rpg ui: ok", W + "x" + H);
} finally {
  await browser.close();
}
