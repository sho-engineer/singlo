// 町の景色（絵）。道の奥へ向かって歩く。x は町の中の位置（townmap.js）で、向きを変えると左右が入れかわる。
// 縦長の画面（tall）と横長の画面（wide）で、別の絵を使う
import { PLACES } from "./townmap";
import { sprite } from "./puppet";
// U・H = 絵の世界の大きさ、VP = 道の消える点、hero = 主人公の足もとの x、side = 人が立つ横の間、tall = 主人公の背の高さ
export const LAY = {
  tall: { U: 481, H: 1024, VP: [196, 505], hero: 207, side: 150, size: 466, foot: 846 },
  wide: { U: 1536, H: 1024, VP: [800, 560], hero: 690, side: 210, size: 520, foot: 996 },
};
// w = 絵の幅（世界の単位）、vp = その絵での道の消える点、sign = 看板の四すみ（左上・右上・右下・左下）、noren = のれん、door = 入口、spot = 目的地のしるし
const PIC = {
  tall: {
    shop: { img: "stage-shop", w: 481, vp: [196, 505], sign: [[312, 277], [477, 214], [478, 327], [313, 390]], noren: [[361, 393], [434, 382], [433, 473], [360, 476]], door: [352, 470] },
    sea: { img: "stage-rain", w: 481, vp: [196, 517], spot: [330, 640] },
    dawn: { img: "stage-dawn", w: 481, vp: [196, 548], spot: [330, 660] },
    under: { img: "stage-under", w: 481, vp: [237, 443], spot: [250, 560] },
    school: { img: "stage-school", w: 481, vp: [206, 490], spot: [305, 404], at: { hall: [397, 474] } },
  },
  wide: {
    shop: { img: "bg-street", w: 1536, vp: [866, 560], sign: [[553, 236], [801, 309], [801, 386], [553, 349]], noren: [[686, 408], [747, 412], [747, 474], [686, 474]], door: [716, 540] },
    sea: { img: "bg-rain", w: 1536, vp: [768, 530], spot: [1000, 640] },
    dawn: { img: "bg-dawn", w: 1536, vp: [768, 580], spot: [1000, 700] },
    under: { img: "bg-under", w: 1536, vp: [782, 541], spot: [830, 640] },
    school: { img: "bg-school", w: 1536, vp: [700, 575], spot: [949, 380], at: { hall: [1318, 520] }, eye: { hall: [900, 575] } },
  },
};
const SHOP = { shop: 1, library: 1, ware: 1 };
const NAMES = { ware: "第三倉庫" };
export const isShop = (i) => !!SHOP[PLACES[i].kind];
const picOf = (p, dawn) => (SHOP[p.kind] ? "shop" : p.kind === "bridge" ? "under" : p.kind === "school" ? "school" : dawn ? "dawn" : "sea");
export const picNames = (lay, dry) => Object.values(PIC[lay]).map((p) => p.img + (dry && DRY[p.img] ? "-dry" : ""));
export const DRY = { "stage-shop": 1, "stage-rain": 1, "bg-street": 1, "bg-rain": 1 }; // 雨のあがった絵があるもの
export const segment = (x) => {
  let i = 0;
  while (i < PLACES.length - 1 && x > (PLACES[i].x + PLACES[i + 1].x) / 2) i++;
  const a = i ? (PLACES[i - 1].x + PLACES[i].x) / 2 : 0, b = i < PLACES.length - 1 ? (PLACES[i].x + PLACES[i + 1].x) / 2 : PLACES[i].x + 240;
  return { i, u: Math.max(0, Math.min(1, (x - a) / (b - a))) };
};
// 道の消える点をそろえ、すき間が出ない大きさにする
function fit(L, p, h, id) {
  const [vx, vy] = p.eye?.[id] || p.vp, [X, Y] = L.VP, z = Math.max(1, X / vx, (L.U - X) / (p.w - vx), Y / vy, (L.H - Y) / (h - vy));
  return { z, ox: X - vx * z, oy: Y - vy * z };
}
// 看板は1枚の板に描いてから、縦の細い帯に分けて、絵の看板の形に合わせる
const boards = new Map();
function boardOf(p, wide) {
  const key = p.id + wide, ready = document.documentElement.dataset.letters === "all" && document.fonts?.check?.('400 40px "Yuji First", "Yuji Boku"', NAMES[p.id] || p.sign || "歌") !== false, had = boards.get(key);
  if (had && had.ready === ready) return had.c;
  const c = document.createElement("canvas"), w = (c.width = 520), h = (c.height = wide ? 210 : 270), g = c.getContext("2d"), s = NAMES[p.id] || p.sign, color = p.color || "#46506b";
  g.fillStyle = wide ? "#1c120e" : "#3a2418"; g.fillRect(0, 0, w, h);
  g.fillStyle = wide ? "#7a5836" : "#c9974f"; g.fillRect(8, 8, w - 16, h - 16);
  const f = g.createLinearGradient(0, 0, w, h);
  f.addColorStop(0, wide ? color : "#f3dcae"); f.addColorStop(1, wide ? color : "#ffe9bd");
  g.fillStyle = f; g.fillRect(16, 16, w - 32, h - 32);
  if (wide) { const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, "rgba(255,196,110,.42)"); v.addColorStop(0.5, "rgba(255,170,80,.08)"); v.addColorStop(1, "rgba(8,6,20,.4)"); g.fillStyle = v; g.fillRect(16, 16, w - 32, h - 32); }
  else { g.fillStyle = color; g.fillRect(16, h - 46, w - 32, 30); }
  const rows = !wide && s.length > 5 ? [s.slice(0, Math.ceil(s.length / 2)), s.slice(Math.ceil(s.length / 2))] : [s], px = Math.min(wide ? 150 : rows.length > 1 ? 104 : 150, 460 / Math.max(...rows.map((q) => q.length)));
  g.font = `400 ${px}px "Yuji First", "Yuji Boku", serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = wide ? "#ffe7bd" : "#1d1512";
  rows.forEach((q, k) => g.fillText(q, w / 2, (wide ? h / 2 : (h - 30) / 2) + (k - (rows.length - 1) / 2) * px * 1.06 + 4));
  boards.set(key, { c, ready });
  return c;
}
function quad(g, img, [a, b, c, d]) {
  const n = 40;
  for (let i = 0; i < n; i++) {
    const u = i / n, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, y2 = d[1] + (c[1] - d[1]) * u;
    g.drawImage(img, img.width * u, 0, img.width / n, img.height, x, y, (b[0] - a[0]) / n + 0.6, y2 - y);
  }
}
// 1か所ぶんの景色。zoom は進むほど大きくなる
export function view(g, lay, i, { flip, zoom, alpha = 1, lit = 0.5, open = true, dawn = false, dry = false }) {
  const L = LAY[lay], p = PLACES[i], shop = SHOP[p.kind], q = PIC[lay][picOf(p, dawn)], img = sprite(q.img + (dry && DRY[q.img] ? "-dry" : ""));
  if (!img.naturalWidth || alpha <= 0) return;
  const h = (q.w * img.naturalHeight) / img.naturalWidth, vx = flip ? L.U - L.VP[0] : L.VP[0], { z, ox, oy } = fit(L, q, h, p.id);
  g.save();
  g.globalAlpha = alpha;
  g.translate(vx, L.VP[1]);
  g.scale(zoom, zoom);
  g.translate(-vx, -L.VP[1]);
  g.save();
  if (flip) { g.translate(L.U, 0); g.scale(-1, 1); }
  g.translate(ox, oy);
  g.scale(z, z);
  g.drawImage(img, 0, 0, q.w, h);
  if (shop && p.id !== "karaoke") {
    const [a, b, c, d] = q.noren;
    if (lay === "tall") g.globalCompositeOperation = "color";
    g.fillStyle = p.color || "#46506b";
    if (lay === "tall") { g.beginPath(); [a, b, c, d].forEach((k, n) => g[n ? "lineTo" : "moveTo"](...k)); g.fill(); }
    else for (let k = 0; k < 4; k++) { const u = k / 4, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u, w = (b[0] - a[0]) / 4; g.fillRect(x + 0.8, y, w - 1.6, c[1] - b[1] - (k % 2) * 3); }
    g.globalCompositeOperation = "source-over";
  }
  if (shop && !open) { // 灯りの消えた店
    const [x0, x1] = lay === "tall" ? [150, 330] : [860, 700], n = g.createLinearGradient(x0, 0, x1, 0);
    n.addColorStop(0, "rgba(9,14,38,0)"); n.addColorStop(1, "rgba(9,14,38,.66)");
    g.fillStyle = n;
    lay === "tall" ? g.fillRect(150, 0, q.w - 150, h) : g.fillRect(0, 0, 860, h);
  }
  g.restore();
  if (shop && (flip || p.id !== "karaoke")) {
    const to = ([x, y]) => [flip ? L.U - (ox + x * z) : ox + x * z, oy + y * z], [a, b, c, d] = q.sign.map(to);
    quad(g, boardOf(p, lay === "wide"), flip ? [b, a, d, c] : [a, b, c, d]);
  }
  if (lit < 0.9) { g.fillStyle = `rgba(8,12,34,${(0.9 - lit) * 0.24})`; g.fillRect(-60, -60, L.U + 120, L.H + 120); }
  g.restore();
}
// 道の上の、少し先にいるもの: d = 自分からの距離。足もとの位置と大きさを返す
export function ahead(lay, d, feet, flip, side) {
  const L = LAY[lay], s = 190 / (190 + Math.max(-28, d)), c = flip ? L.U - L.VP[0] : L.VP[0], lean = (L.hero - L.VP[0]) * s;
  return { s, x: c + (flip ? -1 : 1) * (lean + side * s), y: L.VP[1] + 5 + (feet - L.VP[1] - 5) * s, alpha: Math.max(0, Math.min(1, 1 - (-d - 72) / 32, (1500 - d) / 500)) };
}
// 目的地のしるしの位置
export function mark(lay, i, flip, dawn) {
  const L = LAY[lay], q = PIC[lay][picOf(PLACES[i], dawn)], img = sprite(q.img), { z, ox, oy } = fit(L, q, img.naturalWidth ? (q.w * img.naturalHeight) / img.naturalWidth : L.H, PLACES[i].id), [x, y] = q.at?.[PLACES[i].id] || q.door || q.spot;
  return [flip ? L.U - (ox + x * z) : ox + x * z, oy + y * z];
}
// 後ろ姿。左右の足を、すその位置から下で交互に縮めて歩かせる
export function back(g, hero, x, feet, h, step, moving) {
  const img = sprite("back_" + hero.slice(-1));
  if (!img.naturalWidth) return;
  const k = h / img.naturalHeight, w = img.naturalWidth, hem = Math.round(img.naturalHeight * 0.53), cut = Math.round(w * 0.55), s = moving ? Math.sin(step) : 0, bob = moving ? Math.abs(Math.cos(step)) * h * 0.012 : 0;
  g.save();
  g.translate(x, feet);
  // 地面の照り返し
  g.fillStyle = "rgba(4,8,24,.42)";
  g.beginPath();
  g.ellipse(6 * (h / 465), 2, h * 0.13, h * 0.02, 0, 0, 7);
  g.fill();
  g.scale(k, k);
  g.translate(-w * 0.55, -img.naturalHeight - bob / k);
  // マイクのコード
  g.strokeStyle = "#c4571f";
  g.lineWidth = 9;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(34, img.naturalHeight * 0.575);
  g.bezierCurveTo(95 + s * 14, img.naturalHeight * 0.74, 50 - s * 20, img.naturalHeight * 0.9, -40, img.naturalHeight * 0.98 + bob / k);
  g.quadraticCurveTo(-130, img.naturalHeight * 1.03, -260 + s * 10, img.naturalHeight * 1.09 + bob / k);
  g.stroke();
  const low = img.naturalHeight - hem;
  g.drawImage(img, 0, hem, cut, low, 0, hem, cut, low * (1 - 0.035 * s));
  g.drawImage(img, cut, hem, w - cut, low, cut, hem, w - cut, low * (1 + (moving ? 0.03 * s - 0.03 : 0)));
  g.save();
  g.translate(w / 2, hem);
  g.rotate(s * 0.012);
  g.translate(-w / 2, -hem);
  g.drawImage(img, 0, 0, w, hem + 1, 0, 0, w, hem + 1);
  g.restore();
  g.restore();
}
