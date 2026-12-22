// Vercel のサーバーレス関数版 YouTube 検索（server.js の /api/youtube と同じ仕様）
// Vercel のプロジェクト設定 → Environment Variables に YOUTUBE_API_KEY を入れると有効になる
import { youtubeSearch } from "../youtube-api.js";
import { signedIn } from "../session.js";
import { GUEST_DEFAULTS, guestMaySing } from "../accessdefs.js";

let handler;
youtubeSearch({ get: (_path, h) => (handler = h) }, async (req, q) =>
  (await signedIn(req)) === false && !guestMaySing(GUEST_DEFAULTS, "h:" + q) ? "login" : null,
);

export default async function (req, res) {
  const url = new URL(req.url, "http://localhost");
  const wrap = {
    query: Object.fromEntries(url.searchParams),
    headers: req.headers,
  };
  const out = {
    set: (k, v) => res.setHeader(k, v),
    status(code) {
      res.statusCode = code;
      return out;
    },
    json(value) {
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify(value));
    },
    sendStatus(code) {
      res.statusCode = code;
      res.end();
    },
  };
  await handler(wrap, out);
}
