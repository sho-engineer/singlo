const key = "singlo-v32";
self.oninstall = (e) =>
  e.waitUntil(
    (async () => {
      let c = await caches.open(key),
        r = await fetch("/app/"),
        html = await r.text();
      await c.addAll([
        "/app/",
        ...html.match(/\/assets\/[^"]+/g),
        "hero.webp",
        ...Array.from({ length: 16 }, (_, i) => "live/" + i + ".webp"),
        ...["port", "night", "hero_m", "hero_f", "lolo", "shihan", "mio", "mio2", "mute", "noise"].map((n) => "rpg/" + n + ".webp"),
        "192.png",
        "icon-192.png",
        "icon-512.png",
        "icon.svg",
        "favicon-32.png",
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
