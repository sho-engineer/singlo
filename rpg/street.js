// 町の景色（絵）。道の奥へ向かって歩く。x は町の中の位置（townmap.js）で、向きを変えると左右が入れかわる
import { PLACES } from "./townmap";
import { sprite } from "./puppet";
export const U = 481; // 絵の横幅を基準の長さにする
const VP = [196, 505]; // 道の消える点
const SIGN = [[312, 277], [477, 214], [313, 390]]; // 看板の左上・右上・左下
const NOREN = [[361, 393], [434, 382], [433, 473], [360, 476]];
const SHOP = { shop: 1, library: 1, ware: 1 };
const names = { ware: "第三倉庫" };
export const segment = (x) => {
  let i = 0;
  while (i < PLACES.length - 1 && x > (PLACES[i].x + PLACES[i + 1].x) / 2) i++;
  const a = i ? (PLACES[i - 1].x + PLACES[i].x) / 2 : 0, b = i < PLACES.length - 1 ? (PLACES[i].x + PLACES[i + 1].x) / 2 : PLACES[i].x + 240;
  return { i, u: Math.max(0, Math.min(1, (x - a) / (b - a))) };
};
function board(g, p, flip) {
  const [a, b, c] = SIGN, w = 400, h = 270, m = ([x, y]) => (flip ? [U - x, y] : [x, y]);
  const [o, r, d] = flip ? [m(b), m(a), [U - b[0], b[1] + (c[1] - a[1])]] : [a, b, c];
  g.save();
  g.transform((r[0] - o[0]) / w, (r[1] - o[1]) / w, (d[0] - o[0]) / h, (d[1] - o[1]) / h, o[0], o[1]);
  g.fillStyle = "#3a2418";
  g.fillRect(-10, -10, w + 20, h + 20);
  g.fillStyle = "#c9974f";
  g.fillRect(-2, -2, w + 4, h + 4);
  const f = g.createLinearGradient(0, 0, w, h);
  f.addColorStop(0, "#f3dcae");
  f.addColorStop(1, "#ffe9bd");
  g.fillStyle = f;
  g.fillRect(6, 6, w - 12, h - 12);
  g.fillStyle = p.color || "#46506b";
  g.fillRect(6, h - 34, w - 12, 28);
  const s = names[p.id] || p.sign, rows = s.length > 5 ? [s.slice(0, Math.ceil(s.length / 2)), s.slice(Math.ceil(s.length / 2))] : [s], px = Math.min(rows.length > 1 ? 104 : 150, 370 / Math.max(...rows.map((q) => q.length)));
  g.font = `400 ${px}px "Yuji Boku", serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#1d1512";
  rows.forEach((q, k) => g.fillText(q, w / 2, (h - 34) / 2 + (k - (rows.length - 1) / 2) * px * 1.06 + 4));
  g.restore();
}
// 1か所ぶんの景色。zoom は進むほど大きくなる
export function view(g, i, { flip, zoom, alpha = 1, lit = 0.5, open = true, dawn = false }) {
  const p = PLACES[i], shop = SHOP[p.kind], img = sprite(shop ? "stage-shop" : dawn ? "stage-dawn" : "stage-rain");
  if (!img.naturalWidth || alpha <= 0) return;
  const H = (U * img.naturalHeight) / img.naturalWidth, vx = flip ? U - VP[0] : VP[0];
  g.save();
  g.globalAlpha = alpha;
  g.translate(vx, VP[1]);
  g.scale(zoom, zoom);
  g.translate(-vx, -VP[1]);
  g.save();
  if (flip) { g.translate(U, 0); g.scale(-1, 1); }
  g.drawImage(img, 0, 0, U, H);
  if (shop && p.id !== "karaoke") {
    g.globalCompositeOperation = "color";
    g.fillStyle = p.color || "#46506b";
    g.beginPath();
    NOREN.forEach((q, k) => g[k ? "lineTo" : "moveTo"](...q));
    g.fill();
    g.globalCompositeOperation = "source-over";
  }
  if (shop && !open) { // 灯りの消えた店
    const n = g.createLinearGradient(150, 0, 330, 0);
    n.addColorStop(0, "rgba(9,14,38,0)");
    n.addColorStop(1, "rgba(9,14,38,.62)");
    g.fillStyle = n;
    g.fillRect(150, 0, U - 150, H);
  }
  g.restore();
  if (shop && (flip || p.id !== "karaoke")) board(g, p, flip);
  if (lit < 0.9) { g.fillStyle = `rgba(8,12,34,${(0.9 - lit) * 0.22})`; g.fillRect(-50, 0, U + 100, H); }
  g.restore();
}
// 道の上の、少し先にいるもの: d = 自分からの距離。足もとの位置と大きさを返す
export function ahead(d, feet, flip, side = 135) {
  const s = 190 / (190 + Math.max(-28, d)), c = flip ? U - VP[0] : VP[0];
  return { s, x: c + (flip ? -1 : 1) * side * s, y: VP[1] + 5 + (feet - VP[1] - 5) * s, alpha: Math.max(0, Math.min(1, 1 - (-d - 72) / 32, (1500 - d) / 500)) };
}
export const doorway = (flip) => [flip ? U - 352 : 352, 470];
export const isShop = (i) => !!SHOP[PLACES[i].kind];
// 後ろ姿。左右の足を、すその位置から下で交互に縮めて歩かせる
export function back(g, x, feet, h, step, moving) {
  const img = sprite("back_f");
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
