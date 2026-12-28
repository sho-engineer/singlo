// 町を歩く計算だけ。床は多角形、奥行きは横の2倍に数える（絵の遠近に合わせるため）
export const DEEP = 2;
export const inside = (poly, [x, y]) => {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [p, q] = poly[j]; if (b > y !== q > y && x < ((p - a) * (y - b)) / (q - b) + a) c = !c; }
  return c;
};
// 床の外の点を、いちばん近い床のふちへ寄せる
export function clamp(poly, p) {
  if (inside(poly, p)) return p;
  let best = null, far = Infinity;
  poly.forEach(([a, b], i) => {
    const [c, d] = poly[(i + 1) % poly.length], w = c - a, h = d - b, t = Math.max(0, Math.min(1, ((p[0] - a) * w + (p[1] - b) * h) / (w * w + h * h || 1))), q = [a + w * t, b + h * t], n = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (n < far) { far = n; best = q; }
  });
  return best;
}
export const gap = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * DEEP);
const clear = (poly, a, b) => { for (let i = 1; i < 24; i++) { const p = [a[0] + ((b[0] - a[0]) * i) / 24, a[1] + ((b[1] - a[1]) * i) / 24]; if (!inside(poly, p)) { const q = clamp(poly, p); if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 2) return false; } } return true; };
// 道すじ: まっすぐ行けなければ、曲がり角を通る
export function route(poly, from, to) {
  const a = clamp(poly, from), b = clamp(poly, to);
  if (clear(poly, a, b)) return [b];
  const pts = [a, ...poly, b], end = pts.length - 1, cost = pts.map((_, i) => (i ? Infinity : 0)), prev = [], done = new Set();
  for (;;) {
    let i = -1;
    cost.forEach((c, k) => { if (!done.has(k) && c < Infinity && (i < 0 || c < cost[i])) i = k; });
    if (i < 0 || i === end) break;
    done.add(i);
    pts.forEach((p, k) => { const c = cost[i] + gap(pts[i], p); if (!done.has(k) && c < cost[k] && clear(poly, pts[i], p)) { cost[k] = c; prev[k] = i; } });
  }
  if (cost[end] === Infinity) return [b];
  const way = [];
  for (let k = end; k; k = prev[k]) way.unshift(pts[k]);
  return way;
}
// 1こまぶん進む。戻り値は [新しい位置, 残りの道すじ]
export function stride(pos, way, dist) {
  while (way.length && dist > 0) {
    const [t] = way, d = gap(pos, t);
    if (d <= dist) { pos = t; way = way.slice(1); dist -= d; } else { pos = [pos[0] + ((t[0] - pos[0]) * dist) / d, pos[1] + ((t[1] - pos[1]) * dist) / d]; dist = 0; }
  }
  return [pos, way];
}
// 主人公のどちらの肩にロロを出すか（横のずれ。背の高さの何倍か）。画面の外へ出る分は内側に寄せ、寄せると主人公の背中に隠れるなら、反対の肩へ。x = 画面の左はしから主人公まで、wide = 画面の幅
export function beside(want, x, wide, T, half = 0.15) {
  const hold = (q) => Math.max(half - x / T, Math.min((wide - x) / T - half, q)), near = hold(want), far = hold(-want), side = Math.sign(want);
  return near * side >= 0.26 ? near : far * -side > near * side ? far : near;
}
// その奥行きに立つ人の背の高さ
export const tall = ([y1, h1, y2, h2], y) => h1 + ((h2 - h1) * (y - y1)) / (y2 - y1);
// from から to へ行くとき、つぎに入る場所
export function toward(links, from, to) {
  if (from === to) return null;
  const seen = new Set([from]), q = links(from).map((x) => [x, x]);
  while (q.length) { const [x, first] = q.shift(); if (x === to) return first; if (seen.has(x)) continue; seen.add(x); links(x).forEach((y) => seen.has(y) || q.push([y, first])); }
  return null;
}
// 絵の見せ方: [倍率, 足もとを画面の上から何割の所に置くか]。横長の画面では、右下にボタンがならぶので、道に立つ人や宝箱が、その裏に入らないようにする
export function lens(w, h, wide) {
  const flat = w / h >= 0.9, pad = h <= 520 ? 74 : 96; // ボタンのならぶ所の高さ
  if (!flat) return [Math.max(w / wide, h / 1024), Math.min(0.84, (h - 112) / h)];
  return [Math.max(w / wide, h / 1024, Math.min((pad + 8) / 134, w < 640 ? 0.54 : 1)), Math.min(0.84, (h - pad - 24) / h)];
}
