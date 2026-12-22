// 予告編の映像。t 秒の1コマを描く。書き出しは make.mjs。文字は入れない（字幕はサイト側で重ねる）
export const BEAT = 60 / 132, DROP = 27.6, TITLE = DROP + 32 * BEAT + 0.6, END = 53;
export const PICS = ["port", "night", "hero_m", "hero_f", "lolo", "mio", "mio2", "mute", "king", "noise", "riku", "ai", "hibiki", "kanade", "noboru", "shihan"];
// 顔の中心（絵の幅・高さに対する割合）
const FACE = { hero_m: [0.56, 0.08], hero_f: [0.45, 0.08], mio: [0.43, 0.085], mio2: [0.5, 0.075], mute: [0.63, 0.09], shihan: [0.52, 0.095], riku: [0.56, 0.075], ai: [0.5, 0.1], hibiki: [0.53, 0.075], kanade: [0.47, 0.085], noboru: [0.46, 0.065], lolo: [0.55, 0.36], noise: [0.5, 0.45], king: [0.55, 0.3] };
const cl = (x) => Math.max(0, Math.min(1, x)), ease = (x) => { x = cl(x); return x * x * (3 - 2 * x); }, out = (x) => 1 - (1 - cl(x)) ** 3, mix = (a, b, k) => a + (b - a) * k, seg = (t, a, b) => cl((t - a) / (b - a));
const rnd = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const wob = (t, s) => Math.sin(t * 1.3 + s) * 0.5 + Math.sin(t * 2.9 + s * 2) * 0.3 + Math.sin(t * 0.7 + s * 3) * 0.6;
const pool = {};
const layer = (n, w, h) => { const c = (pool[n] ??= new OffscreenCanvas(w, h)); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext("2d"); g.reset(); return [c, g]; };

