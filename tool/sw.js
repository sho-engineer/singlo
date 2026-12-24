// 一度読んだものを、この端末にとっておく。電波が切れても、遊んだところまでは続けられる
const KEY = "__KEY__", LIST = [/*__LIST__*/];
self.oninstall = (e) => e.waitUntil(caches.open(KEY).then((c) => Promise.allSettled(LIST.map((u) => c.add(u)))).then(() => self.skipWaiting()));
self.onactivate = (e) => e.waitUntil(caches.keys().then((all) => Promise.all(all.filter((k) => /^(singlo|sabi)-/.test(k) && k !== KEY).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
const save = (req, res) => { if (res.status === 200 && res.type === "basic") { const copy = res.clone(); caches.open(KEY).then((c) => c.put(req, copy)).catch(() => {}); } return res; };
self.onfetch = (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api") || req.headers.has("range")) return;
  const kept = () => caches.match(req, { ignoreSearch: req.mode === "navigate" });
  if (url.pathname.startsWith("/assets/")) e.respondWith(kept().then((r) => r || fetch(req).then((x) => save(req, x)))); // 名前に中身の番号が入っているので、控えを先に使う
  else if (/^\/(rpg|live)\//.test(url.pathname)) e.respondWith(kept().then((r) => { const now = fetch(req).then((x) => save(req, x)); if (r) { e.waitUntil(now.catch(() => {})); return r; } return now; })); // 絵と音は控えを出して、裏で新しくする
  else e.respondWith(fetch(req).then((x) => save(req, x)).catch(() => kept().then((r) => r || (req.mode === "navigate" && caches.match("/app/")) || Response.error()))); // ページは、いつも新しいものを先に
};
