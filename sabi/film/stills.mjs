// サイトの背景を、予告編の1コマから作る（make.mjs と同じ準備で実行）
import { chromium } from "playwright-core";
import { spawnSync } from "node:child_process";
import { BEAT, DROP, TITLE } from "./film.js";
const B = (b) => DROP + b * BEAT, S = { home: B(3.6), story0: 3.2, story1: 11.9, story2: 24.6, story3: 16, cast: 5.2, play: TITLE + 2, episodes: B(17.3) };
const b = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" }), p = await b.newPage();
await p.goto("http://localhost:5199/sabi/film/"); await p.evaluate(() => window.ready);
for (const [n, t] of Object.entries(S)) for (const [k, w, h] of [["wide", 1920, 1080], ["tall", 900, 1600]]) spawnSync("ffmpeg", ["-y", "-loglevel", "error", "-i", "-", "-quality", "78", `public/sabi/${n}-${k}.webp`], { input: Buffer.from(await p.evaluate(([w, h, t]) => window.shot(w, h, t, 0.97), [w, h, t]), "base64"), stdio: ["pipe", "inherit", "inherit"] });
await b.close();
