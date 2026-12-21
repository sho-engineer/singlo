// node api.vercel.test.js: Vercel用 /api/youtube 関数の確認（キーなし・キーあり）
import assert from "node:assert/strict";
import fn from "./api/youtube.js";
async function call(url, headers = { "sec-fetch-site": "same-origin" }) {
  const res = { statusCode: 200, headers: {}, body: "", setHeader(k, v) { this.headers[k] = v; }, end(b = "") { this.body = b; } };
  await fn({ url, headers }, res);
  return res;
}
delete process.env.YOUTUBE_API_KEY;
assert.equal(JSON.parse((await call("/api/youtube")).body).enabled, false);
assert.equal((await call("/api/youtube?q=Lemon")).statusCode, 503);
process.env.YOUTUBE_API_KEY = "fixture";
globalThis.fetch = async (url, opts) => {
  assert.equal(url.hostname, "www.googleapis.com");
  assert.equal(opts.headers["X-Goog-Api-Key"], "fixture");
  return Response.json({ items: [{ id: { videoId: "abcdefghijk" }, snippet: { title: "t", channelTitle: "c", thumbnails: { default: { url: "u" } } } }] });
};
assert.equal(JSON.parse((await call("/api/youtube")).body).enabled, true);
assert.equal((await call("/api/youtube?q=Lemon", { "sec-fetch-site": "cross-site" })).statusCode, 403);
const ok = await call("/api/youtube?q=Lemon");
assert.equal(JSON.parse(ok.body)[0].id, "abcdefghijk");
console.log("Vercel YouTube function OK");
