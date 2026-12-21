// Vercel のサーバーレス関数版アカウント機能（/api/auth/* は vercel.json で ここに回す）
// 必要な環境変数: KV_REST_API_URL・KV_REST_API_TOKEN（Upstash for Redis をつなぐと自動で入る）
// Googleログインを使うなら GOOGLE_CLIENT_ID も入れる
import { authHandler, digest } from "../authcore.js";
import { kvStore, kvConfig } from "../kvstore.js";

let handle, used;
const LIMIT = 512 * 1024;

async function readBody(req) {
  if (
    req.body !== undefined &&
    typeof req.body === "object" &&
    !Buffer.isBuffer(req.body)
  )
    return req.body;
  if (typeof req.body === "string")
    return req.body ? JSON.parse(req.body) : undefined;
  let size = 0;
  const chunks = [];
  for await (const c of req) {
    size += c.length;
    if (size > LIMIT) throw Object.assign(Error("too large"), { status: 413 });
    chunks.push(c);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : undefined;
}

export default async function (req, res) {
  const send = (status, json, cookie) => {
    res.statusCode = status;
    res.setHeader("Cache-Control", "no-store");
    if (cookie) res.setHeader("Set-Cookie", cookie);
    if (json) res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(json ? JSON.stringify(json) : "");
  };
  const config = kvConfig();
  // 保存先がない間はログイン欄を出さない（画面側は 503 を「ログインなし」と扱う）
  if (!config) return send(503);
  if (!handle || used !== config.url) {
    handle = authHandler(kvStore(config));
    used = config.url;
  }
  const url = new URL(req.url, "http://localhost");
  const path =
    url.searchParams.get("path") ?? url.pathname.replace(/^\/api\/auth\/?/, "");
  let body;
  try {
    body = req.method === "GET" ? undefined : await readBody(req);
  } catch (e) {
    return send(e.status || 400);
  }
  const ip = String(
    req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "",
  )
    .split(",")[0]
    .trim();
  try {
    const out = await handle({
      method: req.method,
      path,
      headers: req.headers,
      ip: digest("ip:" + ip),
      secure: req.headers["x-forwarded-proto"] === "https",
      body,
    });
    send(out.status || 200, out.json, out.cookie);
  } catch (e) {
    console.error("auth", e.message);
    send(500);
  }
}
