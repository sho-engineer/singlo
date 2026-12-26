// 町の景色（絵）を描く。看板・のれん・提灯は、絵の上に重ねる。座標は townmap.js と同じ（高さ1024）
import { sprite, walkerBack } from "./puppet";
// 横丁の絵の、看板の四すみ（左上・右上・右下・左下）と、のれん
const SIGN = [[553, 236], [801, 309], [801, 386], [553, 349]], NOREN = [[686, 408], [747, 412], [747, 474], [686, 474]];
const DRY = { "bg-street": 1, "bg-rain": 1, "bg-cape": 1, "bg-beach": 1, "bg-hill": 1 }; // 雨のあがった絵があるもの
export const picOf = (f, dry) => f.pic + (dry && DRY[f.pic] ? "-dry" : "");
// 看板は1枚の板に描いてから、絵の看板の形に合わせてゆがめる。3倍の大きさで作って縮めるので、ふちも字もなめらか
const boards = new Map(), FONT = '"Yuji First", "Yuji Boku", serif';
function boardOf(text, color, plain) {
  const key = text + color, ready = document.documentElement.dataset.letters === "all" && document.fonts?.check?.('400 40px "Yuji First"', text) !== false, had = boards.get(key);
  if (had && had.ready === ready) return had.c;
  const c = document.createElement("canvas"), w = 520, h = 210, g = c.getContext("2d");
  c.width = w * 1.5; c.height = h * 1.5; g.scale(1.5, 1.5);
  if (!plain) {
    g.fillStyle = "#1c120e"; g.fillRect(0, 0, w, h);
    g.fillStyle = "#7a5836"; g.fillRect(8, 8, w - 16, h - 16);
    g.fillStyle = color; g.fillRect(16, 16, w - 32, h - 32);
    const v = g.createLinearGradient(0, 0, 0, h); v.addColorStop(0, "rgba(255,196,110,.42)"); v.addColorStop(0.5, "rgba(255,170,80,.08)"); v.addColorStop(1, "rgba(8,6,20,.4)"); g.fillStyle = v; g.fillRect(16, 16, w - 32, h - 32);
  }
  g.font = `400 ${Math.min(150, 460 / text.length)}px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = plain ? color : "#ffe7bd";
  g.fillText(text, w / 2, h / 2 + 4);
  boards.set(key, { c, ready });
  return c;
}
const bent = new WeakMap();
function quad(g, img, [a, b, c, d]) {
  const x = a[0], y = Math.min(a[1], b[1]) - 1, w = b[0] - x, h = Math.max(c[1], d[1]) + 1 - y, key = [a, b, c, d].join();
  let had = bent.get(img);
  if (had?.key !== key) {
    const e = document.createElement("canvas"), n = (e.width = Math.round(w * 3)), q = e.getContext("2d"); e.height = Math.ceil(h * 3); q.imageSmoothingQuality = "high";
    for (let i = 0; i < n; i++) { const u = (i + 0.5) / n, top = a[1] + (b[1] - a[1]) * u, low = d[1] + (c[1] - d[1]) * u; q.drawImage(img, (img.width * i) / n, 0, img.width / n, img.height, i, (top - y) * 3, 1, (low - top) * 3); }
    bent.set(img, (had = { key, e }));
  }
  g.imageSmoothingQuality = "high"; g.drawImage(had.e, x, y, w, had.e.height / 3);
}
// 景色ひとつ。lit = 町の明るさ、lamps = 灯っている提灯の数
export function paint(g, f, { dry, lit = 1, lamps = 0, t = 0 }) {
  const img = sprite(picOf(f, dry));
  if (!img.naturalWidth) return;
  const X = (x) => (f.flip ? f.w - x : x);
  g.save();
  if (f.flip) { g.translate(f.w, 0); g.scale(-1, 1); }
  g.drawImage(img, 0, 0, f.w, 1024);
  if (f.sign && f.sign !== "カラオケ夜明け") { const [a, b, , d] = NOREN; g.fillStyle = f.color; for (let k = 0; k < 4; k++) { const w = (b[0] - a[0]) / 4; g.fillRect(a[0] + w * k + 0.8, a[1] + k, w - 1.6, d[1] - a[1] - (k % 2) * 3); } }
  if (f.shut) { const n = g.createLinearGradient(860, 0, 700, 0); n.addColorStop(0, "rgba(9,14,38,0)"); n.addColorStop(1, "rgba(9,14,38,.66)"); g.fillStyle = n; g.fillRect(0, 0, 860, 1024); }
  g.restore();
  if (f.sign && (f.flip || f.sign !== "カラオケ夜明け")) { const [a, b, c, d] = SIGN.map(([x, y]) => [X(x), y]); quad(g, boardOf(f.sign, f.color), f.flip ? [b, a, d, c] : [a, b, c, d]); }
  if (f.pic === "bg-shops") {
    quad(g, boardOf("楽器工房", "#d8e2ff", true), [[987, 487], [1056, 466], [1056, 517], [987, 537]]);
    g.save(); g.fillStyle = "#141d3f"; g.font = `400 58px ${FONT}`; g.textAlign = "center"; g.textBaseline = "middle"; g.translate(1156, 612); g.rotate(-0.24); g.fillText("豆", 0, -42); g.fillText("腐", 0, 28); g.restore();
  }
  if (lit < 0.9 && !f.room) { g.fillStyle = `rgba(8,12,34,${(0.9 - lit) * 0.24})`; g.fillRect(0, 0, f.w, 1024); }
  if (f.lamps) lanterns(g, f.w, lamps, t);
}
// 広場の提灯: ゆるくたるんだ綱に、下がっている
function lanterns(g, W, on, t) {
  const all = [];
  for (const [x0, y0, x1, y1, sag, n] of [[-30, 150, W * 0.5, 236, 92, 6], [W * 0.5, 236, W + 30, 130, 92, 6]]) {
    const at = (u) => [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u + Math.sin(u * Math.PI) * sag];
    g.strokeStyle = "#0b1022"; g.lineWidth = 4; g.beginPath(); g.moveTo(...at(0)); for (let k = 1; k <= 24; k++) g.lineTo(...at(k / 24)); g.stroke();
    for (let k = 0; k < n; k++) all.push(at((k + 0.5) / n));
  }
  // 灯る順番は、まん中から外へ
  const order = all.map((_, i) => i).sort((a, b) => Math.abs(all[a][0] - W / 2) - Math.abs(all[b][0] - W / 2));
  all.forEach(([x, y], i) => {
    const lit = order.indexOf(i) < on, sway = Math.sin(t * 1.1 + i * 1.7) * 0.05;
    g.save(); g.translate(x, y); g.rotate(sway);
    if (lit) { g.globalCompositeOperation = "screen"; const l = g.createRadialGradient(0, 44, 10, 0, 44, 120); for (const [u, o] of [[0, 0.62], [0.25, 0.34], [0.55, 0.11], [1, 0]]) l.addColorStop(u, `rgba(255,128,44,${o})`); g.fillStyle = l; g.fillRect(-120, -76, 240, 240); g.globalCompositeOperation = "source-over"; } // 光は、夜空に足す（重ねて濁らせない）
    const b = g.createLinearGradient(-26, 0, 26, 0);
    for (const [u, c] of lit ? [[0, "#b8401c"], [0.5, "#ffc978"], [1, "#a8361a"]] : [[0, "#1c1f3a"], [0.5, "#3a3550"], [1, "#171a33"]]) b.addColorStop(u, c);
    g.fillStyle = "#0b1022"; g.fillRect(-13, 4, 26, 9); g.fillRect(-13, 76, 26, 8);
    g.fillStyle = b; g.beginPath(); g.ellipse(0, 44, 28, 34, 0, 0, 7); g.fill();
    if (lit) { const m = g.createRadialGradient(0, 52, 2, 0, 48, 30); m.addColorStop(0, "rgba(255,246,205,.95)"); m.addColorStop(0.5, "rgba(255,206,120,.45)"); m.addColorStop(1, "rgba(255,150,60,0)"); g.fillStyle = m; g.fill(); } // 中の灯り
    g.strokeStyle = lit ? "rgba(120,40,16,.5)" : "rgba(8,10,28,.6)"; g.lineWidth = 1.6; for (const h of [-18, -6, 6, 18]) { g.beginPath(); g.ellipse(0, 44 + h, 28 * Math.sqrt(1 - (h / 34) ** 2), 3, 0, 0, 3.14); g.stroke(); }
    g.restore();
  });
}
// 後ろ姿。歩いている間は、コマで描く（コマを読むまでは、立ったまま少しはずむ）
export function back(g, hero, x, feet, h, step, moving) {
  const img = sprite("back_" + hero.slice(-1));
  if (!img.naturalWidth) return;
  const H = img.naturalHeight, k = h / H, w = img.naturalWidth, s = moving ? Math.sin(step) : 0, bob = moving ? 5 + 9 * Math.cos(step * 2 + 0.5) : 0;
  g.save();
  g.translate(x, feet);
  // 地面の照り返し
  g.fillStyle = "rgba(4,8,24,.42)";
  g.beginPath();
  g.ellipse(6 * (h / 465), 2, h * 0.13, h * 0.02, 0, 0, 7);
  g.fill();
  g.scale(k, k);
  g.translate(-w * 0.55, -H);
  // マイクのコード
  g.strokeStyle = "#c4571f";
  g.lineWidth = 9;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(34, H * 0.575 + bob);
  g.bezierCurveTo(70 + s * 8, H * 0.74, 40 - s * 12, H * 0.9, -40, H * 0.98);
  g.quadraticCurveTo(-130, H * 1.03, -260 + s * 10, H * 1.06);
  g.stroke();
  if (!moving || !walkerBack(g, hero, step)) g.drawImage(img, 0, -Math.abs(s) * 14, w, H);
  g.restore();
}
