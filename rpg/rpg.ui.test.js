// node rpg/rpg.ui.test.js（サーバー起動後）: 第1〜3話を最初から最後まで、合成した歌声をマイクに入れて遊ぶ
// EP=1 / 2 / 3 で1話だけ、EP=4 で町の中だけ（何も付けなければ全部を続けて）。FROM=場面の番号 で途中から。W H SHOT BASE CHROME も使える
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { clear, enter, fakeMic, goSing, laps, lapWatch, menu, plain } from "./check.js";
import { STEPS, EPISODES, MADE, CLUES, firstOf, lastOf } from "./story.js";
import { SONGS } from "./songs.js";
import { CLASSICS } from "./songbook.js";
import { lessonOf, modelSec } from "./core.js";
import { keyFor } from "./range.js";
const W = +(process.env.W || 1280), H = +(process.env.H || 720), SHOT = process.env.SHOT, EP = +(process.env.EP || 0), HERO = process.env.HERO || "hero_f", FROM = STEPS.findIndex((s) => s.id === process.env.FROM), NAME = HERO === "hero_f" ? "ハル" : "ソラ";
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] });
try {
  const page = await browser.newPage({ viewport: { width: W, height: H }, serviceWorkers: "block", hasTouch: W < 900 }); plain(page, true);
  if (process.env.SLOW) await (await page.context().newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: +process.env.SLOW }); // 古いスマホを想定して、処理を遅くする
  const errors = [], out = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  // 音源・歌詞・声を外へ送らないこと: この画面が開く先を全部みる
  page.on("request", (r) => { if (!r.url().startsWith(process.env.BASE || "http://localhost:3000") && !/^(data|blob):/.test(r.url())) out.push(r.url()); });
  await page.addInitScript(lapWatch); await page.addInitScript(fakeMic);
  // 途中の話から始めるとき: 前の話までを終えた保存
  if (EP > 1 || FROM > 0) {
    const at = FROM > 0 ? FROM : EP > MADE ? STEPS.length : firstOf(EP), past = STEPS.slice(0, at);
    await page.addInitScript((s) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpg ??= JSON.stringify(s); localStorage.rpgSongs ??= JSON.stringify([{ id: "fav1", title: "帰り道", by: null, hue: "wind", src: "out", video: null, bar: null, hook: null, n: 2, best: 2, keep: 1, to: [], at: 1 }]); },
      { v: 4, name: NAME, hero: HERO, at: Math.min(at, STEPS.length - 1), best: at, clues: Object.keys(CLUES).slice(0, 6), stars: { one: 1 }, won: Object.fromEntries(past.filter((s) => s.type === "battle").map((s) => [s.id, true])), xp: 160 * (EP - 1), coin: 100, met: [], learned: ["yoakeFull"], fav: "fav1", last: { title: "帰り道", kind: "own" }, asked: 1 });
  }
  const poll = []; page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/api/feedback")) poll.push(JSON.parse(r.postData())); });
  await page.goto((process.env.BASE || "http://localhost:3000") + "/app/#rpg");
  const shot = async (n) => SHOT && page.screenshot({ path: `${SHOT}-${n}.png` }), read = (k = "rpg") => page.evaluate((k) => JSON.parse(localStorage[k] || "null"), k), sing = (l) => page.evaluate((l) => (window.sing = l), l);
  const fits = async (n) => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && [...document.querySelectorAll(".rpg, .slip, .sheet, .leaf")].every((e) => e.scrollWidth <= e.clientWidth + 1 || ["hidden", "clip"].includes(getComputedStyle(e).overflowX))), "横にはみ出さない: " + n) || assert.equal(await clear(page), "", n);
  const button = (name, exact = true) => page.getByRole("button", { name, exact }), press = (name, o) => (name === "歌う" ? goSing(page, async () => { await fits("イヤホン"); await shot("phones"); }) : button(name).click(o));
  const ready = (ms) => page.waitForTimeout(ms);

  // 文がまだ出ている途中のときだけEnterを送り、全文にする（判定と送信の間に出きって、次へ進んでしまうのを防ぐ）
  const fill = () => page.evaluate(() => { if (document.querySelector(".talkbox .rest")?.textContent) document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });

  // ── 場面ごとの遊びかた ──
  async function story(step, k) {
    const { last, clues } = await read(), song = last?.title, say = ([, raw, a = {}]) => ((!song && a.ns) || (HERO === "hero_m" && a.m) || raw).replaceAll("{name}", NAME).replaceAll("{song}", song || "あの歌");
    for (const [i, l] of step.lines.entries()) {
      const a = l[2] || {};
      if (a.cg) { await page.locator(".story.cg").waitFor(); await ready(900); await shot(`${k}-cg`); break; }
      await page.locator(".talkbox p").and(page.getByLabel(say(l), { exact: true })).waitFor();
      if (a.clue && !clues.includes(a.clue)) await page.locator(".found").waitFor();
      if (SHOT && (a.show || a.mem || i === 1)) { await ready(500); await shot(`${k}-${step.id}-${i}`); }
      if (a.cut) break; // 話の終わりは、自分で切れる
      await fill();
      if (a.ask) { await button((HERO === "hero_m" && a.ask[0][2]) || a.ask[0][0]).click(); await page.locator(".talkbox p").and(page.getByLabel(a.ask[0][1].replaceAll("{name}", NAME), { exact: true })).waitFor(); await fill(); }
      if (a.name) { const box = page.getByRole("textbox", { name: "名前" }); assert.equal(await box.getAttribute("placeholder"), NAME); await fits("名前"); await shot(`${k}-name`); await page.keyboard.press("Enter"); await box.waitFor(); await button(`「${NAME}です」`).click(); await page.locator(".talkbox p").and(page.getByLabel(a.name.replaceAll("{name}", NAME), { exact: true })).waitFor(); await fill(); assert.equal((await read()).name, "", "「はい」と答えるまで、決まらない"); await button("書き直す").click(); await page.locator(".talkbox p").and(page.getByLabel(say(l), { exact: true })).waitFor(); await fill(); await button(`「${NAME}です」`).click(); await button("「はい」").waitFor(); await fits("名前の確認"); await shot(`${k}-name2`); await button("「はい」").click(); continue; }
      await page.locator(".talkbox .more").waitFor(); // 全文が出てから次へ
      await ready(50);
      await page.keyboard.press("Enter");
    }
  }
  async function puzzle(step) {
    await page.getByRole("heading", { name: step.name }).waitFor();
    await press(step.look[0][0]);
    await page.locator(".seen").waitFor();
    await fits(step.id);
    if (step.kind === "code") {
      await press("まわす"); await page.getByText("錠は動かない").waitFor(); await shot(step.id);
      await press("まわす"); await page.locator(".hint.stuck .ask").waitFor({ timeout: 4000 }); await ready(400); await shot(step.id + "-ask"); await fits(step.id + " ロロの声かけ"); // 二度まちがえると、ロロのほうから声をかける
      for (const [d, n] of [...step.answer].entries()) for (let j = 0; j < +n; j++) await press(`${d + 1}つ目の数字を増やす`);
      await press("まわす");
    } else if (step.kind === "voice") {
      for (const [a, b] of [[54, 58], [58, 54]]) { await sing([[0.6, 1, 50], [2, 1, a], [3.4, 1, b]]); await press("三つの音を歌う"); if (a === 54) { await page.getByText("形がちがう").waitFor({ timeout: 17000 }); await shot(step.id); } }
    } else if (step.kind === "word") {
      { await page.getByLabel("隠れたことば").fill("あ".repeat(step.answer[0].length)); const [paper, box, over] = await page.evaluate(() => { const i = document.querySelector(".word input"); return [document.querySelector(".paper").getBoundingClientRect().width, i.getBoundingClientRect().width, i.scrollWidth - i.clientWidth]; }); assert(paper > 250 && box > 150 && over <= 0, `紙と、書く欄が、つぶれていない: ${paper} ${box} ${over}`); }
      for (const w of ["よあけ", "となりでうたうよ"]) { await page.getByLabel("隠れたことば").fill(w); await press("これだ"); if (w === "よあけ") { await page.getByText("ちがうみたい").waitFor(); await shot(step.id); } }
    } else if (step.kind === "knock") {
      await press("拍を鳴らす");
      for (const [i, on] of step.answer.entries()) { await page.waitForFunction((i) => document.querySelectorAll(".plank i")[i].classList.contains("now"), i, { polling: 15 }); if (on) await page.keyboard.press(" "); if (i === 2) await shot(step.id); }
    } else if (step.kind === "program") {
      const rows = page.locator(".program li button");
      await rows.first().click(); await press("この人だ"); await page.getByText("時間が合わない").waitFor(); await shot(step.id); await rows.nth(step.answer).click(); await press("この人だ");
    } else if (step.kind === "lips") { await press(step.words[0]); await page.getByText("合わない").waitFor(); await shot(step.id); await press(step.words[step.answer]); }
    else { await button(/うしろから1列目、左から1番目/).click(); await page.getByText("この人は、笑っている。").waitFor(); await shot(step.id); await button(/口が光っていない/).click(); }
    await press("先へ進む", { timeout: 17000 });
  }
  async function dojo(step) {
    await sing([[0.1 + modelSec(lessonOf(step.lesson)) + 0.3 + 1.8 + 0.05, 2.6, 55]]);
    await press("稽古をはじめる"); await page.getByText("あなたの番").waitFor({ timeout: 9000 }); await ready(1500); await shot("lesson");
    await page.getByRole("heading", { name: /合格/ }).waitFor({ timeout: 9000 }); await fits("dojo");
    await press("物語へ進む");
  }
  // だれもいない部屋: 6秒ぶんの声で、目が灯る。点数はなく、声の高さだけを覚える
  async function hum(step) {
    await ready(400); await shot(step.id); await fits(step.id);
    await sing(wail(0.4)); await press("口ずさむ"); await ready(2500); await shot(step.id + "-sing"); await fits(step.id + " 口ずさむ");
    await page.locator(".humming.is-done").waitFor({ timeout: 14000 }); await ready(1700); await shot(step.id + "-wake");
    await page.locator(".story").waitFor({ timeout: 6000 });
    const { voice, log, xp } = await read(); assert(voice.mid >= 57 && voice.mid <= 64 && !log.length && !xp, "声の高さだけを覚える " + JSON.stringify(voice));
  }
  async function count(step) {
    await press("手で叩く");
    for (let i = 0; i < step.rounds; i++) { await page.locator(".bignum.now, .bignum .ok, .bignum span").first().waitFor({ timeout: 25000 }); if (await page.locator(".bignum.now b").count()) await page.keyboard.press("Enter"); await page.locator(".rounds li").nth(i).and(page.locator(".ok, .no")).waitFor({ timeout: 5000 }); if (!i) await shot(step.id); await page.waitForFunction(() => !document.querySelector(".bignum span"), null, { timeout: 9000 }); }
    assert(await page.locator(".rounds .ok").count(), "数えて入れる"); await fits(step.id);
    await press("先へ進む");
  }
  // ロロのまねっこ: ひとふしを、9つ低い自分の高さで返す。灯のときは、二度目を小さな声で
  async function echo(step) {
    const song = SONGS[step.echo], end = song.lines.length - 1, from = step.boss ? end - 1 : end, list = song.notes.filter((n) => n.i >= from), base = list[0].t, sec = 60 / song.bpm, notes = list.map((n) => ({ t: n.t - base, len: n.len, p: n.p })), long = Math.ceil((notes.at(-1).t + notes.at(-1).len) / 4) * 4, lead = step.trick === "count" ? 16 : 4;
    const reply = (small) => sing(notes.map((n) => [0.35 + ((small ? 0 : long) + lead + n.t) * sec + 0.06, n.len * sec * 0.92, n.p - 9, small ? 0.09 : 0.4]));
    // まねっこの前の山場: 敵の最後の言葉 → 歌がかき消される → ロロの呼びかけ
    await page.locator(".lastcry").waitFor(); await ready(500); await shot(step.id + "-cry"); await fits(step.id + " 山場"); await page.locator(".lolocut").waitFor({ timeout: 9000 }); await ready(500); await shot(step.id + "-call"); const say = await page.evaluate(() => { const b = document.querySelector(".leadin .lolosay > span").getBoundingClientRect(), o = document.querySelector(".leadin").getBoundingClientRect(); return [b.width, b.top - o.top, o.bottom - b.bottom]; }); assert(say[0] > 150 && say[1] > 0 && say[2] > 0, "ロロのひとことが、枠の中に読める幅で入る " + say.map(Math.round)); await fits(step.id + " ロロの呼びかけ");
    await button("まねっこをはじめる").waitFor({ timeout: 9000 }); await reply(); await press("まねっこをはじめる");
    await page.getByText("きみの番").waitFor({ timeout: 40000 }); await ready(1200); await shot(step.id + "-echo"); await fits(step.id + " まねっこ");
    if (step.trick === "lamp") { await button("小さな声で歌う").waitFor({ timeout: 15000 }); await reply(true); await press("小さな声で歌う"); }
    await page.locator(".is-hit").waitFor({ timeout: 20000 });
    assert(!(await page.locator(".strike.big").innerText()).includes("重なった"), "まねっこが、助けなしで決まる");
  }
  let taped = false; // この話の戦いで、声だけを録れたか
  async function finale(step) {
    await page.getByRole("heading", { name: "サビを取り戻した！" }).waitFor({ timeout: 15000 });
    await ready(500); await shot(step.id + "-result"); await fits(step.id);
    assert(!/\d点|100/.test((await page.locator(".sungcard, .mood").allInnerTexts()).join()), "点数は出さない");
    if (["b1", "e2b2"].includes(step.id)) await encore(step);
    if (await page.locator(".toend").count()) { taped = true; assert(await page.locator(".toend input").isChecked()); } else assert(!step.boss, "ボスの歌は、話のおわりに流せる " + (await page.locator(".result").textContent()));
    await press("冒険を続ける");
  }
  // アンコール: 声が届くと、出会った人が聴きに来る。点数もごほうびもない
  async function encore(step) {
    const was = await read(); await button(/アンコール/, false).click(); await fits("アンコールの前"); await shot(step.id + "-encore0");
    await sing(wail(0.6)); await press("歌う"); await page.locator(".came").waitFor({ timeout: 25000 }); await ready(600); await shot(step.id + "-encore"); await fits("アンコール"); assert.equal(await clear(page), "", "アンコール");
    await press("歌い終わった"); await page.locator(".thanks").waitFor(); await shot(step.id + "-encore2"); await fits("アンコールのあと");
    const now = await read(); assert(now.xp === was.xp && now.coin === was.coin && now.open.length === was.open.length, "アンコールに、ごほうびや記録はない");
  }
  const START = 1.23; // 向かい合う一枚のあとで、歌が始まる
  const MELODY = [57, 60, 62, 64, 62, 60, 59, 57], wail = (from) => Array.from({ length: 220 }, (_, i) => [from + i * 0.5 + Math.floor(i / 8) * 0.5, 0.44, MELODY[i % 8]]);
  // 自分の歌（伴奏なし）: 本人の曲で、声の響きとつながりだけで進む
  async function own(step) {
    await page.locator(".voicelane").waitFor({ timeout: 15000 });
    await page.locator(".vital .fin").waitFor(); await ready(400);
    const lane = await page.locator(".lanefoot button").first().boundingBox();
    assert(lane.y + lane.height <= H + 1 && lane.x + lane.width <= W + 1, "操作が画面に収まる");
    await page.getByText("歌いつづけて").waitFor({ timeout: 45000 }); await ready(700); await shot(step.id + "-hush");
    if (step.mask) assert.equal(await page.locator(".truth").count(), 0, "伴奏が消えている間は、本音の文を重ねない");
    await page.locator(".strike.big").waitFor({ timeout: 9000 });
    assert.equal(await button("最後のまねっこへ").count(), 0, "歌いきるまで、決着はつかない");
    await page.locator(".keepon.loose").waitFor({ timeout: 60000 }); await shot(step.id + "-loose"); assert.equal(await clear(page), "", "ほどけはじめた");
    await page.getByRole("button", { name: /歌いきった/ }).click({ timeout: 60000 }); await press("最後のまねっこへ", { timeout: 9000 });
  }
  // バーのある歌: 音符どおりの高さ（1オクターブ下）で歌う
  async function bars(step, song) {
    const sec = 60 / song.bpm;
    await ready(400); await shot(step.id + "-ready"); await fits(step.id + " 歌う前");
    // キーは、覚えた声の高さに合わせてある。手で変えると曲ごとに覚え、押せば声に合わせた値へ戻る
    const { voice } = await read(), key = keyFor(song.notes, voice), sign = (k) => "キー " + (k > 0 ? "+" + k : k), keys = page.getByRole("group", { name: "キー" });
    assert((await page.locator(".sabiat summary").innerText()).includes(sign(key)), "たたんだままでも、いまのキーが見える " + sign(key)); await page.locator(".sabiat summary").click(); assert((await keys.innerText()).includes(sign(key)), sign(key));
    if (voice) { const up = key < 6 ? 1 : -1, plus = button("キーを上げる"); await plus.scrollIntoViewIfNeeded(); await page.waitForTimeout(250); const was = await plus.boundingBox(); await button(up > 0 ? "キーを上げる" : "キーを下げる").click(); const is = await plus.boundingBox(); assert(Math.abs(was.x - is.x) < 1 && Math.abs(was.y - is.y) < 1, "キーのボタンは、押しても動かない " + JSON.stringify([was, is])); await keys.getByText("声に合わせる").waitFor(); assert((await keys.innerText()).includes(sign(key + up))); await keys.getByText("声に合わせる").click(); await keys.getByText("声に合わせた").waitFor(); assert((await keys.innerText()).includes(sign(key))); }
    if (["b2", "e2b2", "e3b1"].includes(step.id)) { // 声がまったく入らないとき: 歌う所の5秒で止めて、大きく知らせる
      await sing([]); await press("歌う"); await page.locator(".board").waitFor({ timeout: 20000 }); const t0 = Date.now(); await page.getByRole("heading", { name: "声が届いていません" }).waitFor({ timeout: 20000 });
      console.log(step.id, "声が入らないとき、知らせるまで", ((Date.now() - t0) / 1000).toFixed(1) + "秒（歌い出しの前を含む）"); await ready(400); await shot(step.id + "-deaf"); await fits(step.id + " 声が届かない"); await press("はじめから歌う"); await button("歌う").waitFor();
    }
    await sing(song.notes.map((n) => [0.12 + n.t * sec, n.len * sec * 0.96, n.p - 12 + key])); await page.evaluate((late) => { window.withBand = true; window.lateBy = late; }, step.id === "e2b2" ? 0.2 : 0); // 第2話は、声が0.2秒遅れて届くワイヤレスのイヤホンで歌う
    await press("歌う"); await page.locator(".versus").waitFor(); await ready(250); await shot(step.id + "-versus");
    await page.locator(".board").waitFor(); await ready(2500);
    const board = await page.locator(".board").boundingBox();
    assert(board.y + board.height <= H + 1 && board.height >= 120, "音程バーが画面に収まる");
    await page.evaluate(() => { window.__zero = null; clearInterval(window.__watch); window.__watch = setInterval(() => { const hp = document.querySelector(".foe .hp"), all = document.querySelectorAll(".phrases i").length; if (hp && all) { const past = document.querySelectorAll(".phrases .past").length; if (+hp.ariaValueNow === 0 && !window.__zero) window.__zero = [past, all]; window.__low = [+hp.ariaValueNow, +hp.ariaValueMax, past, all]; } }, 60); });
    await page.getByText("歌いつづけて").waitFor({ timeout: 90000 }); await shot(step.id + "-hush"); assert.equal(await clear(page), "", step.id);
    // 伴奏の消えている間に必殺技を押しても、歌は止まらない。つないだあとで出る
    const fin = page.locator(".vital .fin"), lit = await fin.isEnabled(); if (lit) { await fin.click({ force: true }); await page.locator(".finishcut").waitFor({ timeout: 15000 }); } console.log(step.id, lit ? "伴奏の消えている間に、必殺技を押した" : "必殺技は、まだたまっていない");
    await page.waitForFunction(() => !document.querySelector(".in-sing"), null, { timeout: 120000 }); await page.evaluate(() => { window.lateBy = 0; });
    const zero = await page.evaluate(() => (clearInterval(window.__watch), window.__zero)); console.log(step.id, "敵の残りが0になったフレーズ", zero?.join("/")); assert(zero && zero[0] >= zero[1] - 1, "さいごのフレーズまで、敵は倒れない " + zero);
  }
  const tab = (name) => page.getByRole("tab", { name }).click(), row = (title) => page.locator(".songs .song").filter({ has: page.locator("b", { hasText: new RegExp("^" + title) }) }).first();
  async function battle(step) {
    await page.getByRole("heading", { name: "歌う曲を選ぶ" }).waitFor();
    await ready(400); await shot(step.id + "-choose"); await fits(step.id + " 曲えらび");
    if (step.id === "b1") {
      // だれが決めるか: 相手が出すのはお題だけ。書いた歌の色は、自動で決まる
      await page.locator(".foefeel", { hasText: "はずむ歌がよく届く" }).waitFor();
      assert.equal(await page.locator(".jpop .names button").count(), 5, "J-POPの手がかり");
      await page.getByLabel("歌える曲を1曲書こう").or(page.getByLabel("新しく書く")).fill("小さな恋のうた");
      await page.locator(".names button", { hasText: "MONGOL800" }).waitFor();
      await press("書いて歌う");
      await page.locator(".fighting .songname").waitFor(); // 歌の色は自動で決まり、たずねない
      // 無音では何も進まず、記録もしない
      const was = await read();
      await button(/ほかの音/).click(); await sing([]); await press("歌う"); await page.getByText("声を待っています").waitFor({ timeout: 15000 }); await ready(2500); await press("歌い終わった");
      await page.getByRole("heading", { name: "声を測れませんでした" }).waitFor();
      const now = await read();
      assert(now.xp === was.xp && now.coin === was.coin && !now.open.length && !now.log.length && !now.won.b1, "無音では報酬も記録もない");
      // 遊び方は、説明の画面ではなく、歌っている間にロロが一言で教える
      await page.evaluate(() => { window.taught = []; new MutationObserver(() => { const t = document.querySelector(".keepon.clash")?.textContent.replaceAll("\u200b", ""); if (t && !window.taught.includes(t)) window.taught.push(t); }).observe(document.body, { childList: true, subtree: true, characterData: true }); });
      await sing(wail(7)); await press("もう一度歌う"); await press("歌う"); await own(step); await echo(step); await finale(step);
      const s = await read(), book = (await read("rpgSongs")).find((x) => x.title === "小さな恋のうた");
      assert(s.open.length === 1 && s.open[0].name === book.title && !("total" in s.open[0]) && !s.log.length, "自分の歌は、音程の記録と混ぜない");
      const taught = await page.evaluate(() => window.taught), knows = await read("rpgTaught"); console.log("ロロが教えたこと", JSON.stringify(taught), JSON.stringify(knows));
      assert(knows.includes("hit") && taught.some((t) => t.includes("声が攻撃になるよ")), "はじめて届いたときに、教える"); if (taught.some((t) => t.includes("歌いつづけて"))) assert(taught.some((t) => /盾になった|とぎれた|かわした|ひるんだ/.test(t)), "防げたか、防げなかったかを、伝える"); if (knows.includes("guard") && taught.some((t) => /防げる/.test(t))) assert(taught.some((t) => /盾になった|とぎれた/.test(t)), "見えないうちに、教えたことにしない");
      assert(book.hue === "wind" && book.n >= 1 && book.keep >= 1 && book.to.includes(step.enemy), JSON.stringify(book));
    } else if (step.id === "b2" || step.id === "e2b2") {
      const title = step.id === "b2" ? "桃太郎" : "あめふり", song = CLASSICS.find((s) => s.title === title);
      await tab("みんなの歌");
      if (step.id === "b2") assert.match(await page.locator(".songs .song").first().innerText(), /燃える歌[\s\S]*よく届く/, "敵の気持ちに合う歌が、先に並ぶ");
      else assert.equal(await page.locator(".songs em", { hasText: "よく届く" }).count(), 0, "本音が見えるまで、答えは教えない");
      await row(title).click();
      const truth = step.mask && page.locator(".truth").waitFor({ timeout: 90000 }).then(async () => { await shot("truth"); assert.equal(await clear(page), "", "本音の文"); return true; });
      await bars(step, song);
      if (step.mask) assert(await truth, "戦いの途中で、本音が見える");
      await echo(step); await finale(step);
      const { log } = await read();
      console.log(step.id, "実測の音程", log.at(-1).axes.acc); assert(log.at(-1).sid === song.id && log.at(-1).axes.acc > 0.8, "実測の音程 " + log.at(-1).axes.acc);
    } else if (step.id === "e2b1") { await row("帰り道|小さな恋のうた").click(); await button(/ほかの音/).click(); await sing(wail(7)); await press("歌う"); await own(step); await echo(step); await finale(step); }
    else if (step.id === "e2boss") { await press("声を出さずに物語だけ進める"); assert(!(await read()).won.e2boss, "歌わなかった戦いを、勝ちとは残さない"); }
    else if (step.steals) {
      // 黒くぬられた、いちばん大事なページ
      await button("黒くぬられた題").click(); await page.getByText("忘れるわけがない。").waitFor(); await shot("black");
      await page.locator(".songs .song").first().click(); await button(/ほかの音/).click(); await sing(wail(7)); await press("歌う"); await own(step); await echo(step); await finale(step);
    } else if (step.id === "e3b1") {
      await tab("この場面の歌"); await page.locator(".songs .song", { hasText: "ロロと覚えた歌" }).first().click(); await bars(step, SONGS.yoakeFull); await echo(step); await finale(step);
    } else {
      await tab("この場面の歌"); await page.locator(".songs .song").first().click();
      if (step.boss) await page.getByLabel("この端末に残す").check();
      await bars(step, SONGS[step.song]); await finale(step);
      assert((await read()).learned.includes(step.song), "歌った歌を覚える");
    }
  }
  // 町を歩いて、人と話し、テープを拾う
  async function walk() {
    // 矢印キーで歩く → 落とし物を拾う → となりの場面へ行って、人と話す → 道を戻る
    const near = (t) => page.waitForFunction((t) => document.querySelector(".pad .go")?.textContent.replace(/\u200b/g, "").includes(t), t, { timeout: 12000 }), tag = (k) => page.locator(`.tag[data-key="${k}"]`), arrive = (name) => page.waitForFunction((n) => document.querySelector(".placard")?.textContent.replace(/\u200b/g, "") === n && !document.querySelector(".is-fading"), name, { timeout: 20000 });
    await page.keyboard.down("ArrowRight"); await near("拾う"); await page.keyboard.up("ArrowRight"); await shot("walk");
    await page.locator(".pad .go").click(); await page.locator(".talkbox").click(); await page.locator(".talkbox").click();
    const s = await read(); assert(s.where[0] === "karaoke" && s.where[1] > 800 && s.tapes.length === 1, "歩いた分だけ進み、テープが残る");
    await tag("exit:pier").click(); await arrive("港の堤防"); await ready(500); await fits("町 堤防"); await shot("town-pier");
    await tag("man:ai").dispatchEvent("click"); // せまい画面では、歩いていくまで札が出ない
    await page.locator(".talkbox .nm").waitFor({ timeout: 15000 }); await shot("talk"); while (await page.locator(".talkbox").count()) { await page.locator(".talkbox").click(); await ready(60); }
    assert.deepEqual((await read()).met, ["ai"], "話した人が、出会った人に入る");
    await tag("exit:karaoke").click(); await arrive("夜明け横丁"); assert.equal((await read()).where[0], "karaoke", "来た道を、もどれる");
  }
  let walked = false;
  // ボス戦の前: セーブするかを聞く。第1話ではセーブし、ほかの話ではそのまま進む
  async function bossask(step) {
    await page.locator(".bossask").waitFor(); await ready(500); await shot(`ask-${step.id}`); await fits("ボス戦の前");
    if (step.ep > 1) return press("セーブせずに進む");
    await press("セーブする"); await press("ボス戦へ進む"); const s = await page.evaluate(() => JSON.parse(localStorage.rpgSlots)[0].s); assert.equal(s.at, STEPS.indexOf(step), "ボス戦の前の所が残る");
  }
  async function town(step) {
    // 町に出る前に、次にすることと行き先を見せる。閉じたあとも、上にずっと出ている
    const card = page.getByRole("dialog", { name: "次のミッション" }), bare = (t) => t.replace(/[\u200b\s]/g, ""), goal = page.locator(".town .goal.task");
    await page.locator(".town canvas").waitFor(); await card.waitFor(); await ready(500); await shot(`mission-${step.id}`); assert.equal(await page.locator(".gift").count(), 0, "ミッションの札に、知らせをかぶせない"); await fits("ミッションの札");
    const words = bare(await card.innerText()); assert(words.includes(bare(step.go)) && words.includes(bare(step.say).slice(0, 12)), "札に、することとロロのひとことが出る " + words);
    await press("出発する"); await card.waitFor({ state: "detached" }); await page.waitForFunction(() => { const g = document.querySelector(".town .goal.task"); return g && getComputedStyle(g).visibility === "visible" && !document.querySelector(".gift"); }, null, { timeout: 9000 }); await ready(400); await page.locator(".gift").waitFor({ state: "detached" }); const task = bare(await goal.innerText()); assert(task.includes(bare(step.go)), `歩いている間も、ミッションが見える ${step.go} / ${task}`);
    const tip = page.locator(".lolotip", { hasText: "案内してもらう" }); if (step.id === "alley" || step.id === "gate") { await tip.waitFor({ timeout: 9000 }); await shot(`tip-${step.id}`); await fits("ロロの案内"); }
    await ready(200); await shot(`town-${step.id}`); await fits("町");
    if (!walked && step.ep === 1) { walked = true; await walk(); }
    // 案内してもらうと、ロロについて歩くだけで、目的地に着く
    if (step.id === "gate") { await tip.click(); await page.locator(".lolotip", { hasText: /ついてきて/ }).waitFor({ timeout: 9000 }); await shot("led"); }
    else { await press("町の案内"); await page.locator(".townmap").waitFor(); await shot("map"); await page.locator(".townmap .goal").click(); } await page.waitForFunction(() => document.querySelector(".pad .go")?.textContent.replace(/\u200b/g, "").includes("進む") && !document.querySelector(".is-fading"), null, { timeout: 45000 }); await shot(`goal-${step.id}`);
    await Promise.any([page.locator(".pad .go").click(), page.locator(".town").waitFor({ state: "detached", timeout: 30000 })]); // 押す前に、案内で着いて、自動で先へ進むこともある
  }

  // ── 通しで遊ぶ ──
  await ready(700); await shot("title"); await fits("表紙");
  if (FROM > 0) await enter(page);
  else if (EP <= 1) {
    await press(HERO === "hero_f" ? "ポニーテールの主人公" : "黒髪の主人公");
    await menu(page); await ready(600); await shot("menu"); await fits("えらぶ画面"); await press("第1話をはじめる");
    await page.getByRole("dialog", { name: "はじめる前に" }).waitFor(); await fits("agree"); await shot("agree"); await press("戻る"); assert.equal(await page.evaluate(() => localStorage.rpgAgreed), undefined); await press("第1話をはじめる"); await press("同意してはじめる");
    // はじまりの映像: ひとつずつ見て、最後は待つだけで題字へ
    for (const [k, cls] of ["shop", "last", "tape", "dawn"].entries()) { await page.locator(cls === "last" ? ".op-shop.dim" : `.op-${cls}.on`).waitFor({ timeout: 9000 }); await page.waitForTimeout(1100); await shot("opening-" + k); await fits("はじまり"); }
    await page.locator(".epcard").waitFor({ timeout: 6000 });
  } else if (EP > MADE) await enter(page, "町を歩く"); else { await menu(page); await button(`第${EP}話をはじめる`).click(); }
  for (let ep = EP || 1; ep <= Math.min(EP || MADE, MADE); ep++) {
    if (!(FROM > firstOf(ep))) {
      if (await page.locator(".epcard .before").count()) { await shot(`card-${ep}`); await page.locator(".epcard").click(); }
      await page.locator(".epcard h1", { hasText: EPISODES[ep - 1][0] }).waitFor(); await shot(`card-${ep}-title`); await page.locator(".epcard").click();
    }
    for (const [k, step] of STEPS.entries()) {
      if (step.ep !== ep || k < FROM) continue;
      if (step.place) await town(step);
      if (step.type === "story") await story(step, k);
      else if (step.type === "puzzle") await puzzle(step);
      else if (step.type === "dojo") await dojo(step);
      else if (step.type === "count") await count(step);
      else if (step.type === "hum") await hum(step);
      else if (step.type === "book") { await page.getByLabel("十八番").fill("帰り道"); await shot("book"); await fits("歌本"); await press("歌本に書く"); await page.getByText("書いた").waitFor(); }
      else if (step.type === "guess") { await button(step.choices[2]).click(); await press("封をする"); await page.getByText("開けられます").waitFor(); await shot("guess"); await press("先へ進む"); }
      else { if (step.boss && k > FROM) await bossask(step); await battle(step); }
    }
    // 結び: 黒 →（自分の声）→ 題字 → 次回
    await page.locator(".endtitle").waitFor({ timeout: 12000 });
    // 戦いで録れた自分の声が、題字の前に流れる（メモリーの中だけ）
    if (taped) { taped = false; await page.locator(".endtitle .mine").waitFor({ timeout: 9000 }); await page.waitForTimeout(4200); await shot(`mine-${ep}`); const h = await page.evaluate(() => [...document.querySelectorAll(".mine i")].map((e) => +e.style.getPropertyValue("--h"))); assert(h.length > 30 && Math.max(...h) > 0.5, "声の線が出る"); }
    await page.locator(".endtitle.s1 .credit").waitFor({ timeout: 45000 }); await shot(`credit-${ep}`);
    // 次の話の予告編: ひとりでに始まり、押すと次へ。第1話だけは、最後まで見る
    await page.locator(".preview.on video").waitFor({ timeout: 12000 }); await page.waitForTimeout(1500); await shot(`film-${ep}`); { const v = await page.evaluate(() => { const v = document.querySelector(".preview video"); return [v.currentTime, v.paused, v.muted, v.duration, v.videoWidth < v.videoHeight, innerWidth < innerHeight]; }); assert(v[0] > 0.5 && !v[1] && v[2] && v[3] > 9.5 && v[3] < 11.6 && v[4] === v[5], "予告編 " + v); }
    if (ep > 1) await page.locator(".endtitle").click();
    await page.locator(".nextep").waitFor({ timeout: 14000 }); await ready(700); await shot(`next-${ep}`); await fits("次回");
    // みんなに知らせる: 投稿する画面へのリンクだけ。開いただけでは、どこにも送らない
    { await button(/歌いきったことを知らせる/).click(); const box = page.getByRole("dialog"); await box.getByRole("link", { name: "画像を保存" }).waitFor(); await ready(300); await shot(`post-${ep}`);
      const [x, f] = await Promise.all(["X に投稿", /Facebook/].map((n) => box.getByRole("link", { name: n }).getAttribute("href"))); assert(x.startsWith("https://x.com/intent/post?") && decodeURIComponent(x.replaceAll("+", " ")).match(new RegExp(`第${ep}話|episode ${ep}\\.`)) && f.startsWith("https://www.facebook.com/sharer/sharer.php?u=https%3A%2F%2Fsabidorobou"), x + f);
      assert.equal(await box.evaluate((d) => [d.scrollWidth - d.clientWidth > 0 && "横にはみ出す", ...[...d.querySelectorAll("a,button")].filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent)].filter(Boolean).join()), "", "投稿の画面");
      await box.getByLabel("画像に名前を入れる").uncheck(); await ready(400); await shot(`post-${ep}b`); await box.getByRole("button", { name: "閉じる" }).click(); }
    const s = await read(); assert.equal(s.best, lastOf(ep) + 1, `第${ep}話を終えた`);
    if ((EP && ep > 1) || ep === MADE) break;
    await button(/次の話へ/).click();
    // 第1話のあとだけ、三つのアンケート。答えると第2話が開き、もう聞かれない
    if (ep === 1) {
      await page.locator(".poll").waitFor(); await ready(400); await shot("poll"); await fits("アンケート"); assert.equal((await read()).asked, 0); await press("戻る"); await enter(page, "町を歩く"); await page.locator(".town .goal.next").waitFor(); assert.equal(await page.locator(".town .pad .go", { hasText: "進む" }).count(), 0); await ready(500); await shot("poll-town"); await fits("答える前の町"); await page.locator(".town .goal.next").click();
      const go = page.locator(".poll .go"); for (const n of ["とても楽しかった", "はずかしかった", "歌の戦い"]) { assert(await go.isDisabled(), "三つえらぶまで、開かない"); await press(n); } await page.getByLabel(/ひとこと/).fill("ドキドキした"); await press("第2話を開く"); await page.locator(".epcard").waitFor(); assert((await read()).asked > 1e12); assert.deepEqual(poll, [{ kind: "poll", pick: [0, 1, 1], text: "ドキドキした" }]);
      if (EP) { await page.waitForFunction(() => !localStorage.rpgPoll); await page.reload(); await page.locator(".rpg.title").waitFor(); assert.equal(await page.getByText("アンケート").count(), 0, "もう聞かない"); await menu(page); await button("第2話をはじめる").click(); await page.locator(".epcard").waitFor(); assert.equal(poll.length, 1); }
    }
    if (EP) break;
  }
  if (!EP || EP === MADE) { assert((await page.locator(".nextep").innerText()).includes("制作中"), "まだない話は、制作中と書く"); assert.equal((await read()).guess.e3guess.text, "音無先生"); }
  if (EP && EP <= MADE) { if (EP === 2) await button(/次の話へ/).waitFor(); }
  else {
    // ── 町の中 ──
    if (!EP) await press("町を歩く");
    const into = async (n) => { await press("町の案内"); await press(n); await ready(500); await shot(n); await fits(n); }, leave = () => press("町へ戻る");
    await ready(600);
    // 好きな曲で戦う: 定番の曲
    await into("カラオケ夜明け"); await tab("みんなの歌"); await row("ロンドン橋").click();
    const q = CLASSICS.find((x) => x.title === "ロンドン橋"), qs = 60 / q.bpm;
    const qk = keyFor(q.notes, (await read()).voice); await sing(q.notes.map((n) => [START + n.t * qs, n.len * qs * 0.96, n.p - 12 + qk])); await press("歌う");
    await page.getByRole("heading", { name: "祓った" }).waitFor({ timeout: 60000 }); await ready(300); await shot("free-result"); await fits("好きな曲の結果");
    await press("終わる"); await page.locator(".town").waitFor(); await ready(500);
    await into("記憶の図書館");
    await page.getByText(new RegExp(`手帳（${EP ? 6 : 20} / 20）`)).waitFor();
    if (!EP) { await page.getByLabel("はじめての歌声").waitFor(); await button(/歌声を削除/).click(); await page.getByText("まだありません").waitFor(); }
    await leave();
    await into("楽器工房"); await press("夜光貨 90 と交換"); await press("装備する", { timeout: 3000 }).catch(() => button("装備する").first().click()); await leave();
    assert.equal((await read()).equip.mic, "mic1");
    await press("持ち物"); await ready(500); await shot("status"); await fits("持ち物");
    const radar = async () => { await press("ほんとうの歌声"); return page.locator(".radar5").textContent(); }, voice = await radar();
    await page.evaluate(() => { const s = JSON.parse(localStorage.rpg); s.xp = 9999; localStorage.rpg = JSON.stringify(s); });
    await page.reload(); await enter(page, "町を歩く"); await press("持ち物"); await ready(500);
    assert.equal(await radar(), voice, "レベルを上げても、ほんとうの歌声は変わらない"); await leave();
    // 技の稽古: しゃくり
    await into("コブシ道場"); await button(/しゃくり/).click();
    const up = []; for (const a of [0.5, 3]) { for (let i = 0; i < 12; i++) up.push([a + i * 0.02, 0.02, 53 + i / 6]); up.push([a + 0.24, 1.1, 55]); }
    await sing(up.map(([a, l, p]) => [a + 0.1 + 4 + 0.3 + 1.8, l, p])); await press("稽古をはじめる"); await page.getByRole("heading", { name: /合格/ }).waitFor({ timeout: 20000 }); await shot("tech");
    await press("戻る"); await press("戻る"); await press("メニュー"); await press("表紙へ戻る"); await page.locator(".rpg.title").waitFor(); await ready(500); await shot("home");
    assert.equal(await page.getByText("SINGLO").count(), 0);
  }
  assert.equal(await laps(page), "", "歌っている間、文字が重ならない");
  assert.deepEqual(errors, []); assert.deepEqual(out, [], "外へ何も送らない");
  console.log("rpg ui: ok", W + "x" + H, EP ? "EP " + EP : "全部");
} catch (e) { if (SHOT) await browser.contexts()[0]?.pages()[0]?.screenshot({ path: SHOT + "-fail.png" }).catch(() => {}); throw e; } finally { await browser.close(); }
