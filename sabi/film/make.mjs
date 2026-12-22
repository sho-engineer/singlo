// 予告編を書き出す: npx vite --config sabi/film/vite.config.js を起動してから node sabi/film/make.mjs（ffmpeg が必要）→ public/sabi/
import { chromium } from "playwright-core";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { END, TITLE } from "./film.js";
const FPS = 24, N = Math.round(END * FPS), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "film-")), to = "public/sabi/", run = (...a) => { const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...a], { stdio: "inherit" }); if (r.status) throw Error("ffmpeg"); };
fs.mkdirSync(to, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
const open = async () => { const p = await browser.newPage(); p.on("pageerror", (e) => console.log(String(e))); await p.goto("http://localhost:5199/sabi/film/"); await p.evaluate(() => window.ready); return p; };
const a = await open(), w = await a.evaluate(() => window.wav());
fs.writeFileSync(tmp + "/a.pcm", Buffer.from(w.pcm, "base64"));
run("-f", "s16le", "-ar", "" + w.rate, "-ac", "2", "-i", tmp + "/a.pcm", "-af", "loudnorm=I=-15:TP=-1.2:LRA=14", "-ar", "44100", tmp + "/a.wav");
const pages = await Promise.all(Array.from({ length: 4 }, open));
for (const [name, W, H] of [["wide", 1600, 670], ["tall", 720, 1280]]) {
  let i = 0;
  await Promise.all(pages.map(async (p) => { while (i < N) { const k = i++; fs.writeFileSync(`${tmp}/${name}${String(k).padStart(5, "0")}.jpg`, Buffer.from(await p.evaluate(([x, y, t]) => window.shot(x, y, t), [W, H, k / FPS]), "base64")); } }));
  run("-framerate", "" + FPS, "-i", `${tmp}/${name}%05d.jpg`, "-i", tmp + "/a.wav", "-vf", "noise=c0s=5:c0f=t,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "26", "-profile:v", "high", "-c:a", "aac", "-b:a", "128k", "-shortest", "-movflags", "+faststart", `${to}${name}.mp4`);
  fs.writeFileSync(`${to}${name}.jpg`, Buffer.from(await a.evaluate(([x, y, t]) => window.shot(x, y, t, 0.82), [W, H, TITLE + 2.4]), "base64"));
  console.log(name, N, (fs.statSync(`${to}${name}.mp4`).size / 1e6).toFixed(1) + "MB");
}
await browser.close();
fs.rmSync(tmp, { recursive: true });
