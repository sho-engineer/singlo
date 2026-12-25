// 15秒の予告編を、本物のブラウザでつくる。node rpg/clip.ui.test.js [幅] [高さ] [hero]（3000番のサーバーと dist が要る）
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { build } from "vite";
import { chromium } from "playwright-core";
import { plain } from "./check.js";
const [W = 390, H = 844, hero = "hero_f"] = process.argv.slice(2), base = process.env.BASE || "http://localhost:3000", dir = process.env.SHOTS; if (dir) mkdirSync(dir, { recursive: true });
const id = "\0clip-entry", out = await build({ configFile: false, logLevel: "error", define: { "process.env.NODE_ENV": '"production"' }, plugins: [{ name: "entry", resolveId: (x) => (x === "clip-entry" ? id : null), load: (x) => (x === id ? `import { createElement as h } from "react"; import { createRoot } from "react-dom/client"; import { ClipButton } from ${JSON.stringify(process.cwd() + "/rpg/Clip.jsx")}; window.mount = (el, p) => createRoot(el).render(h(ClipButton, p, "予告編をつくる"));` : null) }], build: { write: false, assetsInlineLimit: 1e8, rollupOptions: { input: "clip-entry", output: { format: "iife" } } } });
const code = out.output.find((x) => x.type === "chunk").code, b = await chromium.launch({ executablePath: "/opt/pw-browsers/chromium", args: ["--autoplay-policy=no-user-gesture-required"] });
const c = await b.newContext({ viewport: { width: +W, height: +H }, serviceWorkers: "block", acceptDownloads: true }), p = await c.newPage(), errors = [], sent = []; plain(p);
p.on("pageerror", (e) => errors.push(e.message)); p.on("console", (m) => m.type() === "error" && errors.push(m.text())); p.on("request", (r) => r.method() !== "GET" && sent.push([r.url(), (r.postDataBuffer() || "").length]));
const shot = async (n) => dir && p.screenshot({ path: `${dir}/${n}.png` });
await p.goto(base + "/app/"); await p.waitForFunction(() => document.documentElement.dataset.letters === "all", null, { timeout: 20000 });
await p.addScriptTag({ content: code });
// 歌声のかわり: 高さの変わる音を、14秒ぶん WAV にする
await p.evaluate(({ hero }) => {
  const sr = 16000, n = sr * 14, v = new DataView(new ArrayBuffer(44 + n * 2)), w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + n * 2, true); w(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, n * 2, true);
  let ph = 0; for (let i = 0; i < n; i++) { const t = i / sr; ph += (2 * Math.PI * (220 + 60 * Math.sin(t * 1.3))) / sr; v.setInt16(44 + i * 2, Math.sin(ph) * 9000 * Math.max(0, Math.sin(t * 2.2)), true); }
  const el = Object.assign(document.createElement("div"), { className: "rpg" }); el.style.cssText = "position:fixed;inset:0;z-index:99;display:grid;place-content:center;background:#0b1530"; document.body.append(el);
  window.mount(el, { save: { hero, name: "テスト" }, ep: 1, take: { blob: new Blob([v], { type: "audio/wav" }), end: 13.6, title: "帰り道のうた" } });
}, { hero });
await p.getByRole("button", { name: "予告編をつくる" }).click(); const box = p.getByRole("dialog"), make = box.getByRole("button", { name: "つくる" });
await p.waitForFunction(() => document.querySelector(".clipbox.ready")); await shot("1-ready");
const fits = () => p.evaluate(() => { const d = document.querySelector(".clipbox"), small = [...d.querySelectorAll("button,a")].filter((x) => x.getBoundingClientRect().height < 44).map((x) => x.textContent); return { wide: d.scrollWidth - d.clientWidth, tall: d.scrollHeight - d.clientHeight, small }; });
let f = await fits(); assert(f.wide <= 0 && !f.small.length, "はみ出さず、押しやすい " + JSON.stringify(f)); if (f.tall > 0) console.log("縦にスクロール", f.tall);
// 画面が隠れたら、止めて知らせる
await make.click(); await p.waitForFunction(() => document.querySelector(".clipbox.roll")); await p.waitForTimeout(1200);
await p.evaluate(() => { Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange")); delete document.hidden; });
await box.getByRole("alert").waitFor(); assert.match(await box.getByRole("alert").textContent(), /画面が隠れた/);
// つくる
const t0 = Date.now(); await make.click(); for (const [i, t] of [[2, 3500], [3, 9000], [4, 12200]]) { await p.waitForTimeout(Math.max(0, t - (Date.now() - t0))); await shot(i + "-roll"); }
await p.waitForFunction(() => document.querySelector(".clipbox.done"), null, { timeout: 25000 }); await p.waitForTimeout(400); await shot("5-done"); f = await fits(); assert(f.wide <= 0 && !f.small.length, JSON.stringify(f)); if (f.tall > 0) console.log("縦にスクロール", f.tall);
const got = await p.evaluate(async () => {
  const v = document.querySelector(".clipbox video"), blob = await (await fetch(v.src)).blob(), a = await new OfflineAudioContext(1, 48000, 48000).decodeAudioData(await blob.arrayBuffer()), x = a.getChannelData(0), rms = (s, e) => { let q = 0, k = 0; for (let i = Math.floor(s * a.sampleRate); i < Math.min(x.length, e * a.sampleRate); i++) q += x[i] ** 2, k++; return Math.sqrt(q / Math.max(1, k)); };
  let peak = 0; for (const y of x) peak = Math.max(peak, Math.abs(y));
  if (!v.poster.startsWith("data:image/jpeg")) throw Error("表紙の絵がない"); v.pause(); v.currentTime = 1e6; await new Promise((ok) => { v.onseeked = ok; setTimeout(ok, 3000); });
  const g = Object.assign(document.createElement("canvas"), { width: 36, height: 64 }).getContext("2d", { willReadFrequently: true }), sat = async (t) => { v.currentTime = t; await new Promise((ok) => { v.onseeked = ok; setTimeout(ok, 3000); }); g.drawImage(v, 0, 0, 36, 64); const d = g.getImageData(0, 0, 36, 64).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]); return s / (36 * 64); };
  return { type: blob.type, kb: Math.round(blob.size / 1024), w: v.videoWidth, h: v.videoHeight, sec: a.duration, voice: rms(3, 11), before: rms(0, 1.7), peak, sat: [await sat(1), await sat(5), await sat(9.5)] };
});
console.log(JSON.stringify(got)); assert(got.w === 720 && got.h === 1280, "縦の動画"); assert(Math.abs(got.sec - 15) < 0.8, "15秒 " + got.sec); assert(got.voice > 0.03 && got.voice > got.before * 1.5, "歌声が入っている"); assert(got.peak < 1, "音が割れない"); assert(got.sat[2] > got.sat[0] * 1.8 && got.sat[1] > got.sat[0], "町に色がもどる " + got.sat);
const [file] = await Promise.all([p.waitForEvent("download"), box.getByRole("link", { name: "この端末に保存" }).click()]); assert.match(file.suggestedFilename(), /^sabidorobou-15s\.(mp4|webm)$/); if (dir) await file.saveAs(`${dir}/${file.suggestedFilename()}`);
// 録れない・絵が入っていない機種では、「できました」と言わない
await p.evaluate(() => { const R = window.MediaRecorder; let n = 0; window.MediaRecorder = class extends R { constructor(...a) { if (!n++) throw Error("録れない"); super(...a); } set ondataavailable(f) { super.ondataavailable = () => f({ data: new Blob([new Uint8Array(9000)]) }); } }; window.MediaRecorder.isTypeSupported = (t) => R.isTypeSupported(t); });
await box.getByRole("button", { name: "撮りなおす" }).click(); await box.getByText("もう一度ためしてください").waitFor({ timeout: 5000 });
await make.click(); await box.getByText("画面録画なら、残せます").waitFor({ timeout: 25000 }); await shot("6-none"); assert.equal(await p.locator(".clipbox.done").count(), 0); f = await fits(); assert(f.wide <= 0 && !f.small.length, JSON.stringify(f));
await box.getByRole("button", { name: "閉じる" }).click(); await p.waitForFunction(() => !document.querySelector(".clipbox"));
assert(sent.every(([u, n]) => /\/api\/(stats|visit)/.test(u) && n < 2000), "動画も声も送らない " + JSON.stringify(sent)); assert.deepEqual(errors, []); console.log("clip ui ok"); await b.close();