export function draw(g, W, H, t, pic) {
  const tall = H > W, U = Math.min(W / 1.5, H) / 100, P = (l, p) => (tall ? p : l);
  const fill = (c, a = 1, op = "source-over") => { g.save(); g.globalCompositeOperation = op; g.globalAlpha = a; g.fillStyle = c; g.fillRect(0, 0, W, H); g.restore(); };
  const back = (n, z, x, y, f = "none", a = 1) => { const im = pic[n], s = Math.max(W / im.width, H / im.height) * z, w = im.width * s, h = im.height * s; g.save(); g.filter = f; g.globalAlpha = a; g.drawImage(im, (W - w) * x, (H - h) * y, w, h); g.restore(); };
  const glow = (x, y, r, c, a = 1, op = "screen") => { const k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, c); k.addColorStop(0.35, c.replace(/[\d.]+\)$/, (v) => parseFloat(v) * 0.35 + ")")); k.addColorStop(1, c.replace(/[\d.]+\)$/, "0)")); g.save(); g.globalCompositeOperation = op; g.globalAlpha = a; g.fillStyle = k; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); };
  // 人物: 顔を (X,Y) に、全身の高さが h（画面の高さ比）になるように置き、場面の光に合わせて陰と縁の光をつける
  function act(n, X, Y, h, { dark = 0.6, sat = 0.8, tint = "20,40,90", ta = 0.35, rim, side = 1, rw = 0.7, blur = 0, a = 1, flip = false, rot = 0, fade = 0 } = {}) {
    const im = pic[n], [fx, fy] = FACE[n], ih = h * H, iw = (im.width / im.height) * ih, x = X * W, y = Y * H, pad = Math.ceil(blur * 3 + U * 3);
    const put = (c) => { c.translate(x, y); c.rotate(rot); c.scale(flip ? -1 : 1, 1); c.drawImage(im, -fx * iw, -fy * ih, iw, ih); };
    const [A, q] = layer("a", W, H); q.imageSmoothingQuality = "high";
    q.save(); q.filter = `brightness(${dark}) saturate(${sat})`; put(q); q.restore();
    q.globalCompositeOperation = "source-atop"; q.fillStyle = `rgba(${tint},${ta})`; q.fillRect(0, 0, W, H);
    if (fade) { const k = q.createLinearGradient(0, H * (1 - fade), 0, H); k.addColorStop(0, "rgba(4,6,16,0)"); k.addColorStop(1, "rgba(4,6,16,.95)"); q.fillStyle = k; q.fillRect(0, 0, W, H); }
    if (rim) {
      const [B, r] = layer("b", W, H);
      put(r); r.setTransform(1, 0, 0, 1, 0, 0); r.globalCompositeOperation = "source-in"; r.fillStyle = `rgb(${rim})`; r.fillRect(0, 0, W, H);
      r.globalCompositeOperation = "destination-out"; r.translate(-side * U * rw, U * rw * 0.55); put(r);
      q.filter = `blur(${U * 0.12}px)`; q.globalCompositeOperation = "source-atop"; q.drawImage(B, 0, 0); q.filter = "none";
    }
    g.save(); g.globalAlpha = a; if (blur) g.filter = `blur(${blur}px)`; g.drawImage(A, 0, 0); g.restore(); void pad;
  }
  const rain = (n, a, len = 1, wind = 0.1, seed = 0) => { g.save(); g.globalCompositeOperation = "screen"; g.lineCap = "round"; for (let i = 0; i < n; i++) { const z = rnd(i + seed), v = 1.1 + z * 1.6, y = ((rnd(i * 3 + seed) + t * v) % 1.2) - 0.1, x = rnd(i * 7 + seed + Math.floor(rnd(i * 3 + seed) + t * v) * 13) * 1.3 - 0.15 - y * wind; g.strokeStyle = `rgba(190,215,255,${a * (0.25 + z * 0.75)})`; g.lineWidth = U * (0.05 + z * z * 0.22); g.beginPath(); g.moveTo(x * W, y * H); g.lineTo((x - wind * 0.07 * len) * W, (y + (0.05 + z * 0.09) * len) * H); g.stroke(); } g.restore(); };
  const bokeh = (n, c, a, seed, y0 = 0.4, y1 = 0.8) => { for (let i = 0; i < n; i++) { const r = U * (2 + rnd(i + seed) * 6), x = rnd(i * 5 + seed) * W * 1.1 - W * 0.05 + wob(t * 0.2, i) * U, y = mix(y0, y1, rnd(i * 9 + seed)) * H; g.save(); g.globalCompositeOperation = "screen"; g.globalAlpha = a * (0.4 + 0.6 * rnd(i * 2 + seed)); g.filter = `blur(${U * 0.5}px)`; g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.restore(); } };
  const dust = (n, c, a, up = 0.02) => { g.save(); g.globalCompositeOperation = "screen"; for (let i = 0; i < n; i++) { const z = rnd(i + 90), x = (rnd(i * 3) + t * (0.01 + z * 0.02)) % 1, y = 1 - ((rnd(i * 7) + t * (up + z * up)) % 1); glow(x * W, y * H, U * (0.5 + z * 1.6), c, a * (0.4 + 0.6 * Math.sin(t * 2 + i) ** 2)); } g.restore(); };
  // 声の波: 金色の光の帯
  const voice = (x0, y0, x1, y1, k, amp, thick = 1) => { g.save(); g.globalCompositeOperation = "screen"; g.lineCap = "round"; for (const [w, a, c] of [[7, 0.12, "255,120,30"], [3, 0.35, "255,170,60"], [1, 1, "255,236,190"]]) for (let s = 0; s < 3; s++) { g.strokeStyle = `rgba(${c},${a * (s ? 0.4 : 1)})`; g.lineWidth = U * w * 0.45 * thick; if (w > 1) g.filter = `blur(${U * w * 0.18}px)`; g.beginPath(); for (let i = 0; i <= 90 * k; i++) { const u = i / 90, e = Math.sin(u * Math.PI) ** 0.6, d = Math.sin(u * 21 - t * 17 + s * 0.7) * Math.sin(u * 7 + t * 5) * amp * U * e * (1 + s * 0.25); g.lineTo(mix(x0, x1, u) * W, mix(y0, y1, u) * H + d); } g.stroke(); g.filter = "none"; } g.restore(); };
  const flare = (x, y, a, c = "255,190,120") => { glow(x, y, U * 60, `rgba(${c},.55)`, a); g.save(); g.globalCompositeOperation = "screen"; g.globalAlpha = a; g.filter = `blur(${U * 0.6}px)`; const k = g.createLinearGradient(0, 0, W, 0), m = cl(x / W); k.addColorStop(0, `rgba(${c},0)`); k.addColorStop(m, `rgba(${c},.8)`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(0, y - U * 0.35, W, U * 0.7); g.restore(); };
  let fade = 0, bloom = 0.4, cold = 0.5, flash = 0, vig = 0.85;
  const jolt = (a) => g.translate((rnd(Math.floor(t * 24)) - 0.5) * U * a, (rnd(Math.floor(t * 24) + 5) - 0.5) * U * a);

  g.reset(); g.imageSmoothingQuality = "high"; g.fillStyle = "#000"; g.fillRect(0, 0, W, H);
  g.save(); g.translate(W / 2 + wob(t, 1) * U * 0.12, H / 2 + wob(t, 5) * U * 0.12); g.scale(1.012, 1.012); g.translate(-W / 2, -H / 2); // わずかな手ぶれ
  const b = (t - DROP) / BEAT;
  const clock = (h, m, s, cx, cy, R) => {
    const [C, q] = layer("c", W, H); q.translate(cx, cy);
    const f = q.createRadialGradient(-R * 0.3, -R * 0.4, 0, 0, 0, R * 1.1); f.addColorStop(0, "#c9b790"); f.addColorStop(0.6, "#6c5f4c"); f.addColorStop(1, "#1a1a22");
    q.fillStyle = "#0a0a0f"; q.beginPath(); q.arc(0, 0, R * 1.1, 0, 7); q.fill(); q.strokeStyle = "#54432c"; q.lineWidth = R * 0.05; q.stroke(); q.fillStyle = f; q.beginPath(); q.arc(0, 0, R, 0, 7); q.fill();
    q.strokeStyle = "#14121a"; q.lineCap = "butt"; for (let i = 0; i < 60; i++) { q.save(); q.rotate((i * Math.PI) / 30); q.lineWidth = R * (i % 5 ? 0.008 : 0.028); q.beginPath(); q.moveTo(0, -R * 0.93); q.lineTo(0, -R * (i % 5 ? 0.88 : 0.79)); q.stroke(); q.restore(); }
    const hand = (a, len, w, c) => { q.save(); q.rotate(a); q.shadowColor = "rgba(0,0,0,.6)"; q.shadowBlur = U * 1.4; q.shadowOffsetX = U * 0.8; q.shadowOffsetY = U; q.fillStyle = c; q.beginPath(); q.moveTo(-w / 2, R * 0.13); q.lineTo(-w / 3, -len); q.lineTo(w / 3, -len); q.lineTo(w / 2, R * 0.13); q.fill(); q.restore(); };
    hand(((h + m / 60) * Math.PI) / 6, R * 0.52, R * 0.075, "#14121a"); hand((m * Math.PI) / 30, R * 0.8, R * 0.05, "#14121a"); hand((s * Math.PI) / 30, R * 0.86, R * 0.014, "#b3341b"); q.fillStyle = "#14121a"; q.beginPath(); q.arc(0, 0, R * 0.05, 0, 7); q.fill();
    // ガラスの映りこみと水滴
    q.globalCompositeOperation = "screen"; q.fillStyle = "rgba(120,160,220,.10)"; q.beginPath(); q.ellipse(-R * 0.35, -R * 0.45, R * 0.5, R * 0.24, -0.7, 0, 7); q.fill();
    g.drawImage(C, 0, 0);
    for (let i = 0; i < 46; i++) { const a = rnd(i) * 7, r = Math.sqrt(rnd(i + 40)) * R, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r + (i % 9 ? 0 : (t * U * 5) % (U * 30)), z = U * (0.3 + rnd(i + 80) * 0.9); g.save(); g.fillStyle = "rgba(10,14,30,.35)"; g.beginPath(); g.arc(x, y, z, 0, 7); g.fill(); g.fillStyle = "rgba(210,230,255,.55)"; g.beginPath(); g.arc(x - z * 0.3, y - z * 0.35, z * 0.3, 0, 7); g.fill(); g.restore(); }
  };
  if (t < 4.5) { // 夜の港
    const k = t / 4.5; back("night", P(1.25, 1.35) + k * 0.1, 0.2 + k * 0.05, 0.92, "brightness(.78) contrast(1.15)");
    bokeh(9, "rgba(255,190,110,.5)", 0.12, 3, 0.62, 0.8); rain(150, 0.4); g.save(); g.filter = `blur(${U * 0.5}px)`; rain(14, 0.5, 2.4, 0.13, 300); g.restore();
    fade = 1 - ease(seg(t, 0.5, 2.4)) + ease(seg(t, 4.1, 4.5));
  } else if (t < 8) { // 止まった時計
    const k = t - 4.5, R = H * P(0.62, 0.3) * (1 + k * 0.03); back("night", 2.4, 0.3, 0.8, `brightness(.4) blur(${U * 3}px)`); bokeh(12, "rgba(255,180,100,.5)", 0.2, 20, 0.2, 0.9);
    clock(4, 17, 41 + (k % 1 < 0.09 ? 0.7 : k % 1 < 0.16 ? 0.25 : 0), W * P(0.64, 0.5), H * P(0.56, 0.46), R);
    const s = g.createLinearGradient(0, 0, W, H); s.addColorStop(0, "rgba(3,5,16,.1)"); s.addColorStop(1, "rgba(3,5,16,.86)"); g.fillStyle = s; g.fillRect(-9, -9, W + 18, H + 18); rain(40, 0.25, 1.6);
    fade = 1 - ease(seg(t, 4.5, 5)) + ease(seg(t, 7.7, 8));
  } else if (t < 12.4) { // 少女と、背後の影。ピントが奥へ移る
    const k = t - 8, f = ease(seg(k, 1.7, 2.9)); back("night", 1.9 + k * 0.02, 0.55, 0.85, `brightness(.55) blur(${U * mix(1.6, 0.5, f)}px)`); bokeh(8, "rgba(255,170,90,.5)", 0.25 * (1 - f * 0.7), 44, 0.45, 0.75);
    for (let i = 0; i < 4; i++) { const r = ease(seg(k, 0.9 + i * 0.35, 2.6 + i * 0.35)); act("noise", P([0.76, 0.93, 0.6, 1.02], [0.8, 0.18, 0.95, 0.5])[i], P([0.55, 0.4, 0.42, 0.75], [0.3, 0.26, 0.42, 0.18])[i] + wob(t, i) * 0.012, [0.62, 0.42, 0.3, 0.5][i] * P(1, 0.42), { dark: 0.55, sat: 0.7, rim: "255,120,60", rw: 0.35, a: r, blur: U * mix(2.2, 0.15, f), rot: wob(t, i * 3) * 0.04 }); }
    act("mio2", P(0.3, 0.42), P(0.42, 0.5) - k * 0.004, P(5.4, 2.7) * (1 + k * 0.012), { dark: 0.62, sat: 0.75, rim: "150,190,255", side: -1, rw: 0.5, blur: U * mix(0, 1.7, f), fade: 0.4 }); rain(80, 0.32);
    fade = 1 - ease(seg(t, 8, 8.5)) + seg(t, 12.25, 12.4);
  } else if (t < 13) fade = 1;
  else if (t < 18) { // 盗んだ人影
    const k = t - 13, p = 0.75 + 0.25 * Math.sin(t * 5) * Math.sin(t * 13); back("night", 2.2, 0.8, 0.7, `brightness(.35) blur(${U * 2}px)`); const x = P(0.5, 0.5), y = P(0.27, 0.27) - k * 0.006, h = P(2.6, 1.3) * (1 + k * 0.022);
    glow(W * x, H * 0.25, U * 80, "rgba(50,80,170,.5)", 0.7); act("mute", x, y, h, { dark: 0.5, sat: 0.7, ta: 0.4, rim: "120,160,255", side: k < 9 ? -1 : 1, rw: 0.55, fade: 0.45 });
    const hy = H * (y + h * 0.185), hx = W * x + H * h * 0.012; glow(hx, hy, U * 42, "rgba(255,150,50,.75)", p * ease(seg(k, 0.6, 2))); flare(hx, hy, 0.35 * p * ease(seg(k, 0.6, 2)), "255,150,70"); dust(26, "rgba(255,170,90,.8)", 0.5); rain(60, 0.22);
    fade = 1 - ease(seg(t, 13, 14.2)) + ease(seg(t, 17.6, 18));
  } else if (t < 22) { // 暗がりで、マイクの目がひらく
    const k = t - 18, x = P(0.62, 0.5), y = P(0.46, 0.42), h = P(1.5, 0.62) * (1 + k * 0.02), on = k < 1 ? 0 : k < 1.12 ? 0.8 : k < 1.24 ? 0.1 : 1, L = ease(seg(k, 1.5, 3.2)); fill("#050409"); glow(W * x, H * y, U * 90, "rgba(150,60,30,.55)", L * 0.8); bokeh(8, "rgba(255,120,60,.4)", 0.25 * L, 70, 0.1, 0.9);
    act("lolo", x, y, h, { dark: mix(0.05, 0.85, L), sat: 0.9, ta: 0.25 * (1 - L) + 0.1, rim: L > 0.02 ? "255,150,80" : "40,50,90", side: -1, rw: 0.35, rot: Math.sin(t * 1.2) * 0.02 });
    if (on) { const [E, q] = layer("e", W, H); const im = pic.lolo, ih = h * H, iw = (im.width / im.height) * ih; q.translate(x * W, y * H); q.rotate(Math.sin(t * 1.2) * 0.02); q.beginPath(); for (const [ex, ey] of [[0.466, 0.342], [0.591, 0.364]]) { q.moveTo((ex - 0.55) * iw, (ey - 0.36) * ih); q.ellipse((ex - 0.55) * iw, (ey - 0.36) * ih, iw * 0.036, ih * 0.05, 0.12, 0, 7); } q.clip(); q.drawImage(im, -0.55 * iw, -0.36 * ih, iw, ih); g.save(); g.globalCompositeOperation = "screen"; g.globalAlpha = on; g.drawImage(E, 0, 0); g.filter = `blur(${U * 2}px)`; g.drawImage(E, 0, 0); g.restore(); }
    fade = 1 - seg(t, 18, 18.4) + ease(seg(t, 21.7, 22)); cold = 0.2;
  } else if (t < 25.4) { // 人前では歌わない人
    const k = t - 22; back("night", 2.8, 0.45, 0.8, `brightness(.5) blur(${U * 2.4}px)`); bokeh(10, "rgba(255,175,95,.55)", 0.3, 9, 0.3, 0.8);
    act("hero_m", P(0.4, 0.5), P(0.5, 0.44), P(6.6, 3.1) * (1 + k * 0.022), { dark: 0.66, sat: 0.75, rim: "255,170,100", rw: 0.5, fade: 0.35 }); rain(70, 0.3);
    fade = 1 - ease(seg(t, 22, 22.4)) + seg(t, 25.3, 25.4);
  } else if (t < DROP) { // 音が消える。息を吸う
    const k = t - 25.4; voice(0.12, 0.5, 0.88, 0.5, ease(seg(k, 0.5, 1.6)), 0.4 + 9 * seg(k, 1.5, 2.2) ** 3, 0.5); bloom = 0.7; cold = 0;
  } else if (b < 32) {
    cold = 0.25; const c = (a) => b - a, dawn = { dark: 0.92, sat: 1, tint: "255,120,40", ta: 0.12, rim: "255,205,130", rw: 0.7 };
    if (b < 2) { const k = c(0); back("port", 2.6, 0.7, 0.55, `brightness(.62) saturate(1.5) blur(${U * 2}px)`); fill("#c23a12", 0.4, "multiply"); flare(W * 0.85, H * 0.3, 1); act("hero_f", P(0.46, 0.5), P(0.52, 0.46), P(6.2, 2.9) * (1.05 - out(k / 2) * 0.05), dawn); voice(P(0.3, 0.2), P(0.62, 0.66), -0.1, P(0.5, 0.6), 1, P(10, 6)); flash = 1 - k * 1.6; dust(30, "rgba(255,200,120,.9)", 0.8, 0.12); }
    else if (b < 4) { const k = c(2); jolt(0.8); back("night", 1.25 + k * 0.03, 0.4, 0.95, "brightness(.85)"); glow(W * P(0.3, 0.4), H * 0.62, U * 80, "rgba(255,130,50,.6)", 0.9); act("hero_f", P(0.25, 0.32), P(0.4, 0.5), P(0.78, 0.4), { ...dawn, dark: 0.75 }); voice(P(0.27, 0.37), P(0.41, 0.505), 1.05, P(0.36, 0.3), out(k / 0.8), 12, 1.2); rain(90, 0.5, 1.4, -0.7); }
    else if (b < 6) { fill("#050409"); glow(W * 0.5, H * 0.5, U * 90, "rgba(150,40,15,.55)", 0.8); dust(26, "rgba(255,150,80,.8)", 0.5, 0.05); }
    else if (b < 11) { const i = Math.floor(b - 6), k = b - 6 - i, n = ["riku", "ai", "hibiki", "noboru", "shihan"][i], col = ["200,70,20", "40,110,190", "220,150,20", "120,140,50", "150,30,40"][i], sd = i % 2 ? -1 : 1; fill("#07060c"); back(i % 2 ? "port" : "night", 2.4, 0.2 + i * 0.15, 0.7, `brightness(.4) blur(${U * 2.6}px)`); glow(W * (0.5 + sd * 0.35), H * 0.35, U * 100, `rgba(${col},.8)`, 1); bokeh(8, `rgba(${col},.6)`, 0.35, i * 31, 0.1, 0.9); const o = { dark: 0.78, sat: 0.95, tint: col, ta: 0.14, rim: "255,220,170", side: sd, rw: 0.6, fade: 0.3 }; if (i === 2) act("kanade", P(0.7, 0.76), P(0.52, 0.47), P(4.2, 2.1), o); act(n, P(0.5, 0.5) + (i === 2 ? P(-0.06, -0.1) : 0) + sd * (0.03 - 0.03 * out(k)), P(0.45, 0.4), P(4.6, 2.3) * (1 + k * 0.03), o); flash = 0.35 - k * 2; }
    else if (b < 13) { const k = c(11); jolt(1.6); back("night", 1.8, 0.6, 0.8, `brightness(.5) blur(${U}px)`); glow(W / 2, H / 2, U * 80, "rgba(190,40,20,.6)", 0.8); const z = 0.35 + (k / 2) ** 3 * 4; act("noise", 0.5, 0.5, z * P(1, 0.6), { dark: 0.7, rim: "255,130,60", rw: 0.4, rot: wob(t * 4, 2) * 0.06, blur: k > 1.7 ? U * 1.5 : 0 }); rain(90, 0.4); fade = seg(b, 12.8, 13); }
    else if (b < 14) { const k = c(13); back("port", 2.8, 0.7, 0.5, `brightness(.5) saturate(1.4) blur(${U * 2}px)`); fill("#b23410", 0.45, "multiply"); act("hero_m", P(0.5, 0.5), P(0.5, 0.45), P(8.2, 3.6) * (1 + k * 0.04), { ...dawn, dark: 0.85 }); flash = 0.4 - k * 2; }
    else if (b < 16) { fill("#050409"); glow(W * 0.5, H * 0.5, U * 90, "rgba(200,80,20,.6)", 0.9); dust(40, "rgba(255,190,110,.9)", 0.7, 0.1); }
    else if (b < 24) { // 町をおおう、忘れられた声
      const k = c(16), hit = seg(b, 20, 21), L = [0.2, 1.7, 2.1].some((q) => k > q && k < q + 0.18) ? 1 : 0; jolt(b > 20 ? 1.2 : 0.3); back("night", 1.3, 0.5, 0.95, `brightness(${0.6 + L * 0.9}) contrast(1.1)`); glow(W * 0.5, H * 0.35, U * 90, "rgba(180,40,20,.6)", 0.6 + L * 0.6);
      act("king", 0.5, P(0.42, 0.42) - out(k / 5) * 0.06, P(1.3, 0.66) * (1 + k * 0.012), { dark: 0.42 + L * 0.5 + hit * 0.35, sat: 0.9, rim: hit ? "255,190,110" : "255,90,50", rw: 0.45, fade: hit ? 0 : 0.3, tint: hit ? "255,130,40" : "20,30,70", ta: 0.25 }); rain(110, 0.4);
      if (hit) { voice(0.5, 1.05, 0.5, P(0.42, 0.4), 1, 3); for (let i = 0; i < 7; i++) voice(rnd(i) < 0.5 ? -0.05 : 1.05, 0.5 + rnd(i + 3) * 0.5, 0.5, P(0.42, 0.4), out(seg(b, 20 + i * 0.12, 21 + i * 0.12)), 5, 0.6); glow(W / 2, H * P(0.42, 0.4), U * mix(20, 120, seg(b, 20.5, 24)), "rgba(255,210,140,.95)", seg(b, 20.5, 23)); }
      for (const [n, x, h] of [["shihan", 0.36, 0.3], ["hero_m", 0.45, 0.31], ["hero_f", 0.55, 0.3], ["ai", 0.64, 0.28]]) act(n, P(x, 0.5 + (x - 0.5) * 2.2), P(0.74, 0.8), P(h * 1.1, h * 0.62), { dark: 0.06, sat: 0, ta: 0, rim: "255,150,80", side: x < 0.5 ? 1 : -1, rw: 0.22 }); flash = seg(b, 23.4, 24);
    } else if (b < 28) { // 同じ場所に重なる、二つの顔
      const i = Math.floor(b * 2 - 48), n = [0, 0, 0, 1, 0, 1, 1, 1][i] ? "mio2" : "mute", k = c(24); back("night", 2.4, 0.6, 0.75, `brightness(.45) blur(${U * 2.4}px)`); bokeh(9, "rgba(255,170,90,.5)", 0.3, 15, 0.2, 0.8);
      act(n, 0.5, P(0.46, 0.43), (n === "mute" ? P(5.6, 2.7) : P(5.6, 2.7)) * (1 + k * 0.012), { dark: 0.72, sat: 0.8, rim: "160,195,255", side: -1, rw: 0.5, fade: 0.35 }); flash = Math.max(0, 0.45 - (b * 2 - 48 - i) * 2.4) + seg(b, 27, 28);
    } else { // 朝
      const k = c(28), S = [W * P(0.6, 0.5), H * mix(0.62, 0.5, ease(k / 4))]; back("port", P(1.25, 1.3) - k * 0.012, 0.35, 0.92, "saturate(1.25)"); fill("#ff8a3c", 0.32, "multiply"); glow(...S, U * 95, "rgba(255,214,140,.95)", 1); glow(...S, U * 14, "rgba(255,250,225,1)", 1); flare(...S, 0.7);
      act("hero_m", P(0.52, 0.36), P(0.5, 0.56), P(0.66, 0.4), { dark: 0.16, sat: 0.5, tint: "60,20,30", ta: 0.4, rim: "255,215,150", side: 1, rw: 0.5 }); act("hero_f", P(0.68, 0.66), P(0.51, 0.565), P(0.64, 0.39), { dark: 0.16, sat: 0.5, tint: "60,20,30", ta: 0.4, rim: "255,215,150", side: -1, rw: 0.5 }); act("lolo", P(0.79, 0.86), P(0.46, 0.5) + Math.sin(t * 2) * 0.01, P(0.15, 0.09), { dark: 0.3, tint: "60,20,30", ta: 0.3, rim: "255,215,150", side: -1, rw: 0.3 }); dust(30, "rgba(255,225,170,.9)", 0.7, 0.05); cold = 0; vig = 0.5; flash = 1 - k * 0.9; fade = seg(b, 31.3, 32);
    }
  } else if (t < TITLE + 5.4) { // 題（文字はサイト側）
    const k = t - TITLE; fill("#040308"); if (k > 0) { const o = out(k / 1.2) * (1 - ease(seg(k, 4.7, 5.4))); glow(W / 2, H * 0.5, U * 110, "rgba(190,55,20,.6)", o * 0.8); flare(W * mix(0.2, 0.8, ease(k / 5)), H * 0.5, o * 0.55, "255,150,80"); dust(44, "rgba(255,170,100,.9)", o * 0.7, 0.04); flash = Math.max(0, 0.8 - k * 3); } bloom = 0.6; cold = 0;
  } else { // 時計が、1分だけ進む
    const k = t - TITLE - 5.4, m = k < 1.1 ? 17 : 17 + out((k - 1.1) / 0.12); fill("#04050c"); bokeh(8, "rgba(255,180,100,.5)", 0.15, 20, 0.2, 0.9); clock(4, m, k < 1.1 ? 59 : 60, W * P(0.5, 0.5), H * P(0.5, 0.46), H * P(0.6, 0.3) * (1 + k * 0.02)); const s = g.createLinearGradient(0, 0, W, H); s.addColorStop(0, `rgba(255,150,70,${0.28 * seg(k, 1.1, 2.4)})`); s.addColorStop(1, "rgba(3,5,16,.8)"); g.fillStyle = s; g.fillRect(-9, -9, W + 18, H + 18); fade = 1 - ease(seg(k, 0, 0.5)) + seg(k, 2.0, 2.35);
  }
  g.restore();
  // 仕上げ: にじむ光、寒色と暖色、周辺の暗さ
  const [S, q] = layer("s", W >> 2, H >> 2); q.filter = `brightness(.85) contrast(1.7) blur(${U * 0.9}px)`; q.drawImage(g.canvas, 0, 0, W >> 2, H >> 2);
  g.save(); g.globalCompositeOperation = "color-dodge"; g.globalAlpha = 1; g.fillStyle = "#1c1c1f"; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "screen"; g.globalAlpha = bloom; g.drawImage(S, 0, 0, W, H); g.restore();
  fill("#0d4a63", 0.32 * cold, "soft-light"); fill("#ff9a52", 0.1, "soft-light");
  const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.hypot(W, H) * 0.56); v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, `rgba(0,0,0,${vig})`); g.fillStyle = v; g.fillRect(0, 0, W, H);
  if (flash > 0) fill("#fff0dc", cl(flash)); if (fade > 0) fill("#000", cl(fade));
}
