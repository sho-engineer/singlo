// node rpg/safe.ui.test.js（サーバー起動後）: こわれた保存でも始まる。画面が止まっても、続きから始められる。プライバシーのページ
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
const W = +(process.env.W || 1280), H = +(process.env.H || 720), SHOT = process.env.SHOT, BASE = process.env.BASE || "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
try {
  const open = async (init, path = "/app/?count") => { const c = await browser.newContext({ viewport: { width: W, height: H }, serviceWorkers: "block" }), p = await c.newPage(), sent = []; p.setDefaultTimeout(8000); await p.exposeFunction("__sent", (x) => sent.push(JSON.parse(x))); await p.addInitScript(() => { const send = navigator.sendBeacon.bind(navigator); navigator.sendBeacon = (u, b) => { b.text().then(window.__sent); return send(u, b); }; }); if (init) await p.addInitScript(init); await p.goto(BASE + path); return [p, sent, c]; }, shot = async (p, n, full) => SHOT && p.screenshot({ path: `${SHOT}-${n}.png`, fullPage: !!full });
  // 形のちがう値が入っていても、表紙が出る
  { const [p, sent, c] = await open(() => { localStorage.rpg ??= JSON.stringify({ v: 4, name: "ソラ", hero: "hero_m", at: 3, best: 3, stars: null, clues: "x", xp: "多い", items: {}, log: null }); }); await p.getByRole("button", { name: "つづきから" }).waitFor(); assert(!sent.some((x) => x.of === "err"), JSON.stringify(sent)); await c.close(); }
  // 画面が止まったとき: 案内が出て、場所だけが届く。二度目からは、最初からも選べる
  { const [p, sent, c] = await open(() => { localStorage.rpg ??= JSON.stringify({ v: 4, name: "ソラ", hero: "hero_m", at: 3, best: 3, clues: [] }); const f = Object.entries; if (!sessionStorage.fixed) Object.entries = function (o) { if (o && o.clock && document.querySelector(".rpg.title")) throw new Error("test 'ソラ' https://a.example/b 12345"); return f(o); }; });
    // 手帳を開くところで止まるように、手がかりを1つ足してから開きなおす
    await p.evaluate(() => { const s = JSON.parse(localStorage.rpg); s.clues = ["clock"]; localStorage.rpg = JSON.stringify(s); }); await p.reload(); await p.getByRole("button", { name: /プロローグ|つづき/ }).first().click({ timeout: 1500 }).catch(() => {});
    if (!(await p.getByRole("alert").isVisible().catch(() => false))) { await p.evaluate(() => { document.querySelector("button.gear")?.click(); }); await p.getByRole("button", { name: "もどる" }).click(); }
    await p.getByRole("heading", { name: "画面が、止まってしまいました" }).waitFor(); await shot(p, "stop"); for (let i = 0; i < 40 && !sent.some((x) => x.of === "err"); i++) await p.waitForTimeout(100);
    const e = sent.find((x) => x.of === "err"); assert.equal(e.kind, "stop"); assert(!/ソラ|example|12345/.test(JSON.stringify(e)), JSON.stringify(e)); assert.equal(await p.evaluate(() => JSON.parse(localStorage.rpg).best), 3, "続きは残る");
    await p.evaluate(() => (sessionStorage.fixed = 1)); await p.getByRole("button", { name: "続きからはじめる" }).click(); await p.getByRole("button", { name: "つづきから" }).waitFor(); await c.close(); }
  // 始めるのに要る部品を読みそこねたとき: 1回だけなら、読み直して表紙が出る。ずっとだめなら、案内とボタンが出て、直れば始まる
  for (const lost of [1, Infinity]) { const c = await browser.newContext({ viewport: { width: W, height: H }, serviceWorkers: "block" }), p = await c.newPage(); p.setDefaultTimeout(12000); let n = 0, off = lost; await p.route(/\/assets\/app-[^/]*\.js$/, (r) => (++n > off ? r.continue() : r.abort("connectionreset"))); await p.goto(BASE + "/app/");
    if (lost > 1) { const b = p.getByRole("button", { name: "もう一度、読みこむ" }); await b.waitFor(); assert.equal(n, 3, "自動の読み直しは2回まで"); await p.getByRole("alert").getByText("うまく、読みこめませんでした。").waitFor(); assert(await p.evaluate(() => { const r = document.querySelector(".boot button").getBoundingClientRect(); return r.height >= 44 && r.left >= 0 && r.right <= innerWidth && document.documentElement.scrollWidth <= innerWidth; }), "ボタンが画面に収まる"); await shot(p, "lost"); off = 0; await b.click(); }
    await p.locator("button.go").first().waitFor(); assert(!(await p.locator(".boot").count())); await c.close(); }
  // プライバシーのページ: 横にはみ出さない・言葉の切りかえ・質問が送れて返事を待つ・端末の記録を消せる
  { const [p, , c] = await open(() => { localStorage.rpg ??= "{}"; }, "/privacy/"), fit = async (n) => assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), "はみ出さない: " + n);
    await p.getByRole("heading", { name: "プライバシーと利用のきまり" }).waitFor(); await fit("ja"); await shot(p, "privacy", true); for (const h of ["https://www.youtube.com/t/terms", "https://policies.google.com/privacy", "https://security.google.com/settings/security/permissions"]) assert(await p.locator(`#ja a[href="${h}"]`).count(), h);
    await p.getByRole("button", { name: "English" }).click(); await p.getByRole("heading", { name: "Privacy and terms" }).waitFor(); await fit("en"); await shot(p, "privacy-en", true); assert.match(p.url(), /lang=en/); await p.getByRole("button", { name: "日本語" }).click();
    await p.getByLabel("質問の内容").fill("年齢は、送られますか"); await p.getByRole("button", { name: "送る" }).click(); await p.getByText("届きました。返事が来たら、下に出ます。").waitFor(); await p.locator("#ja .mine").getByText("返事を待っています").waitFor();
    await p.getByRole("button", { name: "この端末の記録を、すべて消す" }).click(); await p.getByRole("button", { name: "やめる" }).click(); assert.equal(await p.evaluate(() => localStorage.rpg), "{}"); await p.getByRole("button", { name: "この端末の記録を、すべて消す" }).click(); await p.getByRole("button", { name: "すべて消す", exact: true }).click(); await p.getByText("消しました。").waitFor(); assert.equal(await p.evaluate(() => localStorage.length), 0);
    const r = await p.request.get(BASE + "/licenses.txt"); assert(r.ok()); assert.match(await r.text(), /react 19[\s\S]*Permission is hereby granted[\s\S]*SIL OPEN FONT LICENSE/i); await c.close(); }
  console.log("safe ui: ok", W + "x" + H);
} finally { await browser.close(); }
