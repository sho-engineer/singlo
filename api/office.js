// Vercel のサーバーレス関数版「運営の部屋の入口」（/api/office）。保存先は Upstash Redis
import { officeGate, redisGate } from "../office.js";
import { redisCount } from "../listen.js";
import { kvConfig, kvPipe } from "../kvstore.js";

export default async function (req, res) {
  const send = ({ status, json, cookie }) => {
    res.statusCode = status;
    res.setHeader("Cache-Control", "no-store");
    if (cookie) res.setHeader("Set-Cookie", cookie);
    if (json) res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(json ? JSON.stringify(json) : "");
  };
  try {
    const kv = kvConfig(), pipe = kv && kvPipe(kv);
    let body = req.body;
    if (req.method === "POST" && (typeof body !== "object" || !body)) {
      let text = typeof body === "string" ? body : "";
      if (!text) for await (const c of req) if ((text += c).length > 8192) return send({ status: 413 });
      try { body = JSON.parse(text); } catch { return send({ status: 400 }); }
    }
    send(await officeGate(pipe && redisGate(pipe), pipe && redisCount(pipe)).handler({ method: req.method, headers: req.headers, ip: String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim(), body }));
  } catch {
    send({ status: 502 });
  }
}
