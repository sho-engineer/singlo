// サビの場所を、みんなで覚える（/api/spot）。受けとるのは、動画の番号と秒だけ。だれが押したかは残さない
import { createHash } from "node:crypto";
const ID = /^[\w-]{11}$/, KEEP = 15, NEAR = 6; // KEEP = 残す印の数、NEAR = 同じ所を指しているとみなす秒
const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 32), mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
// 印の真ん中と、そのまわりに集まっている数
export function agree(list) {
  if (!list.length) return {};
  const at = mid(list);
  return { at, n: list.filter((x) => Math.abs(x - at) <= NEAR).length };
}
// store = { read(k) → 秒の並び, add(k, 秒) }、count(tag, 秒) = 期限つきの回数を1増やして返す
export function spotHandler(store, count) {
  return async ({ method, headers, ip, query, body }) => {
    if (method === "GET") {
      if (!ID.test(query?.v || "")) return { status: 400 };
      return { status: 200, json: store ? agree(await store.read(hash(query.v))) : {} };
    }
    if (method !== "POST") return { status: 405 };
    if (headers["sec-fetch-site"] !== "same-origin") return { status: 403 };
    const { v, at } = body || {};
    if (typeof v !== "string" || !ID.test(v) || !Number.isFinite(at) || at < 5 || at > 1200) return { status: 400 };
    if (!store || !count) return { status: 204 };
    // ひとりが何度押しても、1日に1本の動画へ1つまで
    const who = hash("spot:" + new Date().toISOString().slice(0, 10) + ":" + ip);
    if ((await count("d:" + who, 86400)) > 60 || (await count("v:" + who + hash(v), 86400)) > 1) return { status: 204 };
    await store.add(hash(v), Math.round(at * 10) / 10);
    return { status: 204 };
  };
}
const KEY = "singlo:spot:";
export const redisSpots = (pipe) => ({
  read: async (k) => ((await pipe([["LRANGE", KEY + k, 0, KEEP - 1]]))[0] || []).map(Number).filter(Number.isFinite),
  add: (k, at) => pipe([["LPUSH", KEY + k, at], ["LTRIM", KEY + k, 0, KEEP - 1]]),
});
export const redisSpotCount = (pipe) => async (tag, sec) => Number((await pipe([["INCR", KEY + tag], ["EXPIRE", KEY + tag, sec, "NX"]]))[0]);
export function memorySpots() {
  const m = new Map();
  return { read: async (k) => m.get(k) || [], add: async (k, at) => void m.set(k, [at, ...(m.get(k) || [])].slice(0, KEEP)) };
}
