// Vercel のサーバーレス関数版「サビの場所」（/api/spot）。中身は spots.js
import { spotHandler, redisSpots, redisSpotCount } from "../spots.js";
import { kvConfig, kvPipe } from "../kvstore.js";

export default async function (req, res) {
  const send = ({ status, json }) => {
    res.statusCode = status;
    res.setHeader("Cache-Control", "no-store");
    if (json) res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(json ? JSON.stringify(json) : "");
  };
  try {
    const kv = kvConfig(), pipe = kv && kvPipe(kv), handle = spotHandler(pipe && redisSpots(pipe), pipe && redisSpotCount(pipe));
    let body = req.body;
    if (typeof body === "string") try { body = JSON.parse(body); } catch { body = null; }
    if (JSON.stringify(body || "").length > 300) return send({ status: 413 });
    send(await handle({ method: req.method, headers: req.headers, ip: String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim(), query: Object.fromEntries(new URL(req.url, "http://localhost").searchParams), body }));
  } catch {
    send({ status: 502 });
  }
}
