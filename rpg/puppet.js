// 1枚の立ち絵を、紙芝居の人形のように動かす。横の帯に切り、腰から下は左右の脚に分けて振る
import { settle } from "./queue.js";
const cache = new Map();
export function sprite(name, priority = "auto") {
  if (!cache.has(name)) { const i = new Image(); i.fetchPriority = priority; i.src = `/rpg/${name}.webp`; cache.set(name, i); i.onerror = () => setTimeout(() => cache.delete(name), 4000); } // 読めなかった絵は、少し待って読み直す
  return cache.get(name);
}
export const bring = (name, priority) => settle(sprite(name, priority), name);
// hip = 腰の高さ（頭の上 0 〜 足 1）、mid = 両脚の境目、face = 絵が向いている方向
export const BODY = {
  hero_m: { hip: 0.56, mid: 0.55, face: -1, legs: true }, hero_f: { hip: 0.62, mid: 0.52, face: -1, legs: true }, hero_f2: { hip: 0.62, mid: 0.52, face: -1, legs: true },
  riku: { hip: 0.55, mid: 0.5, face: -1, legs: true }, ai: { hip: 0.78, mid: 0.52, face: -1, legs: true }, hibiki: { hip: 0.56, mid: 0.44, face: -1, legs: true },
  kanade: { hip: 0.55, mid: 0.5, face: -1, legs: true }, noboru: { hip: 0.62, mid: 0.46, face: 1, legs: true }, mio: { hip: 0.72, mid: 0.5, face: -1, legs: true },
  old: { hip: 0.6, mid: 0.5, face: 1, legs: true }, mother: { hip: 1, face: -1 },
  mute: { hip: 1, face: -1 }, shihan: { hip: 1, face: 1 }, lolo: { hip: 1, face: -1, float: true }, noise: { hip: 1, face: 1 },
};
const ROWS = 54;
const pulse = (k) => (k <= 0 || k >= 1 ? 0 : k < 0.35 ? Math.sin((k / 0.35) * (Math.PI / 2)) : Math.cos(((k - 0.35) / 0.65) * (Math.PI / 2)));
export const LENGTH = { attack: 0.5, hit: 0.5, joy: 1.6, magic: 0.8, guard: 0.9 };
// action: idle / walk / attack / hit / joy / magic / guard。age = その動きを始めてからの秒数、sway = 立ったままの体の傾き
export function puppet(g, name, x, foot, H, { t = 0, dir = 1, action = "idle", age = 0, shade = 0, alpha = 1, still = false, sway = 0 } = {}) {
  const img = sprite(name), b = BODY[name];
  if (!img.naturalWidth || !b) return;
  const iw = img.naturalWidth, ih = img.naturalHeight, W = (H * iw) / ih, flip = dir === b.face ? 1 : -1, k = LENGTH[action] ? age / LENGTH[action] : 0, p = pulse(k);
  if (LENGTH[action] && k >= 1) action = "idle";
  if (still && action === "idle") t = 0;
  const step = Math.sin(t * 9), walk = action === "walk";
  let lift = walk ? Math.abs(Math.cos(t * 9)) * H * 0.012 : b.float ? Math.sin(t * 2.2) * H * 0.04 + H * 0.06 : 0, lean = walk ? 0.02 : sway, slide = 0, squash = 1 + (walk || still ? 0 : Math.sin(t * 2) * 0.004);
  if (action === "attack") { lean = 0.16 * p; slide = 0.2 * p; }
  if (action === "magic") { lift += 0.09 * p * H; squash += 0.03 * p; lean = -0.03 * p; }
  if (action === "guard") { squash -= 0.05 * p; lean = -0.05 * p; }
  if (action === "hit") { lean = -0.13 * p; slide = -0.07 * p + Math.sin(age * 60) * 0.012 * p; }
  if (action === "joy") { const j = Math.abs(Math.sin(age * 6.5)) * Math.max(0, 1 - k * 0.6); lift += j * H * 0.11; squash += j * 0.03 - (j < 0.15 ? 0.03 : 0); }
  // 影
  if (alpha === 1) {
    g.fillStyle = `rgba(8,10,26,${0.42 - Math.min(0.22, lift / H)})`;
    g.beginPath();
    g.ellipse(x + slide * H * dir, foot, W * 0.36 * (1 - lift / H), H * 0.018, 0, 0, 7);
    g.fill();
  }
  g.save();
  g.translate(x + slide * H * dir, foot - lift);
  g.scale(flip, 1);
  g.globalAlpha = alpha;
  const rh = ih / ROWS, h = (H * squash) / ROWS, face = b.face;
  for (let r = 0; r < ROWS; r++) {
    const u = (r + 0.5) / ROWS, up = 1 - u, y = -H * squash + r * h, bend = face * lean * up * up * H * 1.4 + (still ? 0 : Math.sin(t * 1.7 + up * 2) * 0.004 * up * H);
    if (!b.legs || !walk || u < b.hip) { g.drawImage(img, 0, r * rh, iw, rh, -W / 2 + bend, y, W, h + 0.8); continue; }
    const w = (u - b.hip) / (1 - b.hip), mid = iw * b.mid, sw = step * w * H * 0.055 * face;
    // 前へ出る脚は少し持ち上がる
    const upL = Math.max(0, Math.cos(t * 9)) * w * H * 0.03, upR = Math.max(0, -Math.cos(t * 9)) * w * H * 0.03;
    g.drawImage(img, 0, r * rh, mid, rh, -W / 2 + bend + sw, y - upL, W * b.mid + 0.6, h + 0.8);
    g.drawImage(img, mid, r * rh, iw - mid, rh, -W / 2 + W * b.mid + bend - sw, y - upR, W * (1 - b.mid), h + 0.8);
  }
  g.restore();
}
