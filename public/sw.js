const key = "singlo-v16";
self.oninstall = (e) =>
  e.waitUntil(
    (async () => {
      let c = await caches.open(key),
        r = await fetch("/"),
        html = await r.text();
      await c.addAll([
        "/",
        ...html.match(/\/assets\/[^"]+/g),
        "hero.webp",
        ...Array.from({ length: 16 }, (_, i) => "live/" + i + ".webp"),
        "192.png",
        "mic-192.png",
        "mic-512.png",
        "mic.svg",
        "manifest.webmanifest",
        ...Array.from({ length: 8 }, (_, i) => i + ".webp"),
      ]);
      await self.skipWaiting();
    })(),
  );
self.onactivate = (e) => e.waitUntil(self.clients.claim());
self.onfetch = (e) => {
  if (
    e.request.method === "GET" &&
    new URL(e.request.url).origin === location.origin &&
    !new URL(e.request.url).pathname.startsWith("/api")
  )
    e.respondWith(
      fetch(e.request).catch(() =>
        caches.open(key).then((c) => c.match(e.request)),
      ),
    );
};
