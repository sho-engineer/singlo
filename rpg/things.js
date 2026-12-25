// 町の絵の上に描く、宝箱と、町の外のノイズ
import { sprite } from "./puppet";
const INK = "#11162c";
// 夜祭りの宝箱: 小さな木箱に、紅白のひも。開けたあとは、ふたが起きたまま残る
export function chest(g, x, y, z, open, t) {
  g.save(); g.translate(x, y); g.scale(z, z);
  if (!open) { const l = g.createRadialGradient(0, -22, 2, 0, -22, 70); l.addColorStop(0, `rgba(255,214,130,${0.42 + Math.sin(t * 2.4) * 0.12})`); l.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = l; g.fillRect(-72, -94, 144, 144); }
  g.fillStyle = "rgba(6,9,26,.45)"; g.beginPath(); g.ellipse(0, 1, 40, 9, 0, 0, 7); g.fill();
  g.strokeStyle = INK; g.lineWidth = 3; g.lineJoin = "round";
  const box = (c, l, t, w, h, r) => { g.fillStyle = c; g.beginPath(); g.roundRect(l, t, w, h, r); g.fill(); g.stroke(); };
  if (open) { g.fillStyle = "#4d2f22"; g.beginPath(); g.moveTo(-32, -31); g.lineTo(-29, -56); g.lineTo(29, -56); g.lineTo(32, -31); g.closePath(); g.fill(); g.stroke(); g.fillStyle = "#20131a"; g.beginPath(); g.ellipse(0, -31, 31, 6, 0, 0, 7); g.fill(); g.stroke(); }
  box("#8d5a35", -33, -31, 66, 31, 3);
  g.fillStyle = "rgba(255,214,150,.2)"; g.fillRect(-31, -29, 62, 5); g.fillStyle = "rgba(20,10,24,.28)"; g.fillRect(-31, -11, 62, 9);
  if (!open) {
    g.fillStyle = "#a96f42"; g.beginPath(); g.moveTo(-36, -29); g.quadraticCurveTo(-34, -48, -22, -48); g.lineTo(22, -48); g.quadraticCurveTo(34, -48, 36, -29); g.closePath(); g.fill(); g.stroke();
    for (const [c, d] of [["#f1e6d2", -4], ["#c23b33", 4]]) { g.fillStyle = c; g.fillRect(d - 4, -48, 8, 48); }
    g.lineWidth = 2; g.fillStyle = "#c23b33"; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(d * 9, -34, 9, 5.5, d * 0.5, 0, 7); g.fill(); g.stroke(); } g.fillStyle = "#f1e6d2"; g.beginPath(); g.arc(0, -33, 4, 0, 7); g.fill(); g.stroke();
    const k = (t * 0.5) % 1; if (k < 0.35) { const a = Math.sin((k / 0.35) * Math.PI); g.fillStyle = `rgba(255,246,214,${a})`; g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 2.4 : 11 * a, w = (i * Math.PI) / 4; g.lineTo(23 + Math.sin(w) * r, -46 - Math.cos(w) * r); } g.fill(); }
  }
  g.restore();
}
// 町の外のノイズ: 黒いもやをまとって、宙にうく。横の帯ごとに、少しずつずらしてゆらす
export function ghost(g, name, x, y, T, t, dir) {
  const img = sprite(name); if (!img.naturalWidth) return;
  const H = T * 0.74, W = (H * img.naturalWidth) / img.naturalHeight, lift = T * 0.1 + Math.sin(t * 1.9) * T * 0.025, cy = y - lift - H / 2, n = 26;
  g.fillStyle = "rgba(6,8,24,.4)"; g.beginPath(); g.ellipse(x, y, W * 0.3, T * 0.022, 0, 0, 7); g.fill();
  const l = g.createRadialGradient(x, cy, H * 0.1, x, cy, H * 0.72); l.addColorStop(0, "rgba(255,120,60,.3)"); l.addColorStop(0.5, "rgba(70,16,60,.42)"); l.addColorStop(1, "rgba(20,8,40,0)"); g.fillStyle = l; g.fillRect(x - H, cy - H, H * 2, H * 2);
  g.save(); g.translate(x, cy - H / 2); if (dir < 0) g.scale(-1, 1);
  for (let i = 0; i < n; i++) { const v = i / n; g.drawImage(img, 0, img.naturalHeight * v, img.naturalWidth, img.naturalHeight / n, -W / 2 + Math.sin(t * 3 + v * 7) * T * 0.012 * (0.4 + v), H * v, W, H / n + 0.7); }
  g.restore();
}
