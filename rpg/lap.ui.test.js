// 歌っている間に出る文字（数字・追撃・相手の言葉・攻撃の予告・本当の気持ち・題名…）の、起こりうる組み合わせを全部ならべて、重なりと、画面からのはみ出しを測る（サーバー起動後）
//   BASE=http://localhost:3000 [SIZES="320x568 844x390"] node rpg/lap.ui.test.js
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { big, enter, fakeMic, plain } from "./check.js";
import { STEPS } from "./story.js";
const BASE = process.env.BASE || "http://localhost:3000", SIZES = process.env.SIZES || "320x568 360x640 375x553 390x664 412x730 390x844 412x915 568x320 667x331 667x375 780x300 800x360 814x370 740x360 844x390 932x430 768x1024 1024x768 1280x720";
const file = (n) => readFileSync(new URL(n, import.meta.url), "utf8"), src = file("./open.ui.test.js"), API = src.slice(src.indexOf("const API = `") + 13, src.indexOf("`;\nconst browser")), ID = "M7lc1UVf-VE", at = (id) => STEPS.findIndex((s) => s.id === id);
const b = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium", args: ["--use-fake-ui-for-media-stream", "--autoplay-policy=no-user-gesture-required"] }), bad = [];
const W = file("./words.js"), strs = (t) => [...t.matchAll(/"([^"]+)"/g)].map((m) => m[1]), LF = strs(W.slice(W.indexOf("const FOE"), W.indexOf("const MATE"))).sort((x, y) => y.length - x.length)[0], LM = strs(W.slice(W.indexOf("const MATE"), W.indexOf("export const said"))).sort((x, y) => y.length - x.length)[0];
const measure = async ([foe, how, longFoe, longMate]) => {
  const root = document.querySelector(".rpg"), shot = root.cloneNode(true); root.style.display = "none"; root.after(shot);
  const E = shot.querySelector(".enemy"); E.querySelectorAll(":scope > :is(.keepon,.strike,.chain,.telop,.until,.cutin,.sabicut,.finish,.danger)").forEach((e) => e.remove());
  const el = (h) => { const t = document.createElement("template"); t.innerHTML = h; return t.content.firstElementChild; };
  const BAND = {
    truth: `<div class="keepon truth"><small>ほんとうの気持ちは</small><b>「きづいて、ほしかった」</b><span class="hue water">水</span></div>`,
    talk: `<div class="keepon talk"><small>${foe}</small><b>${longFoe}</b></div>`,
    mate: `<div class="keepon talk mate"><small>藍</small><b>${longMate}</b></div>`,
    loose: `<div class="keepon loose"><b>ほどけはじめた</b><small>最後まで歌いきれ</small></div>`,
    hush: `<div class="keepon"><b>歌いつづけて</b><i><u style="width:60%"></u></i></div>`, soon: `<div class="keepon"><b>${how === "own" ? "声をのみこみに来る" : "伴奏が消える"}</b></div>`,
    warn: `<div class="keepon clash warn" style="--left:.5"><div class="row"><small>${foe}の</small><b>ツギノヒト</b></div><i><u style="width:50%"></u></i><p><em class="coach">ロロ</em>歌いつづけて。声が盾になるよ</p></div>`,
    guide: `<div class="keepon clash said good mate"><div class="row"><small>ロロ</small><b>それ！　声が盾になった</b></div></div>`,
    guide2: `<div class="keepon clash said mate"><div class="row"><small>ロロ</small><b>届いた！　声が攻撃になるよ</b></div></div>`,
    aid: `<div class="keepon clash said best aid"><img class="riku" src="/rpg/riku.webp" alt=""><div class="row"><small>陸の</small><b>合いの手</b><span>ツギノヒトを止めた</span></div></div>`,
    aid2: `<div class="keepon clash said best aid"><img class="lolo" src="/rpg/lolo.webp" alt=""><div class="row"><small>ロロの</small><b>ひびき</b><span>歌の力がたまった</span></div></div>`,
    fin: `<div class="keepon clash said best"><div class="row"><small>ロロ　「歌の力が満ちた！」</small><b>必殺技を押せ</b></div></div>`,
    said: `<div class="keepon clash said bad"><div class="row"><small>声がとぎれた</small><b>ツギノヒト<em>−24</em></b></div></div>`,
    kneel: `<div class="keepon clash kneel"><small>まだ終わっていない</small><b>声を出して立て</b><i><u style="width:40%"></u></i></div>`,
    deaf: `<div class="keepon deafband"><b>声が届いていません</b><small>口元をマイクに近づけて</small></div>`,
    telop: `<p class="telop"><b>おぼろ月夜のむこうがわ</b><small>作詞　試験の人</small><small>うた　ミナト</small></p>`, until: `<p class="until">サビまで<b>12</b></p>`,
    cut: `<div class="cutin" style="--c:#2e9e8f"><img src="/rpg/hero_f.webp" alt="" class="hero_f"><div><small>ビブラート</small><b>さざなみ</b></div></div>`, // 技の一枚と、必殺技の一枚（題が短いほど、字が大きい）
    fcut: `<div class="cutin finishcut" style="--c:#c23c17"><img src="/rpg/hero_f.webp" alt="" class="hero_f"><div><small style="--n:3">桃太郎</small><b>サビ返し・烈火</b></div></div>`,
    fcut2: `<div class="cutin finishcut" style="--c:#c23c17"><img src="/rpg/hero_f.webp" alt="" class="hero_f"><div><small style="--n:11">おぼろ月夜のむこうがわ</small><b>サビ返し・烈火</b></div></div>` };
  const HIT = { big: `<p class="strike great big">歌いきった！<b>729</b></p>`, hit: `<p class="strike great">クリティカル<b>147</b></p>`, long: `<p class="strike yellow">とどめの力をためた<b>144</b></p>`, baton: `<p class="strike yellow">バトンがつながった<b>100%</b></p>`, chain: `<p class="chain"><b>20</b>必殺の構え</p>`, "big+chain": 0, "hit+chain": 0, none: 0 };
  if (how === "book") { delete BAND.until; delete BAND.deaf; } else for (const k of Object.keys(HIT)) if (k.includes("chain")) delete HIT[k];
  const boxes = (e) => { if (e.matches(".close, .pause, .hp")) { const q = e.getBoundingClientRect(), k = 3; return [{ l: q.left + k, t: q.top + k, r: q.right - k, b: q.bottom - k }]; } const o = [], w = document.createTreeWalker(e, 4); while (w.nextNode()) { if (!w.currentNode.data.replace(/\u200b/g, "").trim()) continue; const g = document.createRange(); g.selectNodeContents(w.currentNode); for (const q of g.getClientRects()) if (q.width > 2) o.push({ l: q.left, t: q.top, r: q.right, b: q.bottom }); } return o; };
  const seen = (e) => { let o = 1; for (let p = e; p; p = p.parentElement) o *= +getComputedStyle(p).opacity; return o > 0.35 && e.checkVisibility({ visibilityProperty: true }); };
  const N = [".strike", ".chain", ".telop", ".keepon", ".until", ".cutin", ".foe", ".hp", ".pause", ".vital", ".close"], out = {};
  for (const [bn, bh] of [...Object.entries(BAND), ["なし", ""]]) for (const hn of Object.keys(HIT)) {
    if (bn.includes("cut") && !["hit", "none"].includes(hn)) continue; // 一枚絵の間、数字の札は隠れている
    const add = [bh, ...hn.split("+").map((k) => HIT[k])].filter(Boolean).map(el); add.forEach((e) => E.append(e)); await new Promise((r) => setTimeout(r)); // 改行の印（breaks.js）がつくのを待つ
    for (const f of [0.03, 0.1, 0.2, 0.45, 0.7, 0.85]) {
      add.flatMap((e) => e.getAnimations({ subtree: true })).forEach((a) => { try { a.pause(); const d = a.effect.getComputedTiming(); a.currentTime = d.delay + (d.duration || 0) * f; } catch { /* 終わりのない動き */ } });
      const l = N.flatMap((k) => [...shot.querySelectorAll(k)].filter(seen).map((e) => ({ k, e, b: boxes(e) }))).filter((x) => x.b.length);
      for (const [i, p] of l.entries()) {
        if ((p.k === ".cutin" ? f === 0.45 : f > 0.5) && add.includes(p.e)) for (const x of p.b) if (x.l < -2 || x.r > innerWidth + 2 || x.t < -2) out[`${bn}+${hn} ${p.k} 画面の外`] = [x.l, x.t, x.r].map(Math.round).join(); else if (getComputedStyle(E).overflow === "hidden" && E.contains(p.e)) { const z = E.getBoundingClientRect(); if (x.l < z.left + 3 || x.r > z.right - 3) out[`${bn}+${hn} ${p.k} 絵のはしで切れる`] = [x.l, x.r, z.left, z.right].map(Math.round).join(); }
        for (const q of l.slice(i + 1)) { if (p.k === q.k || p.e.contains(q.e) || q.e.contains(p.e) || !(add.includes(p.e) || add.includes(q.e)) || ([p.k, q.k].includes(".cutin") && f !== 0.45)) continue; /* 一枚絵は、止まって見えるところで測る */ for (const x of p.b) for (const y of q.b) { const w = Math.min(x.r, y.r) - Math.max(x.l, y.l), h = Math.min(x.b, y.b) - Math.max(x.t, y.t); if (w >= 4 && h >= 4) out[`${bn}+${hn} ${p.k}×${q.k}`] = `${Math.round(w)}x${Math.round(h)}`; } }
      }
    }
    add.forEach((e) => e.remove());
  }
  const w = document.createTreeWalker(root, 4); while (w.nextNode()) if (/^(NaN|undefined|null|false)$/.test(w.currentNode.data) || (w.currentNode.data === "0" && w.currentNode.parentElement.matches("div, section"))) out["消し忘れ " + w.currentNode.data] = w.currentNode.parentElement.className;
  return out;
};
const go = async ([w, h], id, how) => { const c = await b.newContext({ viewport: { width: w, height: h }, serviceWorkers: "block", locale: "ja-JP", hasTouch: w < 900 }); await big(c); const p = await c.newPage(), tag = `${w}x${h}-${id}-${how}`; plain(p); p.setDefaultTimeout(9000);
  try { await p.addInitScript(fakeMic); await p.route("https://www.youtube.com/iframe_api", (r) => r.fulfill({ contentType: "text/javascript", body: API })); await p.route("https://www.youtube-nocookie.com/**", (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: "<body style='background:#ffd84a'>代役の動画" }));
    await p.route("**/api/youtube*", (r) => r.fulfill({ json: new URL(r.request().url()).searchParams.get("q") ? [{ id: ID, title: "試験の曲 カラオケ", channel: "試験", image: "/rpg/port.webp" }] : { enabled: true } })); await p.route("**/api/spot*", (r) => r.fulfill({ json: {} }));
    await p.addInitScript((at) => { localStorage.rpgAgreed = "2026-12-25"; localStorage.rpgPhones = "0"; localStorage.rpg ??= JSON.stringify({ v: 4, name: "ミナト", hero: "hero_f", at, best: at, won: { b1: true }, asked: 1, xp: 80, clues: [], met: [], voice: { low: 52, mid: 60, high: 69, at: 1 } }); }, at(id));
    await p.goto(BASE + "/app/"); await enter(p); await p.waitForTimeout(700);
    if (how === "book") { await p.getByRole("tab", { name: "この場面の歌" }).click(); await p.waitForTimeout(250); await p.locator(".songs .song").first().click(); }
    else { await p.locator("#newsong").fill("試験の曲"); await p.getByRole("button", { name: "書いて歌う" }).click(); await p.waitForTimeout(400); if (how === "own") await p.getByRole("button", { name: /^ほかの音/ }).click(); else { await p.getByRole("button", { name: /^YouTube/ }).click(); await p.getByRole("button", { name: /試験の曲 カラオケ/ }).click(); await p.locator(".yt-box iframe").waitFor(); } }
    await p.waitForTimeout(500); await p.getByRole("button", { name: "歌う", exact: true }).click(); await p.locator(".rpg.in-sing .vital").waitFor({ timeout: 20000 }); await p.waitForTimeout(1500);
    if (how === "book") { await p.locator(".pause").click(); await p.locator(".slip.rest").waitFor(); await p.waitForTimeout(400); const o = await p.evaluate(() => { const s = document.querySelector(".slip.rest"), r = s.getBoundingClientRect(); return Math.abs((r.left + r.right) / 2 - innerWidth / 2) > 3 || r.left < 2 || r.top < 0 || r.bottom > innerHeight || s.scrollHeight > s.clientHeight + 2 ? [r.left, r.right, r.top, r.bottom].map(Math.round).join() : ""; }); if (o) bad.push(`${tag} ひと休みの板が、まん中に収まらない ${o}`); await p.getByRole("button", { name: "続ける" }).click(); await p.locator(".rpg.in-sing .pause").waitFor(); }
    for (const [k, v] of Object.entries(await p.evaluate(measure, [STEPS[at(id)].enemy, how, LF, LM]))) bad.push(`${tag} ${k} ${v}`);
    await p.evaluate(() => { const [root, shot] = document.querySelectorAll(".rpg"); shot.remove(); root.style.display = ""; }); // 写しを片づけて、本物の画面に戻す
    if (how !== "book") for (const [cls, t] of [["go", "最後のまねっこへ"], ["", "サビを歌いきった"], ["early", "歌い終わった"]]) { const o = await p.evaluate(([cls, t]) => { const old = document.querySelector(".lanefoot button"), n = old.cloneNode(false); n.className = cls; n.innerHTML = old.querySelector("svg").outerHTML + t; old.replaceWith(n); n.getAnimations().forEach((a) => a.cancel()); const r = n.getBoundingClientRect(), P = document.querySelector(".singing").getBoundingClientRect(), g = document.createRange(); g.selectNodeContents(n); const q = g.getBoundingClientRect(); return r.left < P.left - 1 || r.right > Math.min(innerWidth, P.right) + 1 || r.bottom > innerHeight + 1 || q.left < r.left + 5 || q.right > r.right - 5 ? [r.left, r.right, r.bottom].map(Math.round).join() : ""; }, [cls, t]); if (o) bad.push(`${tag} ボタン「${t}」がはみ出す ${o}`); }
  } catch (e) { bad.push(`${tag} ${e.message.slice(0, 200)}`); }
  await c.close();
};
const jobs = SIZES.split(" ").map((x) => x.split("x").map(Number)).flatMap((s) => ["b1:book", "boss:own", "b2:yt"].map((x) => () => go(s, ...x.split(":"))));
await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await jobs.shift()(); })); await b.close();
assert.deepEqual(bad, [], "歌っている間の文字は、どの組み合わせでも重ならない");
console.log("lap ui: ok", SIZES);
