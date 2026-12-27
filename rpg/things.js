// 町の絵の上に描く、宝箱と、町の外のノイズ
import { sprite } from "./puppet";
// 夜祭りの宝箱: 木箱に、紅白のひも。開けたあとは、ふたが起きて、ひもがほどけたまま残る
const CHEST = { w: 1000, h: 960, foot: 838, mid: 492, k: 0.115 }; // もとの絵の寸法と、足もとの高さ
export function chest(g, x, y, z, open, t) {
  const img = sprite(open ? "chest2" : "chest"), { w, h, foot, mid, k } = CHEST;
  if (!open) sprite("chest2"); // 開けた瞬間に、消えないように
  g.save(); g.translate(x, y); g.scale(z, z);
  if (!open) { const l = g.createRadialGradient(0, -30, 4, 0, -30, 84); l.addColorStop(0, `rgba(255,214,130,${0.42 + Math.sin(t * 2.4) * 0.12})`); l.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = l; g.fillRect(-86, -116, 172, 172); }
  g.fillStyle = "rgba(6,9,26,.5)"; g.beginPath(); g.ellipse(2, -1, 54, 11, -0.06, 0, 7); g.fill();
  if (img.naturalWidth) g.drawImage(img, -mid * k, -foot * k, w * k, h * k);
  const u = (t * 0.5) % 1; if (!open && u < 0.35) { const a = Math.sin((u / 0.35) * Math.PI); g.fillStyle = `rgba(255,246,214,${a})`; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 2.6 : 12 * a, v = (i * Math.PI) / 4; g.lineTo(34 + Math.sin(v) * r, -64 - Math.cos(v) * r); } g.fill(); }
  g.restore();
}
export const SOFT = ["noise", "foe-jelly"]; // 波うつように揺れてよい、やわらかい敵
// 町の外のノイズ: 黒いもやをまとって、宙にうく。かたいものは、体をゆするだけにする
export function ghost(g, name, x, y, T, t, dir) {
  const img = sprite(name); if (!img.naturalWidth) return;
  const H = T * 0.74, W = (H * img.naturalWidth) / img.naturalHeight, lift = T * 0.1 + Math.sin(t * 1.9) * T * 0.025, cy = y - lift - H / 2, n = 26;
  g.fillStyle = "rgba(6,8,24,.4)"; g.beginPath(); g.ellipse(x, y, W * 0.3, T * 0.022, 0, 0, 7); g.fill();
  const l = g.createRadialGradient(x, cy, H * 0.1, x, cy, H * 0.72); l.addColorStop(0, "rgba(255,120,60,.3)"); l.addColorStop(0.5, "rgba(70,16,60,.42)"); l.addColorStop(1, "rgba(20,8,40,0)"); g.fillStyle = l; g.fillRect(x - H, cy - H, H * 2, H * 2);
  g.save(); g.translate(x, cy - H / 2); if (dir < 0) g.scale(-1, 1);
  for (let i = 0; i < n; i++) { const v = i / n; g.drawImage(img, 0, img.naturalHeight * v, img.naturalWidth, img.naturalHeight / n, -W / 2 + (SOFT.includes(name) ? Math.sin(t * 3 + v * 7) * T * 0.012 * (0.4 + v) : Math.sin(t * 1.6) * (0.5 - v) * T * 0.03), H * v, W, H / n + 0.7); }
  g.restore();
}
