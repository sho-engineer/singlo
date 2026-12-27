// BASE=http://localhost:3010 [SIZES="390x844 …"] [SHOT=dir] node rpg/slots.ui.test.js: 自分で残すセーブと、ボス戦の前の「セーブしますか？」
import assert from "node:assert/strict"; import { createRequire } from "node:module"; import { menu, plain } from "./check.js"; import { STEPS } from "./story.js";
const { chromium } = createRequire("/")("playwright"), BASE = process.env.BASE || "http://localhost:3010", SIZES = (process.env.SIZES || "390x844 844x390 320x568 1280x800").split(" "), at = (id) => STEPS.findIndex((s) => s.id === id), browser = await chromium.launch();
const flat = (s) => s.replace(/[\u200b\s]+/g, " ");
async function run(size) {
  const [width, height] = size.split("x").map(Number), context = await browser.newContext({ viewport: { width, height }, locale: "ja-JP", serviceWorkers: "block" }), page = await context.newPage(), errors = []; page.setDefaultTimeout(20000); page.on("pageerror", (e) => errors.push(String(e))); plain(page, true);
  const shot = (n) => process.env.SHOT && page.screenshot({ path: `${process.env.SHOT}/slots-${n}-${size}.png` }), read = (k = "rpg") => page.evaluate((k) => JSON.parse(localStorage[k] || "null"), k);
  // ボタンが、画面の外や、ほかのボタンの上にない
  const neat = async (scope, name) => { const bad = await page.evaluate((scope) => { const r = [...document.querySelectorAll(scope + " button")].filter((b) => b.offsetParent).map((b) => [b.innerText.trim() || b.getAttribute("aria-label"), b.getBoundingClientRect(), b.scrollWidth > b.clientWidth + 1]), out = []; r.forEach(([n, a, cut], i) => { if (a.left < 0 || a.right > innerWidth + 0.5) out.push("外: " + n); if (cut) out.push("切れ: " + n); if (a.height < 40) out.push("低い: " + n); for (const [m, b] of r.slice(i + 1)) if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`重なり: ${n} × ${m}`); }); if (document.documentElement.scrollWidth > innerWidth + 1) out.push("横にはみ出す"); return out; }, scope); assert.deepEqual(bad, [], `${size} ${name}`); };
  await page.addInitScript(([a]) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpg ??= JSON.stringify({ v: 4, name: "ミナト", hero: "hero_m", at: a, best: a, xp: 60, won: { b1: true }, clues: ["clock"], items: ["mic0", "wear0"], equip: { mic: "mic0", wear: "wear0" }, asked: 1 }); }, [at("both")]);
  await page.goto(BASE + "/app/"); await menu(page); await page.waitForTimeout(500); await neat(".menu nav", "えらぶ画面"); await shot("menu");
  // えらぶ画面から: 空きにセーブ
  await page.getByRole("button", { name: "セーブ", exact: true }).click(); await page.getByText("空き").first().waitFor(); assert.equal(await page.getByText("空き").count(), 3); await neat(".slots", "空のとき"); await shot("empty");
  await page.getByRole("button", { name: "セーブ1にセーブ" }).click(); await page.getByText("セーブしました").waitFor(); assert.match(flat(await page.locator(".slots li").first().innerText()), /第1話.*ミナト.*Lv\.\d/); await neat(".slots", "残したあと"); await shot("kept"); assert.equal((await read("rpgSlots"))[0].s.at, at("both"));
  await page.getByRole("button", { name: "戻る" }).click(); await page.locator(".rpg.menu").waitFor();
  // 先へ進んでから、ボスの前まで。話を読み進めると、戦いの前に聞かれる
  await page.evaluate((a) => { const s = JSON.parse(localStorage.rpg); Object.assign(s, { at: a, best: a, xp: 200 }); s.won = { b1: true, b2: true, b3: true, e2boss: true }; localStorage.rpg = JSON.stringify(s); }, at("e3me")); await page.reload(); await menu(page); await page.locator(".menu form .go").click();
  const ask = page.locator(".bossask");
  for (let i = 0; i < 200 && !(await ask.count()); i++) { await page.keyboard.press("Enter"); await page.waitForTimeout(90); }
  await ask.waitFor(); await page.waitForTimeout(500); assert.match(flat(await ask.innerText()), /この先は ?ボス戦です.*セーブしますか？/); await neat(".bossask .slip", "ボスの前"); await shot("ask");
  assert.equal(await ask.getByRole("radio", { checked: true }).innerText().then(flat).then((t) => /空き/.test(t)), true, "空いている所が、はじめから選んである");
  { const hid = await page.evaluate(() => { const s = document.querySelector(".bossask .slip"), a = s.getBoundingClientRect(), go = [...s.querySelectorAll(".acts button")].map((b) => b.getBoundingClientRect()); return [a.top, innerHeight - a.bottom, ...go.map((g) => innerHeight - g.bottom)].map(Math.round); }); assert(hid.every((v) => v >= 0), `${size} ボスの前の板が、画面におさまる ${hid}`); }
  await ask.getByRole("radio").first().click(); assert.equal(await ask.locator(".go").innerText().then((t) => flat(t).trim()), "上書きしてセーブ"); await ask.getByRole("radio").nth(1).click();
  await ask.getByRole("button", { name: "セーブする" }).click(); await ask.getByText("セーブしました").waitFor(); await shot("asked"); assert.equal((await read("rpgSlots"))[1].s.at, at("e3boss"));
  await ask.getByRole("button", { name: "ボス戦へ進む" }).click(); await page.locator(".rpg.choose").waitFor();
  // 前のセーブに戻る: 一度たしかめてから、すぐ続きが始まる
  await page.goto(BASE + "/app/"); await menu(page); await page.getByRole("button", { name: "セーブ", exact: true }).click(); await page.getByRole("button", { name: "セーブ1から再開" }).click(); await page.getByText("いまの続きは消えます").waitFor(); await neat(".slots", "たしかめる"); await shot("sure");
  await page.getByRole("button", { name: "やめる" }).click(); assert.equal((await read()).at, at("e3boss")); await page.getByRole("button", { name: "セーブ2に上書き" }).click(); await page.getByText("前のセーブは消えます").waitFor(); await page.getByRole("button", { name: "やめる" }).click();
  await page.getByRole("button", { name: "セーブ1から再開" }).click(); await page.getByRole("button", { name: "ここまで戻る" }).click(); await page.waitForFunction((a) => JSON.parse(localStorage.rpg).at === a, at("both")); await page.locator(".slots").waitFor({ state: "detached" }); const s = await read(); assert.equal(s.xp, 60); assert.equal(s.best, at("both")); assert(!s.won.b2); await page.waitForTimeout(600); await shot("back");
  assert.deepEqual(errors, []); await context.close(); console.log(size, "slots ui ok");
}
while (SIZES.length) await Promise.all(SIZES.splice(0, 2).map(run)); await browser.close();
