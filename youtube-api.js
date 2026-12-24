// 動画の長さ（PT4M12S）を秒に。サビの見当をつけるのに使う
export const seconds = (d) => { const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(d || ""); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + (+m[3] || 0) || null : null; };
export function youtubeSearch(app) {
  let next = 0;
  app.get("/api/youtube", async (req, res) => {
    res.set("Cache-Control", "no-store");
    const key = process.env.YOUTUBE_API_KEY?.trim();
    if (req.query.q === undefined) return res.json({ enabled: !!key });
    const q = req.query.q;
    if (typeof q !== "string" || !q.trim() || q.length > 150)
      return res.sendStatus(400);
    if (!key) return res.sendStatus(503);
    if (req.headers["sec-fetch-site"] !== "same-origin")
      return res.sendStatus(403);
    if (Date.now() < next) return res.sendStatus(429);
    next = Date.now() + 2000;
    try {
      const url = new URL("https://www.googleapis.com/youtube/v3/search");
      url.search = new URLSearchParams({
        part: "snippet",
        type: "video",
        videoEmbeddable: "true",
        videoSyndicated: "true",
        safeSearch: "strict",
        maxResults: "6",
        q: q.trim() + " カラオケ",
      });
      const response = await fetch(url, {
        headers: { "X-Goog-Api-Key": key },
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok)
        return res
          .status(response.status === 429 ? 429 : 502)
          .json({
            error: response.status === 403 ? "access_denied" : "youtube_error",
          });
      const items = (await response.json()).items.filter((x) => /^[\w-]{11}$/.test(x.id.videoId));
      const more = new URL("https://www.googleapis.com/youtube/v3/videos");
      more.search = new URLSearchParams({ part: "contentDetails", id: items.map((x) => x.id.videoId).join(",") });
      // 長さが取れなくても、検索の結果は返す
      const length = items.length ? await fetch(more, { headers: { "X-Goog-Api-Key": key }, signal: AbortSignal.timeout(4000) }).then((r) => (r.ok ? r.json() : null)).then((x) => Object.fromEntries((x?.items || []).map((v) => [v.id, seconds(v.contentDetails?.duration)]))).catch(() => ({})) : {};
      res.json(
        items
          .map(({ id, snippet }) => ({
            id: id.videoId,
            title: snippet.title,
            channel: snippet.channelTitle,
            sec: length[id.videoId] ?? null,
            image:
              snippet.thumbnails?.medium?.url ??
              snippet.thumbnails?.default?.url,
          })),
      );
    } catch {
      res.sendStatus(502);
    }
  });
}
