// Vercel のサーバーレス関数版「応援パック」（/api/pay）。保存先は Upstash Redis。設定は README の「応援パック」を参照
import { payHandler, redisPay } from "../pay.js";
import { officeGate, redisGate } from "../office.js";
import { redisCount } from "../listen.js";
import { kvConfig, kvPipe } from "../kvstore.js";

export const config = { api: { bodyParser: false }, maxDuration: 30 }; // Stripeの署名は、届いた文そのままで確かめる
export default async function (req, res) {
  const send = ({ status, json, cache }) => {
    res.statusCode = status;
    res.setHeader("Cache-Control", cache && status === 200 ? `public, s-maxage=${cache}, stale-while-revalidate=600` : "no-store");
    if (json) res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(json ? JSON.stringify(json) : "");
  };
  try {
    const kv = kvConfig(), pipe = kv && kvPipe(kv), count = pipe && redisCount(pipe), hook = !!req.headers["stripe-signature"];
    let raw = "", body;
    if (req.method === "POST") {
      const chunks = []; let n = 0;
      for await (const c of req) { if ((n += c.length) > (hook ? 262144 : 4096)) return send({ status: 413 }); chunks.push(Buffer.from(c)); }
      raw = Buffer.concat(chunks).toString("utf8");
      if (!hook) try { body = JSON.parse(raw); } catch { return send({ status: 400 }); }
    }
    send(await payHandler(pipe && redisPay(pipe), count, officeGate(pipe && redisGate(pipe), count).owner)({ method: req.method, headers: req.headers, ip: String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim(), body, raw, query: req.query }));
  } catch {
    send({ status: 502 });
  }
}
