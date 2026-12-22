// 負荷試験: 一時DBのサーバーへ、読み取り中心の混ざった要求を同時に送る。外部には送らない。
// 使い方: node scripts/load.mjs [同時数=100] [秒=15]
import { performance } from "node:perf_hooks";
import os from "node:os";
import { startServer, signup, H } from "../tests/server.js";
const N = +process.argv[2] || 100, SEC = +process.argv[3] || 15;
const s = await startServer({ port: 3972 });
const users = [];
for (let i = 0; i < 50; i++) users.push(await signup(s.base, "load" + i));
const mix = [["GET", "/api/health"], ["GET", "/api/v1/config"], ["GET", "/api/v1/catalog"], ["GET", "/api/v1/rankings?song=s:0"], ["GET", "/api/v1/me", 1], ["GET", "/api/v1/game", 1], ["GET", "/api/v1/songs/0/chart", 1], ["GET", "/"], ["POST", "/api/v1/runs", 1, { song_key: "s:0", algo: "1.1" }]];
const lat = [], codes = {}, end = Date.now() + SEC * 1000;
await Promise.all(Array.from({ length: N }, async (_, v) => {
  for (let i = v; Date.now() < end; i++) {
    const [method, path, login, body] = mix[i % mix.length];
    const t = performance.now();
    const r = await fetch(s.base + path, { method, headers: { ...H, ...(login && { cookie: users[v % 50] }) }, body: body && JSON.stringify(body) }).catch(() => ({ status: 0, arrayBuffer() {} }));
    await r.arrayBuffer();
    lat.push(performance.now() - t);
    codes[r.status] = (codes[r.status] || 0) + 1;
  }
}));
lat.sort((a, b) => a - b);
const p = (q) => +lat[Math.floor(lat.length * q)].toFixed(1);
const out = { 環境: `${os.cpus().length} vCPU / Node ${process.version}（計測側と同じ機械）`, 同時数: N, 秒: SEC, 件数: lat.length, 毎秒: Math.round(lat.length / SEC), "p50 ms": p(0.5), "p95 ms": p(0.95), "p99 ms": p(0.99), 状態コード: codes, 失敗: (codes[0] || 0) + Object.entries(codes).filter(([c]) => +c >= 500).reduce((a, [, n]) => a + n, 0) };
console.log(JSON.stringify(out, null, 1));
await s.stop();
process.exit(out.失敗 ? 1 : 0);
