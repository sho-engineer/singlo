// 動く物の絵。針・画面・リール・札は小さな canvas に描き、背景と同じ座標の板として World に渡す。雨とテープだけは一番手前に描く
import { T, LANG, fill } from "./content.js";
export const canvas = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
const TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), FACES = { ja: ["Shippori Zero", "Yuji Zero"], zh: ["Song Zero", "Mashan Zero"] }, face = (i) => `"${(FACES[LANG] || ["Shippori Latin", "Shippori Latin"])[i]}","${FACES.ja[i]}",serif`, MIN = () => face(0), YUJI = () => face(1);

// 文字盤の針。角度は12時から時計回り。4時17分 = 短針128.5度・長針102度
export function hands(c, { hour, minute, second }) {
  const g = c.getContext("2d"), R = c.width / 2; g.clearRect(0, 0, c.width, c.height); g.save(); g.translate(R, R);
  const arm = (deg, pts, col) => { g.save(); g.rotate(deg * Math.PI / 180); g.shadowColor = "rgba(30,14,8,.55)"; g.shadowBlur = R * .025; g.shadowOffsetX = R * .014; g.shadowOffsetY = R * .02; g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => g[i ? "lineTo" : "moveTo"](x * R, -y * R)); g.closePath(); g.fill(); g.restore(); };
  arm(hour, [[-.026, -.1], [.026, -.1], [.03, .33], [.058, .36], [0, .52], [-.058, .36], [-.03, .33]], "#1d1210");
  arm(minute, [[-.018, -.13], [.018, -.13], [.021, .5], [.008, .79], [-.008, .79], [-.021, .5]], "#1d1210");
  arm(second, [[-.007, -.2], [.007, -.2], [.004, .82], [-.004, .82]], "#8e2a1c");
  const b = g.createRadialGradient(-R * .02, -R * .02, 0, 0, 0, R * .055); b.addColorStop(0, "#e9b066"); b.addColorStop(1, "#4a2a16"); g.fillStyle = b; g.beginPath(); g.arc(0, 0, R * .05, 0, TAU); g.fill(); g.restore();
}
export function reels(c, { tape, turn, slot }) { // slot 0 = 空, 1 = 入っている
  const g = c.getContext("2d"), w = c.width, h = c.height; g.clearRect(0, 0, w, h); if (slot <= .01 || !tape) return; g.save(); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.fillStyle = "#0d0a0b"; g.globalAlpha = Math.min(1, slot * 3); g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.translate(0, (1 - slot) * h * 1.1);
  g.fillStyle = tape[2]; g.beginPath(); g.roundRect(w * .05, h * .06, w * .9, h * .9, h * .07); g.fill(); g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(w * .05, h * .74, w * .9, h * .22);
  g.fillStyle = "#efe6d2"; g.fillRect(w * .12, h * .13, w * .76, h * .2); g.fillStyle = "#33241f"; g.font = `${h * .15}px ${YUJI()}`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(T.tapes[tape[0]][0], w / 2, h * .235, w * .72);
  g.fillStyle = "#171112"; g.beginPath(); g.roundRect(w * .2, h * .4, w * .6, h * .32, h * .16); g.fill();
  for (const [x, r] of [[.33, .19], [.67, .13]]) { g.save(); g.translate(w * x, h * .56); g.fillStyle = "#3a211b"; g.beginPath(); g.arc(0, 0, h * r, 0, TAU); g.fill(); g.rotate(turn); g.fillStyle = "#d8cfc0"; g.beginPath(); g.arc(0, 0, h * .095, 0, TAU); g.fill(); g.fillStyle = "#171112"; for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.fillRect(-h * .012, h * .04, h * .024, h * .05); } g.beginPath(); g.arc(0, 0, h * .035, 0, TAU); g.fill(); g.restore(); }
  g.restore(); g.fillStyle = "rgba(255,244,220,.07)"; g.beginPath(); g.moveTo(w * .1, 0); g.lineTo(w * .34, 0); g.lineTo(w * .16, h); g.lineTo(-w * .08, h); g.fill();
}
export function tag(c, flip) { // flip 0 = 表, 1 = 裏
  const g = c.getContext("2d"), w = c.width, h = c.height, k = Math.abs(Math.cos(flip * Math.PI)), back = flip > .5; g.clearRect(0, 0, w, h); g.strokeStyle = "#c9a675"; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2 - w * .3 * k, h * .4); g.lineTo(w / 2, h * .06); g.lineTo(w / 2 + w * .3 * k, h * .4); g.stroke(); g.fillStyle = "#6d4a2c"; g.beginPath(); g.arc(w / 2, h * .06, 9, 0, TAU); g.fill();
  g.save(); g.translate(w / 2, h * .66); g.scale(Math.max(.03, k), 1); g.shadowColor = "rgba(0,0,0,.6)"; g.shadowBlur = 16; g.shadowOffsetY = 8; g.fillStyle = back ? "#5b2422" : "#d8c39a"; g.beginPath(); g.roundRect(-w * .44, -h * .29, w * .88, h * .56, 12); g.fill(); g.shadowColor = "transparent"; g.strokeStyle = back ? "#c99a63" : "#5c3a22"; g.lineWidth = 5; g.strokeRect(-w * .4, -h * .25, w * .8, h * .48);
  g.fillStyle = back ? "#f0dcb4" : "#54231d"; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `${h * (back ? .2 : .25)}px "Yuji Zero"`; g.fillText(back ? "開店準備中" : "営業中", 0, -h * .005); g.restore();
}
const NOTES = [[0, 2], [1.1, 3], [1.8, 5], [2.6, 6], [3.6, 5], [4.2, 3], [5.1, 2], [6.6, 2], [7.7, 3], [8.5, 5], [9.1, 7], [9.8, 6], [10.6, 5]];
export function tv(c, s, t, img, hero = "f") { // s = { on, ch, ep, at }
  const g = c.getContext("2d"), w = c.width, h = c.height, k = t - s.at; g.clearRect(0, 0, w, h); if (!s.on) return;
  g.save(); const o = clamp(k / .12), v = clamp((k - .1) / .28); g.beginPath(); g.roundRect(w / 2 - w / 2 * o, h / 2 - (h / 2 - 2) * v - 2, w * o, (h - 4) * v + 4, 34 * v); g.clip();
  g.fillStyle = "#0b1626"; g.fillRect(0, 0, w, h); const line = (y, x0, x1, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); for (let x = x0; x <= x1; x += 5) g[x === x0 ? "moveTo" : "lineTo"](x, y(x)); g.stroke(); };
  const text = (x, y, str, size, col, f = MIN, al = "center", max = w * .9) => { g.font = `${size}px ${typeof f === "function" ? f() : f}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = "middle"; g.fillText(str, x, y, max); };
  if (s.ep) {
    const e = T.eps[s.ep - 1] || [T.remote.more[2], "07 〜", ""], a = clamp((k - .5) / .5); const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, ["#2a3258", "#40272a", "#173a4d", "#4a3a1c", "#1f3b3a", "#2c1f3c", "#3a2a1a"][s.ep - 1]); r.addColorStop(1, "#0a0d18"); g.fillStyle = r; g.fillRect(0, 0, w, h); g.globalAlpha = a; text(w / 2, h * .2, s.ep > T.eps.length ? "" : fill(T.remote.ep, { n: s.ep }), 34, "#e8c17c"); let z = 72; g.font = `${z}px ${YUJI()}`; z = Math.min(72, 72 * w * .86 / g.measureText(e[0]).width); text(w / 2, h * .47, e[0], z, "#fff4de", YUJI); g.fillStyle = "#e8c17c"; g.fillRect(w / 2 - 60 * a, h * .63, 120 * a, 2); text(w / 2, h * .75, e[1], 30, "#cfd6ea"); g.globalAlpha = 1;
  } else if (s.ch >= 0) {
    const u = k - .4;
    if (s.ch < 2) {
      g.fillStyle = "#13233c"; g.fillRect(0, h * .0, w, h * .62); const n = img("noise"), me = img(hero === "m" ? "hero_m" : "sing_f"), hit = Math.sin(u * 2.2) > .8; if (n) { const hh = h * .5, ww = hh * n.width / n.height; g.save(); g.translate(w * .77 + (hit ? Math.sin(u * 80) * 7 : 0), h * .33); g.globalAlpha = hit ? .7 : 1; g.drawImage(n, -ww / 2, -hh / 2, ww, hh); g.restore(); } if (me) { const hh = h * (hero === "m" ? 1.5 : 1.05); g.drawImage(me, w * (hero === "m" ? -.02 : .02), h * .06, hh * me.width / me.height, hh); }
      line((x) => h * .27 + Math.sin(x * .09 - u * 16) * 13 * Math.sin((x - w * .4) / (w * .26) * Math.PI), w * .4, w * .66, "#8ff0dc", 5); g.fillStyle = "rgba(6,12,24,.93)"; g.fillRect(0, h * .62, w, h * .38);
      if (s.ch === 0) { const X = w * .42; NOTES.forEach(([a, p]) => { const x = X + ((a - (u * 1.6) % 11.5) * 74), done = x < X; for (const xx of [x, x + 11.5 * 74]) { g.fillStyle = xx < X ? "#8ff0dc" : "#6f82b4"; g.beginPath(); g.roundRect(xx, h * .93 - p * 13, 58, 13, 6); g.fill(); } }); g.fillStyle = "#fff"; g.fillRect(X, h * .64, 3, h * .34); if (hit) text(w * .77, h * .12, T.tv.hit, 34, "#fff2c8", YUJI, "center", w * .42); }
      else { line((x) => h * .8 + Math.sin(x * .05 + u * 5) * Math.sin(x * .013 - u) * 34, 14, w - 14, "#8ff0dc", 4); text(w / 2, h * .68, T.tv.free, 26, "#e8c17c"); }
      g.fillStyle = "#2b1520"; g.fillRect(w * .52, 16, w * .44, 12); g.fillStyle = "#d8574a"; g.fillRect(w * .52, 16, w * .44 * (1 - (u * .06) % .8), 12);
    } else if (s.ch === 2) {
      const me = img("hero_" + hero), lv = Math.floor((u % 6) / 2); if (me) { const hh = h * 1.62; g.drawImage(me, w * -.045, h * .08, hh * me.width / me.height, hh); } text(w * .7, h * .17, `Lv.${lv + 1} → Lv.${lv + 2}`, 38, "#fff2c8", MIN); T.tv.stats.forEach((n, i) => { const y = h * (.34 + i * .145); text(w * .44, y, n, 27, "#cfd6ea", MIN, "left", w * .15); g.fillStyle = "#22314f"; g.fillRect(w * .6, y - 7, w * .34, 14); g.fillStyle = "#e8a94f"; g.fillRect(w * .6, y - 7, w * .34 * clamp(.24 + i * .06 + lv * .13 + .13 * clamp((u % 2) * 1.4)), 14); });
    } else {
      text(w / 2, h * .13, T.tv.compare, 32, "#fff2c8", YUJI); const m = clamp(u / 2.6); g.strokeStyle = "#1f2f4d"; g.lineWidth = 1; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(40, h * (.28 + i * .13)); g.lineTo(w - 40, h * (.28 + i * .13)); g.stroke(); } line((x) => h * .62 + Math.sin(x * .021) * 26 + Math.sin(x * .11) * 15, 40, w - 40, "#5f719d", 4); line((x) => h * .55 + Math.sin(x * .021) * 44, 40, 40 + (w - 80) * m, "#8ff0dc", 6); text(w * .24, h * .91, T.tv.then, 24, "#8595bd"); text(w * .5, h * .91, T.tv.now, 24, "#8ff0dc");
    }
  } else { for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(150,176,210,${.05 + .1 * Math.random()})`; g.fillRect(0, Math.random() * h, w, 1 + Math.random() * 5); } text(w / 2, h * .5, "ch --", 44, "#8ff0dc"); }
  if (s.ch >= 0 && !s.ep) { g.fillStyle = "rgba(6,10,20,.72)"; g.fillRect(w - 168, h - 36, 168, 36); text(w - 84, h - 18, T.tv.image, 20, "#dfe4f2", MIN, "center", 156); }
  g.fillStyle = "rgba(4,8,16,.2)"; for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1.4); const y = (t * 90) % (h * 1.6); g.fillStyle = "rgba(180,210,255,.045)"; g.fillRect(0, y - 40, w, 40); if (v < 1) { g.fillStyle = `rgba(235,248,255,${1 - v})`; g.fillRect(0, 0, w, h); } g.restore();
}
const DROPS = Array.from({ length: 150 }, () => [Math.random(), Math.random(), .5 + Math.random() * .9]);
export function rain(g, w, h, t, a) { if (a < .02) return; const n = Math.floor(DROPS.length * Math.min(1, w / 900 + .35)); g.strokeStyle = "#c4d6f4"; g.lineCap = "round"; for (let i = 0; i < n; i++) { const [x, y, s] = DROPS[i], v = (y + t * s * 1.5) % 1.15 - .08, X = ((x + v * -.05 + 1) % 1) * w, L = h * .035 * s; g.globalAlpha = a * .34 * s; g.lineWidth = s * 1.15; g.beginPath(); g.moveTo(X, v * h); g.lineTo(X - L * .07, v * h + L); g.stroke(); } g.globalAlpha = 1; }
export function glass(g, c, r, phase, a) { // 時計のガラスの雨粒。phase が進むと上へのぼる
  if (a < .02) return; g.save(); g.beginPath(); g.arc(c.x, c.y, r, 0, TAU); g.clip(); for (let i = 0; i < 60; i++) { const [x, y, s] = DROPS[i], v = ((y - phase * s) % 1 + 1) % 1, X = c.x + (x * 2 - 1) * r, Y = c.y + (v * 2 - 1) * r, L = r * .2 * s; const l = g.createLinearGradient(0, Y, 0, Y + L); l.addColorStop(0, `rgba(255,240,214,${.26 * a})`); l.addColorStop(1, "rgba(255,240,214,0)"); g.strokeStyle = l; g.lineWidth = r * .004 + .4; g.beginPath(); g.moveTo(X, Y); g.lineTo(X, Y + L); g.stroke(); g.fillStyle = `rgba(255,246,228,${.62 * a})`; g.beginPath(); g.ellipse(X, Y, r * .005 * s + .5, r * .009 * s + .7, 0, 0, TAU); g.fill(); } g.restore();
}
export function wave(g, w, h, y, t, amp, cut, col = "255,232,190") { // cut 0〜1: 右から線になっていく
  g.lineWidth = 2; g.strokeStyle = `rgba(${col},.8)`; g.beginPath(); for (let x = 0; x <= w; x += 4) { const q = x / w, live = q < 1 - cut ? 1 : 0, e = Math.sin(q * Math.PI) ** .6; const v = (Math.sin(x * .055 + t * 6) * .5 + Math.sin(x * .021 - t * 3.4) * .5) * amp * e * live * (.6 + .4 * Math.sin(x * .3 + t * 11)); g[x ? "lineTo" : "moveTo"](x, y + v); } g.stroke();
}
// 磁気テープ: 画面の端から伸び、amount に合わせてそのまま巻き戻る。細く、つやがあり、ゆっくりねじれる
const TAPE = Array.from({ length: 34 }, (_, i) => { const r = (n) => { const v = Math.sin(i * 91.7 + n * 37.3) * 43758.5; return v - Math.floor(v); }; const side = i % 4, a = -.02 + 1.04 * r(1), b = -.02 + 1.04 * r(2), P = [[-.08, a], [1.08, a], [a, -.08], [a, 1.08]][side], Q = [[1.08, b], [-.08, b], [b, 1.08], [b, -.08]][side], m = (v) => .5 + (v - .5) * 1.9; return { P, Q, c1: [m(r(3)), m(r(4))], c2: [m(r(5)), m(r(6))], w: .6 + r(7) * .75, d: r(9) * .5, s: r(10), lap: r(11) * .5 }; });
const OVER = [[-.08, .50, 1.08, .62, .3], [1.08, .40, -.08, .56, .8], [-.08, .66, 1.08, .46, .6]].map(([a, b, c, d, s], i) => ({ P: [a, b], Q: [c, d], c1: [.3, b + .05], c2: [.7, d - .06], w: .8 + i * .12, d: i * .2, s, lap: .12 }));
// ミュート: テープに巻かれて立つ。un 0〜1 で、すそからほどけて、光になってのぼる
export function mute(g, im, w, h, t, a, light, un, calm) {
  if (!im || a < .01 || un >= 1) return; const low = h < 520, H = low ? h * .84 : h * .56, k = H / im.height, W = im.width * k, cx = low ? w * .17 : w * .5, y0 = low ? h * .13 : Math.max(58, h * .1) + (1 - a) * 18, x0 = cx - W / 2, gx = x0 + W * .645, gy = y0 + H * .287;
  g.save(); g.globalCompositeOperation = "lighter"; const R = H * (.62 + light * .5 + un * .7), r = g.createRadialGradient(gx, gy, 0, gx, gy, R), b = a * (.26 + light * .4) * (1 - un * un); r.addColorStop(0, `rgba(255,196,120,${b})`); r.addColorStop(.4, `rgba(214,120,60,${b * .4})`); r.addColorStop(1, "rgba(120,60,40,0)"); g.fillStyle = r; g.fillRect(0, 0, w, h); g.restore();
  if (un < .001 || calm) { g.globalAlpha = a * (1 - un); g.drawImage(im, x0, y0, W, H); g.globalAlpha = 1; return; }
  const N = 75, sh = im.height / N;
  for (let i = 0; i < N; i++) { const v = i / N, l = clamp((un * 1.75 - (1 - v) * .75)), o = l * l; if (l >= 1) continue; g.globalAlpha = a * (1 - o); g.drawImage(im, 0, i * sh, im.width, sh + .6, x0 + Math.sin(i * 1.9 + t * 1.4) * o * W * 1.1 + (i % 2 ? 1 : -1) * o * W * .5, y0 + v * H - o * H * .3, W, H / N + .8); }
  g.globalCompositeOperation = "lighter"; for (let i = 0; i < 46; i++) { const q = (n) => { const v = Math.sin(i * 51.3 + n * 17.7) * 9137.3; return v - Math.floor(v); }, u = clamp(un * 1.7 - q(1) * .7); if (u <= 0 || u >= 1) continue; g.globalAlpha = Math.sin(u * Math.PI) * a; g.fillStyle = q(4) > .5 ? "#ffd9a0" : "#ff9c5a"; g.beginPath(); g.arc(cx + (q(2) - .5) * W * (1 + u * 1.4), y0 + H * (.95 - q(3) * .7) - u * H * .5, 1.2 + q(5) * 2.4, 0, TAU); g.fill(); }
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
}
export function tapes(g, w, h, t, amount, over) { // over: 人の手前にかかる数本だけ
  if (amount < .004) return; const k = Math.max(9, Math.min(w, h) * .034), N = 30; if (!over) { g.fillStyle = `rgba(8,6,14,${.58 * amount})`; g.fillRect(0, 0, w, h); } g.lineCap = "butt"; g.lineJoin = "round";
  for (const p of over ? OVER : TAPE) { const len = clamp((amount - p.d * .6) / (1 - p.d * .6)); if (len <= 0) continue; const pts = [], W = k * p.w;
    for (let i = 0; i <= N; i++) { const u = i / N * len, v = 1 - u, o = Math.sin(u * 9 + p.s * 12) * p.lap * .16, f = (a) => v ** 3 * p.P[a] + 3 * v * v * u * p.c1[a] + 3 * v * u * u * p.c2[a] + u ** 3 * p.Q[a]; pts.push([(f(0) + o) * w + Math.sin(t * .7 + u * 7 + p.s * 9) * k * .3, (f(1) + Math.cos(u * 8 + p.s * 7) * p.lap * .09) * h + Math.cos(t * .6 + u * 6 + p.s * 5) * k * .3]); }
    const path = (off) => { g.beginPath(); for (let i = 0; i <= N; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = pts[i][0] - (b[1] - a[1]) / l * off, y = pts[i][1] + (b[0] - a[0]) / l * off; if (!i) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); };
    g.strokeStyle = "rgba(4,3,8,.55)"; g.lineWidth = W + 7; path(3); g.strokeStyle = "#1a0f10"; g.lineWidth = W + 1.6; path(0); g.strokeStyle = p.s > .5 ? "#2b1815" : "#35201b"; g.lineWidth = W; path(0); g.strokeStyle = "rgba(120,72,54,.55)"; g.lineWidth = 1.2; path(W * .44);
    const [a, b] = [pts[0], pts[N]], l = g.createLinearGradient(a[0], a[1], b[0], b[1]), z = (t * .05 + p.s) % 1; l.addColorStop(0, "rgba(255,196,140,.05)"); l.addColorStop(clamp(z - .12), "rgba(255,196,140,.08)"); l.addColorStop(z, "rgba(255,214,168,.75)"); l.addColorStop(clamp(z + .12), "rgba(255,196,140,.08)"); l.addColorStop(1, "rgba(255,196,140,.05)"); g.strokeStyle = l; g.lineWidth = Math.max(1.4, W * .1); path(-W * .34); }
}
