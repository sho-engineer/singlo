// Vercel のサーバーレス関数版ランキング（/api/rank）。保存先は Upstash Redis（KV_REST_API_URL / KV_REST_API_TOKEN）
import { rankHandler, redisRank } from "../rank.js";
import { kvConfig, kvPipe } from "../kvstore.js";

let handle, used;
export default async function (req, res) {
  const send = (status, json) => {
    res.statusCode = status;
    res.setHeader(
      "Cache-Control",
      status === 200 && req.method === "GET"
        ? "public, max-age=60"
        : "no-store",
    );
    if (json) res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(json ? JSON.stringify(json) : "");
  };
  const config = kvConfig();
  if (!config) return send(503);
  if (!handle || used !== config.url) {
    handle = rankHandler(redisRank(kvPipe(config)));
    used = config.url;
  }
  let body;
  if (req.method === "POST") {
    try {
      if (
        req.body &&
        typeof req.body === "object" &&
        !Buffer.isBuffer(req.body)
      )
        body = req.body;
      else {
        let text = typeof req.body === "string" ? req.body : "";
        if (!text)
          for await (const c of req)
            if ((text += c).length > 2048) return send(413);
        body = text ? JSON.parse(text) : undefined;
      }
    } catch {
      return send(400);
    }
  }
  const ip = String(
    req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "",
  )
    .split(",")[0]
    .trim();
  try {
    const out = await handle({
      method: req.method,
      headers: req.headers,
      ip,
      body,
    });
    send(out.status || 200, out.json);
  } catch (e) {
    console.error("rank", e.message);
    send(500);
  }
}
