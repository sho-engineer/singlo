// 歌の景色: 桜、雪、花火など。えらんだ歌に合わせて、サビで舞台に広がる。絵の素材は使わず、その場で描く
const W = 528, H = 900, TAU = Math.PI * 2;
const loop = (v, n) => ((v % n) + n) % n;
function glow(g, x, y, r, rgb, a) {
  if (a <= 0.01) return;
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(0.32, `rgba(${rgb},${a * 0.45})`); q.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
}
// 舞い落ちるもの。[横の速さ, 落ちる速さ]。front = 手前を横切る、大きなひとひら
function fall(g, t, n, front, [vx, vy], each) {
  for (let i = 0; i < n; i++) {
    const z = front ? 2.1 : 0.75 + (i % 4) * 0.17, x = loop(i * 97.3 + t * (vx + (i % 5) * 4) * z + Math.sin(t * 0.9 + i) * 16, W + 60) - 30, y = loop(i * 61.7 + t * (vy + (i % 4) * 8) * z, H + 60) - 30;
    g.save(); g.translate(x, y); g.rotate(t * (0.5 + (i % 3) * 0.24) + i); each(z, i); g.restore();
  }
}
const line = (g, x, y, u, v) => { g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke(); };
const SHOW = ["255,214,120", "255,138,150", "140,226,255", "190,255,190"];
// 空と地面にうすくかける色 [上, 下]
export const WASH = {
  petal: ["120,90,170", "255,170,196"], hanabi: ["52,30,110", "255,128,74"], snow: ["60,90,170", "196,220,255"], shower: ["50,90,190", "126,190,255"], rainbow: ["90,170,255", "255,226,150"],
  star: ["30,40,140", "110,120,240"], moon: ["40,56,150", "170,190,255"], sea: ["30,120,190", "110,230,226"], wind: ["70,170,220", "176,240,170"], sun: ["210,80,90", "255,186,90"],
  firefly: ["20,80,90", "160,220,110"], leaf: ["150,70,60", "255,170,70"], ember: ["130,30,40", "255,120,40"], bubble: ["50,130,200", "160,230,255"],
};
const DRAW = {
  petal: (g, t, k, f) => fall(g, t, f ? 8 : 46, f, [15, 30], (z, i) => { g.fillStyle = `rgba(255,${190 + (i % 3) * 16},${210 + (i % 2) * 16},${(f ? 0.6 : 0.95) * k})`; g.beginPath(); g.ellipse(0, 0, 8.6 * z, (1 + 4.2 * Math.abs(Math.cos(t * 1.4 + i))) * z, 0, 0, TAU); g.fill(); }),
  leaf: (g, t, k, f) => fall(g, t, f ? 6 : 34, f, [13, 34], (z, i) => {
    g.fillStyle = `rgba(${["236,82,46", "255,150,50", "250,196,70"][i % 3]},${(f ? 0.62 : 0.95) * k})`; g.scale(1, 0.35 + 0.65 * Math.abs(Math.cos(t * 1.1 + i)));
    g.beginPath(); for (let j = 0; j <= 10; j++) { const a = (j / 10) * TAU, r = (j % 2 ? 4.2 : 10.4) * z; g[j ? "lineTo" : "moveTo"](Math.cos(a) * r, Math.sin(a) * r); } g.fill();
  }),
  snow: (g, t, k, f) => fall(g, t, f ? 9 : 70, f, [5, 22], (z, i) => glow(g, 0, 0, (4.4 + (i % 3) * 1.3) * z * 1.7, "240,248,255", (f ? 0.7 : 1) * k)),
  wind: (g, t, k, f) => {
    if (!f) { g.lineCap = "round"; for (let i = 0; i < 9; i++) { const u = loop(t * (0.24 + (i % 3) * 0.07) + i * 0.271, 1.4), y = 130 + ((i * 83) % 520), x = W + 90 - u * (W + 260), a = Math.sin(Math.min(1, u / 1.3) * Math.PI) * 0.5 * k; g.strokeStyle = `rgba(230,255,240,${a})`; g.lineWidth = 1.4 + (i % 3) * 0.7; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 50, y - 16, x + 90, y + 14, x + 150, y - 4); g.stroke(); } }
    // たんぽぽの綿毛
    for (let i = 0; i < (f ? 4 : 20); i++) { const z = f ? 2.2 : 1 + (i % 3) * 0.2, x = loop(i * 113 - t * (26 + (i % 4) * 7) * z, W + 60) - 30, y = loop(i * 71 - t * (9 + (i % 3) * 4) + Math.sin(t + i) * 14, 760); g.strokeStyle = `rgba(255,255,250,${(f ? 0.5 : 0.85) * k})`; g.lineWidth = 0.9 * z; for (let j = 0; j < 7; j++) { const a = -Math.PI * (0.1 + (0.8 * j) / 6) + Math.sin(t + i) * 0.2; line(g, x, y, x + Math.cos(a) * 7 * z, y + Math.sin(a) * 7 * z); } line(g, x, y, x + Math.sin(t + i) * 2, y + 8 * z); }
  },
  ember: (g, t, k, f) => { for (let i = 0; i < (f ? 7 : 52); i++) { const u = loop(t * (0.09 + (i % 5) * 0.022) + i * 0.618, 1), z = f ? 2 : 1, x = loop(i * 137.5 + Math.sin(t * 1.4 + i) * 26, W), y = 880 - u * 860; glow(g, x, y, (6 + (i % 4) * 3.4) * z, i % 3 ? "255,150,50" : "255,220,140", Math.sin(Math.PI * u) * (0.6 + 0.4 * Math.sin(t * 9 + i * 3)) * k); } },
  firefly: (g, t, k, f) => { if (!f) for (let i = 0; i < 30; i++) glow(g, loop(i * 151 + Math.sin(t * 0.5 + i * 2) * 60, W), 230 + ((i * 89) % 480) + Math.cos(t * 0.7 + i) * 34, 14 + (i % 3) * 6, "206,255,130", (0.5 + 0.5 * Math.sin(t * 1.9 + i * 1.7)) * k); },
  bubble: (g, t, k, f) => { if (f) return; g.lineWidth = 1.4; for (let i = 0; i < 30; i++) { const u = loop(t * (0.05 + (i % 4) * 0.018) + i * 0.379, 1), r = 6 + (i % 5) * 4.4, x = loop(i * 83.7, W) + Math.sin(t * 1.3 + i) * 9, y = 880 - u * 860, a = Math.sin(Math.PI * u) * k; g.strokeStyle = `rgba(226,246,255,${0.75 * a})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); g.fillStyle = `rgba(255,255,255,${0.7 * a})`; g.beginPath(); g.arc(x - r * 0.36, y - r * 0.4, r * 0.17, 0, TAU); g.fill(); } },
  star: (g, t, k, f) => {
    if (f) return;
    for (let i = 0; i < 64; i++) { const a = 0.35 + 0.65 * Math.abs(Math.sin(t * (0.6 + (i % 5) * 0.2) + i)); glow(g, (i * 137.5) % W, (i * 53.3) % 430, 4.2 + (i % 4) * 2.4, "236,240,255", a * k); }
    for (const j of [0, 1]) { const n = Math.floor((t + j * 1.9) / 3.8), u = loop(t + j * 1.9, 3.8) / 0.8; if (u > 1) continue; const x = 520 - loop(n * 151 + j * 90, 260) - u * 210, y = 30 + loop(n * 67, 120) + u * 118, q = g.createLinearGradient(x, y, x + 96, y - 54); q.addColorStop(0, `rgba(255,255,255,${Math.sin(Math.PI * u) * k})`); q.addColorStop(1, "rgba(180,200,255,0)"); g.strokeStyle = q; g.lineWidth = 2.6; line(g, x, y, x + 96, y - 54); }
  },
  moon: (g, t, k, f) => { if (f) return; DRAW.star(g, t, k * 0.6); glow(g, 258, 176, 210, "200,214,255", 0.5 * k); g.fillStyle = `rgba(246,244,224,${0.94 * k})`; g.beginPath(); g.arc(258, 176, 50, 0, TAU); g.fill(); g.fillStyle = `rgba(206,206,214,${0.35 * k})`; for (const [x, y, r] of [[243, 162, 11], [271, 188, 14], [265, 154, 6]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); } },
  sun: (g, t, k, f) => { if (f) return; glow(g, 300, 330, 330, "255,176,84", 0.62 * k); g.fillStyle = `rgba(255,232,170,${0.85 * k})`; g.beginPath(); g.arc(300, 330, 74, 0, TAU); g.fill(); for (let i = 0; i < 16; i++) { const y = 420 + i * 19, w = 46 + ((i * 37) % 90) * (0.7 + 0.3 * Math.sin(t * 1.6 + i)); g.fillStyle = `rgba(255,226,150,${0.24 * k})`; g.fillRect(300 - w / 2 + Math.sin(t + i) * 5, y, w, 2.4); } },
  rainbow: (g, t, k, f) => { if (f) return; g.lineWidth = 13; ["255,110,110", "255,170,90", "255,232,120", "150,240,150", "120,206,255", "130,150,255", "206,140,255"].forEach((c, i) => { g.strokeStyle = `rgba(${c},${0.5 * k})`; g.beginPath(); g.arc(270, 640, 520 - i * 13, Math.PI, TAU); g.stroke(); }); DRAW.shower(g, t, k * 0.4); },
  sea: (g, t, k, f) => {
    if (f) return;
    for (let i = 0; i < 44; i++) { const a = Math.max(0, Math.sin(t * (1 + (i % 4) * 0.35) + i * 2.1)) * k; g.fillStyle = `rgba(236,255,250,${0.8 * a})`; g.fillRect((i * 97.7) % W, 540 + ((i * 41) % 330), 14 + (i % 5) * 10, 2.4); }
    g.strokeStyle = `rgba(250,255,255,${0.85 * k})`; g.lineWidth = 2.4; g.lineCap = "round";
    for (let i = 0; i < 4; i++) { const x = loop(i * 160 + t * 22, W + 80) - 40, y = 96 + i * 34 + Math.sin(t * 0.8 + i) * 12, z = 9 + (i % 2) * 4, w = Math.sin(t * 5 + i) * 5; g.beginPath(); g.moveTo(x - z * 1.6, y - w); g.quadraticCurveTo(x - z * 0.7, y - 6 - w * 0.4, x, y); g.quadraticCurveTo(x + z * 0.7, y - 6 - w * 0.4, x + z * 1.6, y - w); g.stroke(); }
  },
  shower: (g, t, k, f) => {
    if (f) return;
    g.lineCap = "round"; g.lineWidth = 1.5;
    for (let i = 0; i < 46; i++) { const y = loop(t * (520 + (i % 6) * 60) + i * 131, H + 60) - 30, x = loop(i * 97.3 - y * 0.12, W + 40) - 20; g.strokeStyle = `rgba(${i % 4 ? "190,226,255" : "255,226,150"},${0.6 * k})`; line(g, x, y, x - 3, y + 20 + (i % 4) * 6); }
    g.lineWidth = 1.3; for (let i = 0; i < 12; i++) { const u = loop(t * 0.9 + i * 0.37, 1), n = Math.floor(t * 0.9 + i * 0.37); g.strokeStyle = `rgba(210,236,255,${(1 - u) * 0.7 * k})`; g.beginPath(); g.ellipse(loop(n * 173 + i * 91, W), 620 + ((n * 37 + i * 53) % 220), 5 + u * 26, 1.6 + u * 7, 0, 0, TAU); g.stroke(); }
  },
  hanabi: (g, t, k, f) => {
    if (f) return;
    g.lineCap = "round";
    for (let j = 0; j < 5; j++) {
      const P = 2.9, s = t + j * 0.63, u = loop(s, P), n = Math.floor(s / P), x = 60 + loop(n * 197 + j * 131, 410), y = 90 + loop(n * 83 + j * 57, 190), c = SHOW[loop(n + j, 4)];
      if (u < 0.7) { const v = 640 + (y - 640) * (1 - (1 - u / 0.7) ** 2); g.strokeStyle = `rgba(255,236,190,${0.75 * k})`; g.lineWidth = 2; line(g, x, v, x + Math.sin(u * 20) * 1.5, v + 24); continue; }
      const a = (u - 0.7) / (P - 0.7), R = (82 + loop(n * 31 + j * 17, 56)) * (1 - (1 - a) ** 3), al = (1 - a) ** 1.3 * k;
      if (a < 0.16) glow(g, x, y, 150, c, 0.6 * (1 - a / 0.16) * k);
      for (let i = 0; i < 44; i++) { const h = (i / 44) * TAU, r = R * (i % 2 ? 1 : 0.64), px = x + Math.cos(h) * r, py = y + Math.sin(h) * r + a * a * 46; g.strokeStyle = `rgba(${i % 2 ? c : "255,250,230"},${al})`; g.lineWidth = 3.4 * (1 - a * 0.6); line(g, px, py, px - Math.cos(h) * 17 * (1 - a), py - Math.sin(h) * 17 * (1 - a)); }
    }
  },
};
export const AIRS = Object.keys(DRAW);
// k = 濃さ（0〜1）、front = 人物より手前の分だけを描く
export function air(g, kind, t, k, front = false) {
  if (!DRAW[kind] || k <= 0.02) return;
  g.save();
  if (!front) {
    const [a, b] = WASH[kind], q = g.createLinearGradient(0, 0, 0, 820);
    q.addColorStop(0, `rgba(${a},${0.4 * k})`); q.addColorStop(0.45, `rgba(${b},${0.14 * k})`); q.addColorStop(1, `rgba(${b},${0.4 * k})`);
    g.fillStyle = q; g.fillRect(-20, -20, W + 40, H + 300);
  }
  DRAW[kind](g, t, k, front);
  g.restore();
}
