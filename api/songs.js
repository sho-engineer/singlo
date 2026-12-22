// Vercel のサーバーレス関数版の譜面配信（/api/songs?id=0&mode=精密採点）。
// 権限を確かめてから旋律と和音を渡す。ゲストの指定曲は初期設定（accessdefs.js）を使う。
import { songs } from "../music.js";
import { GUEST_DEFAULTS, NORMAL, guestMaySing } from "../accessdefs.js";
import { chartOf, previewOf } from "../chartdata.js";
import { harmonySong, INTERVALS } from "../audio/harmony.js";
import { signedIn } from "../session.js";
export default async function (req, res) {
  const send = (status, json) => {
    res.statusCode = status;
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.end(JSON.stringify(json));
  };
  const q = new URL(req.url, "http://localhost").searchParams;
  const s = /^\d+$/.test(q.get("id") || "") && songs[+q.get("id")];
  if (!s) return send(404, { error: "not found" });
  if (q.get("preview") === "1") return send(200, previewOf(s));
  try {
    const harmony = q.get("harmony");
    if ((await signedIn(req)) === false && (harmony || !guestMaySing(GUEST_DEFAULTS, "s:" + s.id, q.get("mode") || NORMAL)))
      return send(401, { error: "ログインすると利用可能", need: "login" });
    if (harmony && !Object.hasOwn(INTERVALS, harmony)) return send(400, { error: "bad harmony" });
    send(200, chartOf(harmony ? harmonySong(s, harmony) : s));
  } catch (e) {
    console.error("songs", e.message);
    send(502, { error: "確認できませんでした" });
  }
}
