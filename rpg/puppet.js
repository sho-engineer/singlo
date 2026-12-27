// 1枚の立ち絵を、紙芝居の人形のように動かす。横の帯に切ってゆらす。脚は切り離さない（主人公の歩きは、下の walker がコマで描く）
import { file, settle } from "./queue.js";
const cache = new Map();
export function sprite(name, priority = "auto") {
  if (!cache.has(name)) { const i = new Image(); i.fetchPriority = priority; i.src = file(name); cache.set(name, i); i.onerror = () => setTimeout(() => cache.delete(name), 4000); } // 読めなかった絵は、少し待って読み直す
  return cache.get(name);
}
if (typeof window !== "undefined") window.addEventListener("online", () => { for (const [n, i] of cache) if (i.complete && !i.naturalWidth) cache.delete(n); }); // 圏外から戻ったら、すぐに読み直す
export const bring = (name, priority) => settle(sprite(name, priority), name);
// face = 絵が向いている方向
export const BODY = {
  hero_m: { face: -1 }, hero_f: { face: -1 }, hero_f2: { face: -1 },
  riku: { face: -1 }, ai: { face: -1 }, hibiki: { face: -1 },
  kanade: { face: -1 }, noboru: { face: 1 }, mio: { face: -1 },
  old: { face: 1 }, mother: { face: -1 },
  mute: { face: -1 }, shihan: { face: 1 }, lolo: { face: -1, float: true }, noise: { face: 1 },
};
// 表情ちがいの絵: ふだんの絵（枠）からの [横, 足もと] のずれ
const MOOD = { lolo_hit: [-256, -43], lolo_joy: [-3, -5], lolo_lend: [-109, -76] };
const ROWS = 54;
const pulse = (k) => (k <= 0 || k >= 1 ? 0 : k < 0.35 ? Math.sin((k / 0.35) * (Math.PI / 2)) : Math.cos(((k - 0.35) / 0.65) * (Math.PI / 2)));
export const LENGTH = { attack: 0.5, hit: 0.5, joy: 1.6, magic: 0.8, guard: 0.9 };
// action: idle / walk / attack / hit / joy / magic / guard。age = その動きを始めてからの秒数、sway = 立ったままの体の傾き
export function puppet(g, name, x, foot, H, { t = 0, dir = 1, action = "idle", age = 0, shade = 0, alpha = 1, still = false, sway = 0, mood = "" } = {}) {
  const img = sprite(name), b = BODY[name];
  if (!img.naturalWidth || !b) return;
  const iw = img.naturalWidth, ih = img.naturalHeight, W = (H * iw) / ih, flip = dir === b.face ? 1 : -1, k = LENGTH[action] ? age / LENGTH[action] : 0, p = pulse(k);
  if (LENGTH[action] && k >= 1) action = "idle";
  if (still && action === "idle") t = 0;
  const walk = action === "walk";
  let lift = walk ? Math.abs(Math.sin(t * 9)) * H * 0.022 : b.float ? Math.sin(t * 2.2) * H * 0.04 + H * 0.06 : 0, lean = walk ? 0.018 + Math.sin(t * 9) * 0.022 : sway, slide = 0, squash = 1 + (walk || still ? 0 : Math.sin(t * 2) * 0.004);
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
  const alt = mood && sprite(mood), pic = alt && alt.naturalWidth ? alt : img, [ox, oy] = pic === img ? [0, 0] : MOOD[mood], z = H / ih;
  const pw = pic.naturalWidth, rh = pic.naturalHeight / ROWS, h = (rh * z) * squash, bottom = oy * z, face = b.face;
  for (let r = 0; r < ROWS; r++) {
    const y = bottom - (ROWS - r) * h, up = (ROWS - r - 0.5) * h / (H * squash) - oy / ih, bend = face * lean * up * Math.abs(up) * H * 1.4 + (still ? 0 : Math.sin(t * 1.7 + up * 2) * 0.004 * up * H);
    g.drawImage(pic, 0, r * rh, pw, rh, -W / 2 + ox * z + bend, y, pw * z, h + 0.8);
  }
  g.restore();
}
// 主人公の歩き。12コマで左右の2歩（6コマずつ2段）。コマは、立ち絵に骨を入れて作ってある
const WALK = { hero_m: ["walk_m", 575], hero_f: ["walk_f", 640], hero_f2: ["walk_f", 640] }, CELL = 6;
export const walkOf = (hero) => ["walk_" + hero[5], "walkb_" + hero[5]];
const cell = (g, img, step, x, y, w, h) => { const k = Math.floor((((step / (Math.PI * 2)) % 1) + 1) * 12) % 12, W = img.naturalWidth / CELL, H = img.naturalHeight / 2; g.drawImage(img, (k % CELL) * W, k < CELL ? 0 : H, W, H, x, y, w, h); };
export function walker(g, hero, x, foot, H, step, dir) {
  const [name, wide] = WALK[hero], img = sprite(name), k = H / 1400;
  if (!img.naturalWidth) return false;
  g.fillStyle = "rgba(8,10,26,.4)"; g.beginPath(); g.ellipse(x, foot, H * 0.17, H * 0.018, 0, 0, 7); g.fill();
  g.save(); g.translate(x, foot); if (dir > 0) g.scale(-1, 1);
  cell(g, img, step, -(140 + wide / 2) * k, -1420 * k, 860 * k, 1430 * k);
  g.restore();
  return true;
}
// 後ろ姿のコマ。もとの絵（353×1065）と同じ座標で描く
export const walkerBack = (g, hero, step) => { const img = sprite("walkb_" + hero[5]); if (!img.naturalWidth) return false; cell(g, img, step, -24, -20, 400, 1100); return true; };
