// locked(req, 検索語): 使えないときは理由（"login" など）を返す
export function youtubeSearch(app, locked = async () => null) {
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
    const need = await locked(req, q.trim());
    if (need) return res.status(401).json({ need });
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
      const { items } = await response.json();
      res.json(
        items
          .filter((x) => /^[\w-]{11}$/.test(x.id.videoId))
          .map(({ id, snippet }) => ({
            id: id.videoId,
            title: snippet.title,
            channel: snippet.channelTitle,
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
