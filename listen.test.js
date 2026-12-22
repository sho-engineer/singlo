// node listen.test.js: AIの聴き手（外部のAIは代役）。切・同意外の経路・回数上限・音声の受け渡し
import assert from "node:assert/strict";
import { listenHandler, memoryCount, redisCount, MAX } from "./listen.js";
import fn from "./api/listen.js";
const wav = Buffer.concat([Buffer.from("RIFF\0\0\0\0WAVEfmt "), Buffer.alloc(100)]), H = { "sec-fetch-site": "same-origin" }, env = { LISTEN_ENABLED: "1", GEMINI_API_KEY: "fixture", LISTEN_DAILY: "2" };
let reply = { heard: true, verdict: "again", title: "夜の声", loved: "よ".repeat(500), wish: "x" }, calls = 0, status = 200;
globalThis.fetch = async (url, o) => {
  calls++;
  assert(String(url).startsWith("https://generativelanguage.googleapis.com/") && !String(url).includes("fixture") && o.headers["x-goog-api-key"] === "fixture");
  assert.equal(JSON.parse(o.body).contents[0].parts[0].inlineData.data, wav.toString("base64"));
  return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }] }, { status });
};
const post = (h, ip = "a", body = wav, headers = H) => h({ method: "POST", headers, ip, body }), get = (h) => h({ method: "GET", headers: {} });
for (const e of [{}, { GEMINI_API_KEY: "fixture" }, { LISTEN_ENABLED: "1" }]) { const h = listenHandler(memoryCount(), e); assert.equal((await get(h)).json.enabled, false); assert.equal((await post(h)).status, 503); }
assert.equal((await get(listenHandler(null, env))).json.enabled, false, "回数を数えられなければ動かさない");
let h = listenHandler(memoryCount(), env);
assert.equal((await get(h)).json.enabled, true);
assert.equal((await post(h, "a", wav, { "sec-fetch-site": "cross-site" })).status, 403);
assert.equal((await post(h, "a", Buffer.from("x"))).status, 400);
assert.equal((await post(h, "a", Buffer.concat([wav, Buffer.alloc(MAX)]))).status, 413);
assert.equal(calls, 0, "断った依頼で費用が出ない");
const ok = await post(h);
assert(ok.status === 200 && ok.json.loved.length === 90 && ok.json.verdict === "again");
assert.equal((await post(h)).status, 429, "続けては送れない");
reply = { heard: false };
assert.deepEqual((await post(h, "b")).json, { heard: false });
assert.equal((await post(h, "c")).status, 429, "1日の上限");
assert.equal(calls, 2);
h = listenHandler(memoryCount(), env); status = 500;
assert.equal((await post(h)).status, 502);
const cmds = []; assert.equal(await redisCount(async (c) => (cmds.push(...c), [3, 1]))("t", 5), 3); assert.equal(cmds[1][3], "NX");
for (const k of ["KV_REST_API_URL", "UPSTASH_REDIS_REST_URL"]) delete process.env[k];
const res = { headers: {}, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
await fn({ method: "GET", headers: {} }, res);
assert.deepEqual(JSON.parse(res.body), { enabled: false });
console.log("listen: ok");
