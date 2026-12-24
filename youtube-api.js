// YouTube の動画さがし。1日に使える回数が決まっているので、同じことばの結果は全員で使い回す
import { createHash } from "node:crypto";
// 動画の長さ（PT4M12S）を秒に。サビの見当をつけるのに使う
export const seconds = (d) => { const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d || ""); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) || null : null; };
// 表記のゆれ（全角・大文字・空白・「カラオケ」）をそろえる
export const plain = (q) => q.normalize("NFKC").toLowerCase().replace(/カラオケ|karaoke/g, " ").replace(/\s+/g, " ").trim();
const KEEP = 14 * 86400; // YouTube の決まりでは、控えは30日まで。余裕をみて14日で消す
const day = (now) => new Date(now - 8 * 3600e3).toISOString().slice(0, 10); // 回数は、太平洋時間の0時に戻る
export function memoryBox(max = 300) {
  const m = new Map();
  return { get: async (k) => { const x = m.get(k); return x && x.until > Date.now() ? x.v : null; }, set: async (k, v, sec) => { if (m.size >= max) m.delete(m.keys().next().value); m.set(k, { v, until: Date.now() + sec * 1000 }); } };
}
export const redisBox = (pipe) => ({ get: async (k) => (await pipe([["GET", "singlo:yts:" + k]]))[0], set: (k, v, sec) => pipe([["SET", "singlo:yts:" + k, v, "EX", sec]]) });
// box = 結果の控え、count(名前, 秒) = 回数を1つ足して返す。どちらかが止まっても、検索そのものは続ける
export function youtubeSearch(app, { box = memoryBox(), count = null, env = process.env, now = Date.now } = {}) {
  const going = new Map(), few = async (tag, sec) => { try { return count ? await count(tag, sec) : 0; } catch { return 0; } };
  async function search(q, key) {
    const url = new URL("https://www.googleapis.com/youtube/v3/search");
    url.search = new URLSearchParams({ part: "snippet", type: "video", videoEmbeddable: "true", videoSyndicated: "true", safeSearch: "strict", maxResults: "6", q: q + " カラオケ" });
    const response = await fetch(url, { headers: { "X-Goog-Api-Key": key }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) { const why = response.status === 403 && /quota/i.test(await response.text().catch(() => "")); return { status: response.status === 429 || why ? 429 : 502, json: { error: why ? "full" : response.status === 403 ? "access_denied" : "youtube_error" } }; }
    const items = (await response.json()).items.filter((x) => /^[\w-]{11}$/.test(x.id.videoId));
    const more = new URL("https://www.googleapis.com/youtube/v3/videos");
    more.search = new URLSearchParams({ part: "contentDetails", id: items.map((x) => x.id.videoId).join(",") });
    // 長さが取れなくても、検索の結果は返す
    const length = items.length ? await fetch(more, { headers: { "X-Goog-Api-Key": key }, signal: AbortSignal.timeout(4000) }).then((r) => (r.ok ? r.json() : null)).then((x) => Object.fromEntries((x?.items || []).map((v) => [v.id, seconds(v.contentDetails?.duration)]))).catch(() => ({})) : {};
    return { status: 200, json: items.map(({ id, snippet }) => ({ id: id.videoId, title: snippet.title, channel: snippet.channelTitle, sec: length[id.videoId] ?? null, image: snippet.thumbnails?.medium?.url ?? snippet.thumbnails?.default?.url })) };
  }
  app.get("/api/youtube", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const key = env.YOUTUBE_API_KEY?.trim();
    if (req.query.q === undefined) return res.json({ enabled: !!key });
    const q = req.query.q;
    if (typeof q !== "string" || !q.trim() || q.length > 150) return res.sendStatus(400);
    if (!key) return res.sendStatus(503);
    if (req.headers["sec-fetch-site"] !== "same-origin") return res.sendStatus(403);
    const word = plain(q) || q.trim(), id = createHash("sha256").update(word).digest("hex").slice(0, 32);
    try {
      const kept = await box.get(id).catch(() => null);
      if (kept) return res.json(typeof kept === "string" ? JSON.parse(kept) : kept);
      // ひとりが使いきらないように: 1時間に15曲まで。全体は1日95回まで
      const who = createHash("sha256").update("yt:" + day(now()) + ":" + (req.ip || req.headers["x-real-ip"] || "")).digest("hex").slice(0, 24);
      // 同じ曲を同時に探した人は、1回ぶんを待つ
      if (!going.has(id)) going.set(id, (async () => {
        if ((await few("yt:" + who, 3600)) > 15) return { status: 429, json: { error: "many" } };
        if ((await few("ytday:" + day(now()), 90000)) > (Number(env.YOUTUBE_DAILY) || 95)) return { status: 429, json: { error: "full" } };
        return search(q.trim(), key);
      })().finally(() => going.delete(id)));
      const r = await going.get(id);
      if (r.status === 200 && r.json.length) await box.set(id, JSON.stringify(r.json), KEEP).catch(() => 0);
      return r.status === 200 ? res.json(r.json) : res.status(r.status).json(r.json);
    } catch {
      res.sendStatus(502);
    }
  });
}
