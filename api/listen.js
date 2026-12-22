// Vercel のサーバーレス関数版「AIの聴き手」（/api/listen）。設定は listen.js と README を参照
import { listenHandler, redisCount, MAX } from "../listen.js";
import { kvConfig, kvPipe } from "../kvstore.js";

export const config = { api: { bodyParser: false }, maxDuration: 60 };
export default async function (req, res) {
  const send = ({ status, json }) => {
    res.statusCode = status;
    res.setHeader("Cache-Control", "no-store");
    if (json) res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(json ? JSON.stringify(json) : "");
  };
  try {
    const kv = kvConfig(), handle = listenHandler(kv && redisCount(kvPipe(kv)));
    let body = Buffer.isBuffer(req.body) ? req.body : null;
    if (req.method === "POST" && !body) {
      const chunks = [];
      let n = 0;
      for await (const c of req) {
        if ((n += c.length) > MAX) return send({ status: 413 });
        chunks.push(c);
      }
      body = Buffer.concat(chunks);
    }
    send(await handle({ method: req.method, headers: req.headers, ip: String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim(), body }));
  } catch {
    send({ status: 502 });
  }
}
