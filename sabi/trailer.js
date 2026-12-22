// 予告編: 拍（beat）から1コマを描く。同じ拍なら必ず同じ絵になるので、音とずれず、どこからでも描ける
import { SONGS } from "../rpg/songs.js";
export const SONG = SONGS.yoakeFull, END = 80, PICS = ["port", "night", "hero_m", "hero_f", "lolo", "mute", "king", "noise", "riku", "ai", "hibiki", "kanade", "noboru", "shihan", "mio2"];
const C = { ink: "#12152b", red: "#c9431f", sun: "#e8542a", gold: "#ffd23a", paper: "#f7e2c3" };
const cl = (x) => Math.max(0, Math.min(1, x)), out = (x) => 1 - (1 - cl(x)) ** 3, inout = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const rnd = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
export async function load(T, base = "/rpg/") {
  const p = {};
  await Promise.all(PICS.map((n) => new Promise((ok, no) => { const i = new Image(); i.onload = ok; i.onerror = no; i.src = base + n + ".webp"; p[n] = i; })));
  await Promise.all(["400 40px 'Dela Gothic One'", "800 20px 'Noto Sans JP Variable'"].map((f) => document.fonts.load(f, JSON.stringify([T.title, T.cut, T.names]) + SONG.lines.join("") + "0123456789").catch(() => {})));
  return p;
}
export function draw(g, W, H, b, pic, T) {
  const tall = H > W, U = Math.min(W, H * 1.2) / 100, font = "'Dela Gothic One', 'Noto Sans JP Variable', sans-serif";
  const cover = (im, z, x, y, a = 1) => { const s = Math.max(W / im.width, H / im.height) * z, w = im.width * s, h = im.height * s; g.globalAlpha = a; g.drawImage(im, (W - w) * x, (H - h) * y, w, h); g.globalAlpha = 1; };
  const who = (n, cx, foot, h, a = 1, rot = 0) => { const im = pic[n], w = (im.width / im.height) * h; g.save(); g.globalAlpha = a; g.translate(cx, foot); g.rotate(rot); g.drawImage(im, -w / 2, -h, w, h); g.restore(); };
  const fill = (c, a = 1) => { g.globalAlpha = a; g.fillStyle = c; g.fillRect(0, 0, W, H); g.globalAlpha = 1; };
  // 行は画面の幅に収まるまで小さくする。t は出はじめからの拍
  function say(lines, x, y, size, t, { color = "#fff", align = "left", gone = 99, slam = false, max = 0.88 } = {}) {
    if (t < 0) return;
    g.save();
    g.textAlign = align; g.textBaseline = "middle"; g.font = `400 100px ${font}`;
    const s = Math.min(size, (W * max * 100) / Math.max(...lines.map((l) => g.measureText(l).width)));
    g.font = `400 ${s}px ${font}`;
    lines.forEach((l, i) => {
      const k = slam ? out((t - i * 0.5) / 0.35) : out((t - i * 0.7) / 0.9);
      g.save();
      g.globalAlpha = k * (1 - cl(t - gone));
      g.translate(x + (slam ? 0 : (1 - k) * -U * 3), y + (i - (lines.length - 1) / 2) * s * 1.28);
      if (slam) g.scale(mix(1.7, 1, k), mix(1.7, 1, k));
      g.lineJoin = "round"; g.lineWidth = s * 0.16; g.strokeStyle = color === "#fff" ? "rgba(14,16,34,.85)" : "#fff"; g.strokeText(l, 0, 0);
      g.fillStyle = color; g.fillText(l, 0, 0);
      g.restore();
    });
    g.restore();
  }
  const rays = (cx, cy, c1, c2, turn) => { fill(c1); g.fillStyle = c2; const R = W + H; for (let i = 0; i < 16; i++) { const a = turn + (i * Math.PI) / 8; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a)); g.lineTo(cx + R * Math.cos(a + Math.PI / 16), cy + R * Math.sin(a + Math.PI / 16)); g.fill(); } };
  const disc = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const rain = (n, a) => { g.strokeStyle = `rgba(190,210,255,${a})`; g.lineWidth = Math.max(1, U * 0.13); g.beginPath(); for (let i = 0; i < n; i++) { const y = ((rnd(i) + b * (0.35 + rnd(i + 9) * 0.25)) % 1.1) * H, x = ((rnd(i + 50) * 1.2 - y / H * 0.12) % 1.2) * W; g.moveTo(x, y); g.lineTo(x - U * 0.6, y + U * 4); } g.stroke(); };
  const shake = (t, p = 1) => (t >= 0 && t < 1 ? g.translate((rnd(Math.floor(b * 12)) - 0.5) * U * 5 * (1 - t) * p, (rnd(Math.floor(b * 12) + 3) - 0.5) * U * 5 * (1 - t) * p) : 0);
  const left = tall ? W / 2 : W * 0.07, al = tall ? "center" : "left", ty = tall ? H * 0.24 : H * 0.5;
  g.save();
  g.clearRect(0, 0, W, H);
  if (b < 4) { // 止まった時計
    fill("#05060d");
    const on = Math.floor(b * 2) % 2 || b > 3.4;
    g.fillStyle = "#e8432a"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `400 ${U * 26}px ${font}`; g.globalAlpha = out(b * 2);
    g.fillText("4", W / 2 - U * 21, H / 2); g.fillText("17", W / 2 + U * 17, H / 2); if (on) { disc(W / 2 - U * 6, H / 2 - U * 5, U * 1.6, "#e8432a"); disc(W / 2 - U * 6, H / 2 + U * 5, U * 1.6, "#e8432a"); }
    g.globalAlpha = 1;
  } else if (b < 12) {
    const t = b - 4; cover(pic.night, 1.12 + t * 0.02, 0.12 + t * 0.02, 0.8); fill("#0b1030", 0.28 + (1 - out(t)) * 0.72); rain(70, 0.35);
    say(T.cut.clock, left, ty, U * 7, t - 0.4, { align: al, gone: 3.4 }); say(T.cut.town, left, ty, U * 9, t - 4.4, { align: al });
  } else if (b < 20) {
    const t = b - 12; cover(pic.night, 1.7 + t * 0.03, 0.75 - t * 0.015, 0.95); fill("#0b1030", 0.5); rain(90, 0.4);
    for (let i = 0; i < 5; i++) { const k = out((t - i * 0.8) / 1.4); who("noise", W * (tall ? [0.2, 0.8, 0.5, 0.12, 0.9][i] : [0.62, 0.86, 0.74, 0.55, 0.96][i]), H * (tall ? [0.72, 0.78, 0.92, 0.98, 1][i] : [0.62, 0.74, 0.96, 0.98, 1.02][i]) + Math.sin(b * 1.6 + i) * U, U * [17, 24, 28, 18, 22][i], k * 0.95, Math.sin(b + i * 2) * 0.06); }
    say(T.cut.noise, left, ty, U * 7.6, t - 0.8, { align: al });
  } else if (b < 28) {
    const t = b - 20; cover(pic.night, 2.1, 0.4, 0.6); fill("#0a0c1c", 0.72);
    disc(W * (tall ? 0.5 : 0.72), H * 0.5, U * mix(20, 34, out(t / 5)), "#8f2a1c"); who("mute", W * (tall ? 0.5 : 0.72) + (1 - out(t / 2)) * W * 0.4, H * (tall ? 1.2 : 1.25), H * (tall ? 0.78 : 1.08) * (1 + t * 0.01)); rain(60, 0.3);
    say(T.cut.thief, left, ty, U * 8, t - 2, { align: al });
    if (t > 6.6) { fill("#000", 1); if (t < 7.6) who("king", W / 2, H * 0.98, Math.min(H * 0.95, W * 1.1), 0.9); }
  } else if (b < 36) {
    const t = b - 28; fill("#2a1c33"); disc(W * (tall ? 0.5 : 0.7), H * (tall ? 0.62 : 0.5), U * 36, "#5d2a30"); who("lolo", W * (tall ? 0.5 : 0.7), H * (tall ? 0.88 : 0.92) + (1 - out(t / 1.5)) * H * 0.5, Math.min(H * 0.72, W * 0.85), 1, Math.sin(b * Math.PI / 2) * 0.05);
    say(T.cut.lolo, left, ty, U * 7.6, t - 1.6, { align: al });
  } else if (b < 40) { // 音の消える4拍
    const t = b - 36; fill("#05060d");
    g.strokeStyle = C.gold; g.lineWidth = U * 0.7; g.lineCap = "round"; g.beginPath(); for (let i = 0; i <= 120; i++) { const x = (i / 120) * W, k = Math.exp(-(((i / 120 - 0.5) * 5) ** 2)); const y = H * 0.62 + Math.sin(i * 0.5 + b * 9) * U * 10 * k * cl((t - 2.2) / 1.6) ** 2; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    say(T.cut.breath, W / 2, H * 0.42, U * 5.4, t - 0.8, { align: "center" });
  } else if (b < 48) {
    const t = b - 40, cx = W * (tall ? 0.5 : 0.7); shake(t); shake(t - 4); rays(cx, H * 0.55, C.red, "#a83216", b * 0.05); disc(cx, H * (tall ? 0.6 : 0.5), U * (30 + 2 * Math.abs(Math.sin(b * Math.PI))), C.gold);
    const sec = t >= 4; who(sec ? "hero_f" : "hero_m", cx, H * mix(1.5, tall ? 1.18 : 1.42, out((t % 4) / 0.8)), H * (tall ? 0.82 : 1.36) * (1 + (t % 4) * 0.015));
    if (!sec) say(T.cut.a, tall ? W / 2 : W * 0.3, tall ? H * 0.2 : H * 0.46, U * 11, t, { align: "center", slam: true, max: tall ? 0.9 : 0.52 }); else say(T.cut.b, tall ? W / 2 : W * 0.3, tall ? H * 0.2 : H * 0.46, U * 12, t - 4, { align: "center", slam: true, max: tall ? 0.9 : 0.52 });
  } else if (b < 56) { // 声が敵に届く
    const t = b - 48, hx = W * (tall ? 0.27 : 0.25), ex = W * (tall ? 0.74 : 0.74), ey = H * (tall ? 0.62 : 0.74), hit = t % 2, n = Math.floor(t / 2);
    shake(hit - 0.7, 0.8); cover(pic.night, 1.2, 0.5, 0.9); fill("#101a4a", 0.35); disc(ex, ey - U * 16, U * 25, C.sun); rain(50, 0.3);
    const dead = t > 6.7 ? cl((t - 6.7) / 1.1) : 0, size = U * 34;
    if (!dead) who("noise", ex + (hit > 0.7 ? Math.sin(b * 40) * U * (1.2 - hit * 0.5) : 0), ey, size);
    else { const im = pic.noise, q = 9; for (let i = 0; i < q * q; i++) { const x = i % q, y = Math.floor(i / q), sw = im.width / q, sh = im.height / q, d = size / q, a = Math.atan2(y - 4, x - 4) + rnd(i) - 0.5; g.globalAlpha = 1 - dead; g.drawImage(im, x * sw, y * sh, sw, sh, ex - size / 2 + x * d + Math.cos(a) * dead * U * 40, ey - size + y * d + Math.sin(a) * dead * U * 40, d * (1 - dead * 0.5), d * (1 - dead * 0.5)); } g.globalAlpha = 1; }
    who("hero_f", hx, H * (tall ? 0.86 : 1.02), H * (tall ? 0.5 : 0.86));
    const sx = hx + U * 7, sy = tall ? H * 0.46 : H * 0.36, tx = ex - U * 8, tyy = ey - U * 17, k = cl(hit / 0.7);
    g.strokeStyle = C.gold; g.lineWidth = U * 1.7; g.lineCap = "round"; g.globalAlpha = hit > 1.1 ? cl(1.5 - hit) : 1; g.beginPath(); for (let i = Math.max(0, Math.floor(k * 40) - 26); i <= k * 40; i++) { const u = i / 40, x = mix(sx, tx, u), y = mix(sy, tyy, u) + Math.sin(u * 13 + b * 8) * U * 3.4 * Math.sin(u * Math.PI); g.lineTo(x, y); } g.stroke(); g.globalAlpha = 1;
    if (hit > 0.7) say([String([128, 146, 173, 264][n])], ex, ey - size * 1.12 - (hit - 0.7) * U * 4, U * (n === 3 ? 15 : 11), hit - 0.7, { align: "center", slam: true, color: C.red, gone: 0.9 });
  } else if (b < 62) { // 仲間
    const i = Math.floor(b - 56), t = b - 56 - i, n = ["riku", "ai", "hibiki", "kanade", "noboru", "shihan"][i], c = ["#d8622c", "#5d9fc4", "#e5ad1c", "#a45ba0", "#6d7440", "#7c2531"][i], side = i % 2 ? 0.3 : 0.7;
    fill(c); g.fillStyle = "rgba(255,255,255,.14)"; g.beginPath(); g.moveTo(W * (side - 0.28), H); g.lineTo(W * (side - 0.12), 0); g.lineTo(W * (side + 0.34), 0); g.lineTo(W * (side + 0.18), H); g.fill();
    who(n, W * (tall ? 0.5 : side) + (1 - out(t * 3)) * W * 0.2 * (i % 2 ? -1 : 1), H * (tall ? 1.45 : 2.0), H * (tall ? 1.3 : 1.9)); say([T.names[n]], W * (tall ? 0.5 : 1 - side), H * (tall ? 0.74 : 0.5), U * 17, t + 0.2, { align: "center", slam: true, max: 0.44 });
  } else if (b < 72) { // 朝
    const t = b - 62; cover(pic.port, 1.25 - t * 0.012, 0.2, 1); fill("#ff9a4a", 0.18 * (1 - out(t / 8))); const sx = W * (tall ? 0.5 : 0.66); g.globalAlpha = 0.9; disc(sx, H * mix(0.75, 0.42, inout(t / 8)), U * 16, "#fff0b8"); g.globalAlpha = 1;
    who("hero_m", sx - U * 13, H * 1.08, H * (tall ? 0.52 : 0.78), out(t)); who("hero_f", sx + U * 11, H * 1.1, H * (tall ? 0.5 : 0.76), out(t - 0.5)); who("lolo", sx + U * 32 * (tall ? 0.75 : 1), H * (tall ? 0.72 : 0.6) + Math.sin(b * 1.5) * U, U * 15, out(t - 1), 0.1);
    fill("#fff", t < 0.6 ? 1 - t / 0.6 : 0);
  } else { // 題
    const t = b - 72; shake(t, 0.7); rays(W / 2, H * 0.5, C.paper, "#f3d3a4", b * 0.02); disc(W / 2, H * (tall ? 0.42 : 0.44), U * 33, C.sun);
    for (const [n, x, h, d] of [["mute", tall ? 0.8 : 0.72, 0.62, 0.2], ["shihan", tall ? 0.2 : 0.29, 0.6, 0.4], ["hero_m", tall ? 0.36 : 0.43, 0.7, 0], ["hero_f", tall ? 0.63 : 0.57, 0.68, 0.1]]) who(n, W * x, H * (tall ? 0.84 : 1.02) + (1 - out((t - d) / 0.7)) * H * 0.4, H * h * (tall ? 0.72 : 1.05));
    say([T.title], W / 2, H * (tall ? 0.66 : 0.68), U * 15, t - 0.6, { align: "center", slam: true, color: C.red, max: 0.92 });
  }
  g.restore();
  // サビの歌詞: 歌われている字まで金色になる
  if (b >= 40 && b < 72) {
    const ns = SONG.notes, now = ns.filter((n) => n.t <= b).at(-1), line = ns.filter((n) => n.i === (now?.part === "chorus" ? now.i : ns.find((n) => n.part === "chorus").i)), s = Math.min(U * 5.4, (W * 0.88) / line.length / 1.05);
    g.font = `400 ${s}px ${font}`; g.textAlign = "left"; g.textBaseline = "middle"; g.lineJoin = "round"; g.lineWidth = s * 0.24; g.strokeStyle = "rgba(14,16,34,.9)";
    const w = line.map((n) => g.measureText(n.x).width + s * 0.05); let x = (W - w.reduce((a, c) => a + c, 0)) / 2; const y = H * (tall ? 0.9 : 0.915);
    line.forEach((n, i) => { g.strokeText(n.x, x, y); g.fillStyle = "#fff"; g.fillText(n.x, x, y); const k = cl((b - n.t) / n.len); if (k > 0) { g.save(); g.beginPath(); g.rect(x, y - s, w[i] * k, s * 2); g.clip(); g.fillStyle = C.gold; g.fillText(n.x, x, y); g.restore(); } x += w[i]; });
  }
}
