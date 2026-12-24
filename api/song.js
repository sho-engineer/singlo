// Vercel のサーバーレス関数版「歌の札」（/api/song）。中身は songcard.js
import { songHandler, redisCards, redisCardCount } from "../songcard.js";
import { kvConfig, kvPipe } from "../kvstore.js";

export default async function (req, res) {
  const send = ({ status, json }) => {
    res.statusCode = status;
    res.setHeader("Cache-Control", "no-store");
    if (json) res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(json ? JSON.stringify(json) : "");
  };
  try {
    const kv = kvConfig(), pipe = kv && kvPipe(kv), handle = songHandler(pipe && redisCards(pipe), pipe && redisCardCount(pipe));
    let body = req.body;
    if (typeof body === "string") try { body = JSON.parse(body); } catch { body = null; }
    if (JSON.stringify(body || "").length > 700) return send({ status: 413 });
    send(await handle({ method: req.method, headers: req.headers, ip: String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim(), body }));
  } catch {
    send({ status: 502 });
  }
}
