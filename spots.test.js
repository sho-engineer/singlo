// node spots.test.js: サビの場所（/api/spot）
import assert from "node:assert/strict";
import { spotHandler, memorySpots, redisSpots, redisSpotCount, agree } from "./spots.js";
import { memoryCount } from "./listen.js";
const V = "M7lc1UVf-VE", here = { "sec-fetch-site": "same-origin" }, make = () => spotHandler(memorySpots(), memoryCount());
const get = (h, v = V) => h({ method: "GET", headers: {}, query: { v } }), put = (h, at, ip = "1.1.1.1", v = V, headers = here) => h({ method: "POST", headers, ip, body: { v, at } });
assert.deepEqual(agree([]), {}); assert.deepEqual(agree([62, 63, 61, 200]), { at: 63, n: 3 }); assert.deepEqual(agree([10, 60, 120]), { at: 60, n: 1 }, "ばらばらなら、集まっているとは言わない");
{
  const h = make();
  assert.deepEqual((await get(h)).json, {}, "はじめは、何もない");
  assert.equal((await put(h, 62.04)).status, 204); assert.deepEqual((await get(h)).json, { at: 62, n: 1 });
  await put(h, 90); assert.deepEqual((await get(h)).json, { at: 62, n: 1 }, "同じ人は、1日に1つまで");
  await put(h, 63, "2.2.2.2"); await put(h, 61, "3.3.3.3"); assert.deepEqual((await get(h)).json, { at: 62, n: 3 });
  assert.deepEqual((await get(h, "aaaaaaaaaaa")).json, {}, "ほかの動画には、混ざらない");
  for (let i = 0; i < 30; i++) await put(h, 100, "9.9.9." + i);
  assert.deepEqual((await get(h)).json, { at: 100, n: 15 }, "新しい15こだけを残す");
}
{
  const h = make();
  for (const [at, v] of [[4, V], [1201, V], ["62", V], [NaN, V], [62, "x"], [62, null], [62, "../../etc/xx"]]) assert.equal((await put(h, at, "1.1.1.1", v)).status, 400, String([at, v]));
  assert.equal((await put(h, 62, "1.1.1.1", V, {})).status, 403); assert.equal((await put(h, 62, "1.1.1.1", V, { "sec-fetch-site": "cross-site" })).status, 403);
  assert.equal((await h({ method: "GET", headers: {}, query: {} })).status, 400); assert.equal((await h({ method: "PUT", headers: here })).status, 405);
  assert.equal((await h({ method: "POST", headers: here, ip: "x" })).status, 400);
  assert.deepEqual((await get(h)).json, {});
}
{ // しまう所がないとき（KVなし）も、画面は動く
  const h = spotHandler(null, null);
  assert.deepEqual((await get(h)).json, {}); assert.equal((await put(h, 62)).status, 204);
}
{ // Redis に渡す形。動画の番号も、押した人の場所も、そのままは残さない
  const log = [], pipe = async (cmds) => { log.push(...cmds); return cmds.map(([c]) => (c === "LRANGE" ? ["62", "63.5"] : c === "INCR" ? 1 : "OK")); }, h = spotHandler(redisSpots(pipe), redisSpotCount(pipe));
  assert.deepEqual((await get(h)).json, { at: 63.5, n: 2 }); await put(h, 62, "203.0.113.9");
  const all = JSON.stringify(log); assert(!all.includes(V) && !all.includes("203.0.113.9"), all); assert(log.some(([c, , at]) => c === "LPUSH" && at === 62) && log.some(([c]) => c === "LTRIM") && log.filter(([c]) => c === "EXPIRE").length === 2);
}
console.log("spots ok");
