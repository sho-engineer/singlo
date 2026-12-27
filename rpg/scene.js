// 戦闘の舞台（canvas）: 絵の背景に、主人公・ロロ・ノイズを別々に重ねて動かす。
// 座標は元の絵（横528）を基準にした長さで書き、画面に合わせて拡大する
import { puppet, sprite, BODY } from "./puppet";
import { SOFT } from "./things";
import { air } from "./air";
import { ray } from "./shop";
import { BURST, POSES, SPOT, poseOf } from "./poses";
const PAINT = 528, SLICES = 46, EYE = [408, 262], MIC = [206, 268]; // EYE = 敵の中心、MIC = 声の出どころ
const INDOOR = ["under", "deep"]; // 雨の当たらない舞台
const SEAT = [[436, 0, 262], [486, -74, 262], [350, -10, 250], [398, -70, 254], [508, -4, 246], [330, -78, 246]]; // アンコールを聴く人の [横, 足もと（画面の下を0とする）, 背の高さ]
const TALL = { shihan: 1.06, mother: 0.94, ai: 0.92, old: 0.95 };
export const clear = (stage) => (["rain", "shop"].includes(stage) ? stage + "-dry" : stage); // 雨があがった舞台
export const lit = (stage) => (INDOOR.includes(stage) ? stage : "dawn"); // 勝ったあとの舞台
export class Scene {
  constructor(canvas, names = []) {
    this.c = canvas;
    this.hitAt = -9;
    this.gone = 0; this.ray = ray();
    this.act = ["idle", 0];
    this.move = ["idle", -9]; // 敵の動き
    this.quake = [0, -9]; // 主人公が受けたときの、画面のゆれ
    this.fire = [null, -9]; // 必殺技の光
    this.stage = null;
    this.eye = EYE;
    this.eat = this.warm = 0;
    this.pale = null;
    this.bloom = this.lent = -9;
    ["spark", "lolo", "lolo_hit", "lolo_joy", "lolo_lend", ...names, ...POSES.filter((p) => names.includes("sing_" + p.slice(-1)))].forEach((n) => sprite(n));
  }
  size() {
    const c = this.c, s = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * s), h = Math.round(c.clientHeight * s);
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    return { s, w: c.clientWidth, h: c.clientHeight };
  }
  // 絵の拡大率と、上からどこを見せるか（低い画面では、顔とノイズのある高さを見せる）
  view(w, h) {
    const k = Math.max(w / PAINT, h / 1000);
    return { k, top: Math.max(0, Math.min(this.low || 110, 540 - h / k)) }; // low = いちばん下げてよい所
  }
  at([x, y], rel) {
    const a = this.c.getBoundingClientRect(), b = rel.getBoundingClientRect(), { k, top } = this.view(a.width, a.height);
    return { x: a.left - b.left + x * k, y: a.top - b.top + (y - top) * k };
  }
  heart(rel) { return this.at(this.eye, rel); } // 攻撃の光が飛ぶ先
  mic(rel) { return this.at(MIC, rel); }
  // 味方の動き: attack / magic / guard / hit / evade / joy
  play(name) { this.act = [name, performance.now() / 1000]; }
  // 敵の動き: strike（攻撃）/ counter（切り返し）/ dodge（よける）/ stagger（ひるむ）/ rage（怒る）
  foe(name) { this.move = [name, performance.now() / 1000]; }
  // 主人公が受けた。power = 0〜1
  hurt(power) { const t = performance.now() / 1000; this.act = ["hit", t]; this.quake = [Math.max(0.25, Math.min(1, power)), t]; }
  // ロロが、力を貸す
  lend() { this.lent = performance.now() / 1000; }
  // 必殺技。色の光が、マイクから敵へまっすぐ飛ぶ
  finish(color, wait = 0) { const t = performance.now() / 1000 + wait; this.fire = [color, t]; this.act = ["finish", t]; }
  // 敵の体の、ふだんの場所からのずれ [横, 縦, 大きさ, 残像]
  drift(t, menace, still) {
    const [name, from] = this.move, a = Math.max(0, t - from), pull = still ? 0 : menace; // 予告の間は、うしろへ引いて、力をためる
    let dx = pull * 20, dy = -pull * 6, z = 1 + pull * 0.07, ghost = 0;
    if (still) return [0, 0, 1, 0];
    const leap = (sec, far) => { if (a < 0 || a > sec) return; const u = a / sec, k = u < 0.3 ? (u / 0.3) ** 2 : 1 - ((u - 0.3) / 0.7) ** 1.6; dx = 20 * Math.max(0, 1 - u * 6) - far * k; dy = 26 * k; z = 1 + 0.16 * k; };
    if (name === "strike") leap(0.52, 112);
    if (name === "counter") leap(0.4, 78);
    if (name === "dodge" && a < 0.62) { const k = Math.sin(Math.PI * Math.min(1, a / 0.62) ** 0.7); dx = 34 * k; dy = -66 * k; z = 1 - 0.06 * k; ghost = 1 - a / 0.62; }
    if (name === "stagger" && a < 0.6) { const k = 1 - a / 0.6; dx = 22 * k + Math.sin(a * 70) * 9 * k; dy = 8 * k; z = 1 - 0.05 * k; }
    if (name === "rage" && a < 1.1) { const k = Math.sin((Math.PI * a) / 1.1); dx = Math.sin(a * 80) * 6 * k; z = 1 + 0.17 * k; }
    return [dx, dy, z, ghost];
  }
  hit(damage) {
    this.hitAt = performance.now() / 1000;
    this.power = Math.min(1, damage / 140);
  }
  // 敵の絵の大きさ。縦長でも横長でも同じくらいの広さにし、はみ出す分は内側へ寄せる
  box(name, boss) {
    const i = sprite(name), a = i.naturalWidth ? i.naturalWidth / i.naturalHeight : 0.92, H = (boss ? 312 : 262) * Math.sqrt(0.92 / a) * (name === "noise" ? 1 : boss ? 1.06 : 1.1), W = H * a;
    return { H, W, x: Math.min(EYE[0], PAINT + 5 - W / 2) };
  }
  // 敵: 横の帯に切って描く。ふだんは、やわらかいもの（SOFT）だけが波うち、かたいものは、ゆっくり体をゆする。ほどけると帯がばらばらになって消える
  body(g, name, cx, cy, H, t, hurt, quiet) {
    const img = sprite(name);
    if (!img.naturalWidth) return;
    const W = (H * img.naturalWidth) / img.naturalHeight, sh = img.naturalHeight / SLICES, dh = H / SLICES;
    for (let k = 0; k < SLICES; k++) {
      const u = k / SLICES, sway = quiet ? 0 : (SOFT.includes(name) ? Math.sin(t * 2.1 + u * 5) * 0.014 : Math.sin(t * 1.5) * (0.5 - u) * 0.035) * H + Math.sin(t * 23 + k * 2.4) * hurt * H * 0.05;
      g.globalAlpha = Math.max(0, 1 - this.gone * (1 + (k % 4) * 0.3));
      g.drawImage(img, 0, k * sh, img.naturalWidth, sh, cx - W / 2 + sway + this.gone * Math.sin(k * 7.7) * W * 0.9, cy - H / 2 + k * dh - this.gone * (0.2 + (k % 6) * 0.1) * H, W, dh + 0.7);
    }
    g.globalAlpha = 1;
  }
  spark(g, cx, cy, size, turn, alpha) {
    const img = sprite("spark");
    if (!img.naturalWidth || alpha <= 0) return;
    g.save();
    g.translate(cx, cy);
    g.rotate(turn);
    g.globalAlpha = Math.min(1, alpha);
    g.drawImage(img, -size * 0.65, -size * 0.55, size, (size * img.naturalHeight) / img.naturalWidth);
    g.restore();
  }
  hero(g, name, t, age, action, { down, still, joy }) {
    const pose = poseOf(name, { action, age, down, joy }), own = pose.startsWith("kneel") && !!sprite(pose).naturalWidth, img = sprite(own || sprite(pose).naturalWidth ? pose : "sing_" + name.slice(-1)), p = still || age < 0 ? 0 : age < 0.45 ? Math.sin((age / 0.45) * Math.PI) : 0, breath = still ? 0 : Math.sin(t * 2) * 0.004;
    if (!img.naturalWidth) return;
    // 絵の左端で切れているので、左下を留めたまま伸び縮みさせる
    const at = img === sprite(pose) && SPOT[pose], W = at ? at[2] : joy ? 464 : 320, H = (W * img.naturalHeight) / img.naturalWidth, y = at ? at[1] - H : joy ? 118 : 158, push = ["attack", "magic", "finish"].includes(action) ? 0.05 * p : 0, dash = pose.startsWith("power") && !still ? Math.max(0, 1 - (age - (action === "finish" ? BURST[0] : 0)) / 0.14) : 0, back = action === "hit" ? 0.09 * p : action === "evade" ? 0.07 * p : 0;
    g.save();
    if (down === 2 && !own) g.filter = "brightness(.62) saturate(.7)"; // ひざをついている
    g.translate((at ? at[0] : 0) + (action === "evade" ? -26 * p : action === "hit" ? -10 * p : at ? -70 * dash * dash : 0), y + H + (down === 2 && !own ? 64 : 0));
    g.transform(1 + push, 0, -0.05 * (push - back) * 6, 1 + push * 0.5 + breath - (down && !own ? 0.035 : 0), 0, 0);
    g.drawImage(img, 0, -H, W, H);
    g.restore();
    return at ? at[3] : MIC;
  }
  // 伴奏が消える時間: まわりの音が、敵の口へ吸いこまれていく
  swallow(g, x, y, t, k, quiet) {
    g.fillStyle = `rgba(3,6,22,${0.6 * k})`;
    g.fillRect(-20, -20, PAINT + 40, 2400);
    g.save();
    g.strokeStyle = `rgba(190,208,255,${0.5 * k})`;
    g.lineCap = "round";
    for (let i = 0; i < 26; i++) {
      const a = i * 2.399, u = quiet ? 0.5 : 1 - ((t * 0.55 + i * 0.137) % 1), r = 70 + u * u * 560, l = 14 + u * 46;
      g.lineWidth = 1 + u * 2.2;
      g.globalAlpha = Math.min(1, (1 - u) * 3) * Math.min(1, u * 2.4);
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      g.lineTo(x + Math.cos(a) * (r + l), y + Math.sin(a) * (r + l));
      g.stroke();
    }
    g.restore();
  }
  // サビ: 町の灯りが、ひとつずつ舞いあがる
  lights(g, t, k, quiet) {
    const w = g.createLinearGradient(0, 1000, 0, 260);
    w.addColorStop(0, `rgba(255,186,96,${0.34 * k})`); w.addColorStop(1, "rgba(255,170,90,0)");
    g.fillStyle = w; g.fillRect(-20, 200, PAINT + 40, 900);
    for (let i = 0; i < 22; i++) {
      const u = quiet ? (i * 0.618) % 1 : (t * (0.05 + (i % 5) * 0.012) + i * 0.618) % 1, x = ((i * 137.5) % PAINT) + (quiet ? 0 : Math.sin(t * 0.8 + i) * 9), y = 860 - u * 640, r = 9 + (i % 4) * 5, a = Math.sin(Math.PI * u) * k * 0.85, q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, `rgba(255,238,190,${a})`); q.addColorStop(0.3, `rgba(255,196,104,${a * 0.55})`); q.addColorStop(1, "rgba(255,170,70,0)");
      g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  // サビの前は、町の色がうすい。サビの最初の一声で、マイクから色が広がる
  color(g, t, quiet) {
    const u = quiet ? 1 : Math.min(1, (t - this.bloom) / 1.5), r = 30 + (1 - (1 - u) ** 3) * 1150, [x, y] = MIC;
    const gray = (a) => { g.save(); g.globalCompositeOperation = "saturation"; g.fillStyle = `rgba(128,128,128,${0.86 * a})`; g.fill("evenodd"); g.restore(); g.fillStyle = `rgba(10,16,46,${0.34 * a})`; g.fill("evenodd"); };
    g.beginPath(); g.rect(-20, -20, PAINT + 40, 2400);
    if (this.pale > 0.02) return gray(this.pale);
    if (u >= 1) return;
    g.moveTo(x + r, y); g.arc(x, y, r, 0, 7); g.closePath(); gray(1);
    // 広がっていく光のふち
    g.save(); g.globalCompositeOperation = "lighter";
    for (const [w, a] of [[46, 0.16], [16, 0.35], [4, 0.9]]) { g.strokeStyle = `rgba(255,226,150,${a * (1 - u)})`; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
    g.restore();
  }
  // アンコールを聴きに来る人。come = 何人目まで着いたか（小数は、歩いてくる途中）
  crowd(g, names, come, t, still, foot, z) {
    names.slice(0, SEAT.length).map((n, i) => ({ n, i, u: Math.max(0, Math.min(1, come - i)) })).filter((p) => p.u > 0 && BODY[p.n]).sort((a, b) => SEAT[a.i][1] - SEAT[b.i][1]).forEach(({ n, i, u }) => {
      const [x, d, h] = SEAT[i], y = foot + d * z, H = h * z * (TALL[n] || 1), at = x + (still ? 0 : (1 - u) * 260), sway = still ? 0 : Math.sin(t * 2.5 + i * 0.4) * 0.035;
      puppet(g, n, at, y, H, { t: t + i * 1.7, dir: -1, action: u < 1 && !still ? "walk" : "idle", still, sway });
      if (u < 1) return;
      const lx = at - 30 + (still ? 0 : Math.sin(t * 2.5 + i * 0.4) * 12), ly = y - H - 14, q = g.createRadialGradient(lx, ly, 0, lx, ly, 26);
      q.addColorStop(0, "rgba(255,244,206,.95)"); q.addColorStop(0.3, "rgba(255,206,110,.5)"); q.addColorStop(1, "rgba(255,180,80,0)"); g.fillStyle = q; g.fillRect(lx - 26, ly - 26, 52, 52);
    });
  }
  // 敵の攻撃: 黒と赤のとがった波が、主人公へ走る
  dark(g, a, b, t, u, still) {
    const n = 26, dx = b[0] - a[0], dy = b[1] - a[1], head = Math.min(1, u * 2.4), tail = Math.max(0, (u - 0.34) * 1.7);
    if (tail >= 1) return;
    g.save(); g.lineJoin = "miter"; g.lineCap = "round";
    for (const [w, c, z] of [[30, "rgba(30,2,12,.72)", 1], [13, "rgba(214,26,44,.85)", 1], [4, "rgba(255,214,190,.95)", 0.8]]) {
      g.strokeStyle = c; g.lineWidth = w * (1 - tail * 0.6); g.beginPath();
      for (let i = 0; i <= n; i++) { const v = tail + (head - tail) * (i / n), e = Math.sin(Math.PI * v); g[i ? "lineTo" : "moveTo"](a[0] + dx * v, a[1] + dy * v + (i % 2 ? 1 : -1) * (13 + 15 * Math.sin(i * 2.3 + (still ? 0 : t * 30))) * e * z); }
      g.stroke();
    }
    g.restore();
  }
  // 声の盾
  shield(g, age) {
    const u = age / 0.75; if (u >= 1) return;
    const [x, y] = [MIC[0] + 44, MIC[1] + 26], k = (1 - u) ** 0.7;
    g.save(); g.globalCompositeOperation = "lighter";
    for (const [r, w, a] of [[88, 16, 0.22], [88, 4, 0.95], [116, 2.4, 0.6], [146, 1.6, 0.36]]) { g.strokeStyle = `rgba(140,255,226,${a * k})`; g.lineWidth = w; g.beginPath(); g.arc(x - 60, y, r + u * 26, -0.95, 0.95); g.stroke(); }
    g.restore();
  }
  // 必殺技の光（0〜0.7秒 = 声が集まる、そのあと敵へ飛ぶ）
  beam(g, a, b, t, still) {
    const [color, from] = this.fire, age = t - from; if (!color || age < 0 || age > 1.75) return;
    const [x, y] = a, dx = b[0] - x, dy = b[1] - y, L = Math.hypot(dx, dy);
    g.save(); g.globalCompositeOperation = "lighter";
    if (age < 0.74) { // 集まる光
      const u = age / 0.74;
      for (let i = 0; i < 22; i++) { const q = i * 2.399, r = (1 - ((u * 1.7 + i * 0.31) % 1)) * 190 * (still ? 0.6 : 1); g.fillStyle = color; g.globalAlpha = 0.75 * u; g.beginPath(); g.arc(x + Math.cos(q) * r, y + Math.sin(q) * r, 2.4 + (i % 3), 0, 7); g.fill(); }
      const q = g.createRadialGradient(x, y, 0, x, y, 26 + 70 * u); q.addColorStop(0, "#fff"); q.addColorStop(0.35, color); q.addColorStop(1, "transparent"); g.globalAlpha = u; g.fillStyle = q; g.fillRect(x - 110, y - 110, 220, 220);
    } else {
      const u = (age - 0.74) / 1.01, k = u < 0.12 ? u / 0.12 : (1 - (u - 0.12) / 0.88) ** 1.3;
      g.translate(x, y); g.rotate(Math.atan2(dy, dx));
      for (const [w, c, al] of [[150, color, 0.22], [92, color, 0.55], [40, "#fff", 0.95]]) { const h = w * k * (still ? 1 : 1 + Math.sin(t * 60 + w) * 0.07), q = g.createLinearGradient(0, -h / 2, 0, h / 2); q.addColorStop(0, "transparent"); q.addColorStop(0.5, c); q.addColorStop(1, "transparent"); g.globalAlpha = al * Math.min(1, k * 1.6); g.fillStyle = q; g.fillRect(-6, -h / 2, L * Math.min(1, u * 9 + 0.2) + 60, h); }
      for (const d of [0, 0.16, 0.34]) { const v = u - d; if (v <= 0) continue; g.globalAlpha = Math.max(0, 1 - v * 1.7); g.strokeStyle = d ? color : "#fff"; g.lineWidth = 12 * (1 - v) + 1; g.beginPath(); g.arc(L, 0, 30 + v * 330, 0, 7); g.stroke(); }
    }
    g.restore();
  }
  // 声: マイクから敵へまっすぐ届く、光の帯・声の輪・光の粒。大きさは実際の声の大きさ
  wave(g, a, b, t, loud, pop) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) * 1.06, on = Math.min(1, loud * 1.5), end = 20 + loud * 22 + pop * 26;
    g.save();
    g.translate(a[0], a[1]); g.rotate(Math.atan2(dy, dx));
    g.globalCompositeOperation = "lighter"; g.lineCap = "round";
    for (const [w, c, al] of [[1, this.ray[2][0], 0.2], [0.56, this.ray[2][1], 0.34], [0.2, this.ray[2][2], 0.8]]) {
      const q = g.createLinearGradient(0, 0, L, 0); q.addColorStop(0, `rgba(${c},${al * on})`); q.addColorStop(0.7, `rgba(${c},${al * 0.62 * on})`); q.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = q; g.beginPath(); g.moveTo(0, -3 * w); g.quadraticCurveTo(L * 0.5, -end * 0.5 * w, L, -end * w); g.quadraticCurveTo(L * 1.05, 0, L, end * w); g.quadraticCurveTo(L * 0.5, end * 0.5 * w, 0, 3 * w); g.fill();
    }
    for (let i = 0; i < 3; i++) {
      const u = (t * 1.5 + i / 3) % 1, r = 7 + u * end * 1.25;
      g.strokeStyle = `rgba(${this.ray[3]},${0.85 * on * Math.sin(Math.PI * u) ** 0.8})`; g.lineWidth = 3.6 - u * 1.8 + pop * 1.4;
      g.beginPath(); g.ellipse(u * L, 0, r * 0.36, r, 0, -1.25, 1.25); g.stroke();
    }
    g.strokeStyle = `rgba(255,250,214,${0.75 * on})`; g.lineWidth = 1.6; g.beginPath();
    for (let i = 0; i < 16; i++) { const v = (i * 0.618) % 1, u = (t * (1.1 + v) + i * 0.37) % 1, y = Math.sin(i * 2.4) * (3 + u * end * 0.9), l = 5 + 13 * loud * u; g.moveTo(u * L, y); g.lineTo(Math.min(L, u * L + l), y); }
    g.stroke();
    g.restore();
  }
  draw(ms, { hp = 1, boss = false, rain = true, dead = false, calm = false, still = false, hero = null, party = [], down = false, /* 2 = ひざをつく、3 = 身を守ったまま（低い画面） */ stage = "rain", joy = false, voice = 0, foe = "noise", eat = 0, chorus = 0, pale = 0, mood = null, crowd = [], come = 0, menace = 0, rage = false, mate = null }) {
    const { s, w, h } = this.size(), g = this.c.getContext("2d"), t = ms / 1000, quiet = calm || still;
    if (!w || !h) return;
    if (stage !== this.stage) { this.before = this.stage; this.stage = stage; this.turned = this.before ? t : -9; }
    const { k, top } = this.view(w, h), hurt = Math.max(0, 1 - (t - this.hitAt) / 0.5) * (this.power || 0.5), jolt = still ? 0 : Math.max(0, 1 - (t - this.quake[1]) / 0.42) * this.quake[0], blast = still ? 0 : Math.max(0, 1 - Math.abs(t - this.fire[1] - 0.95) / 0.5), shake = quiet ? 0 : hurt * 5 + jolt * 13 + blast * 9;
    this.gone += ((dead ? 1 : hp <= 0 ? 0.09 : 0) - this.gone) * 0.035; // 力を失うと、少しずつほどけはじめる
    // 色のうすさ。0 に変わった瞬間に、色が広がる
    if (this.pale == null) this.pale = pale;
    else if (!pale && this.pale > 0.3) { this.pale = 0; this.bloom = still ? -9 : t; }
    else this.pale += (pale - this.pale) * (still ? 1 : 0.08);
    this.eat += (eat - this.eat) * (still ? 1 : 0.12); this.warm += (chorus - this.warm) * (still ? 1 : 0.05);
    g.setTransform(s, 0, 0, s, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(s * k, 0, 0, s * k, Math.sin(t * 60) * shake * s, (-top * k + Math.cos(t * 53) * shake) * s);
    // 背景。場面が変わるときは、前の絵から溶けて変わる
    const mix = still ? 1 : Math.min(1, (t - this.turned) / 1.6);
    const back = (n, a) => { const i = sprite("stage-" + n); if (!i.naturalWidth || a <= 0) return; g.globalAlpha = a; const W = PAINT + 16; g.drawImage(i, -8, -8, W, (W * i.naturalHeight) / i.naturalWidth); g.globalAlpha = 1; };
    if (!sprite("stage-" + stage).naturalWidth) { const q = g.createLinearGradient(0, 0, 0, 1100); q.addColorStop(0, "#141c45"); q.addColorStop(0.5, "#3a2a55"); q.addColorStop(0.62, "#1a2348"); q.addColorStop(1, "#0a1030"); g.fillStyle = q; g.fillRect(-20, -20, PAINT + 40, 2400); } // 絵がまだ届かないとき（電波なしなど）は、夜の色だけ
    if (mix < 1) back(this.before, 1);
    back(stage, mix);
    this.color(g, t, still);
    const wide = this.warm * (1 - this.eat), clock = quiet ? 3.7 : t;
    if (mood) air(g, mood, clock, wide);
    if (this.warm > 0.02) this.lights(g, t, wide * (mood ? 0.55 : 1), quiet);
    const [mx, my, mz, ghost] = this.drift(t, menace, still), float = quiet ? 0 : Math.sin(t * (rage ? 2.6 : 1.7)) * 7, bx = this.box(foe, boss), ex = bx.x + mx, ey = EYE[1] + float + my, size = bx.H * (1 + this.eat * 0.14) * mz, sea = stage === "deep";
    this.eye = [bx.x, EYE[1]];
    if (menace > 0.01) { // 攻撃の予告: まわりが赤黒く沈む
      const q = g.createRadialGradient(ex, ey, size * 0.3, ex, ey, 620); q.addColorStop(0, `rgba(190,14,30,${0.42 * menace})`); q.addColorStop(0.4, `rgba(60,0,18,${0.5 * menace})`); q.addColorStop(1, `rgba(10,0,10,${0.62 * menace})`);
      g.fillStyle = q; g.fillRect(-20, -20, PAINT + 40, 2400);
    }
    if (this.eat > 0.02) this.swallow(g, ex, ey, t, this.eat, quiet);
    if (!joy && this.gone < 0.97) {
      const live = 1 - this.gone;
      const heat = Math.max(menace, rage ? 0.6 + (quiet ? 0 : Math.sin(t * 7) * 0.2) : 0);
      // ノイズの後ろの火花。怒っているとき・力をためているときは、赤くなる
      const glow = g.createRadialGradient(ex, ey, 10, ex, ey, size * (0.72 + heat * 0.12));
      glow.addColorStop(0, heat > 0.3 ? `rgba(255,42,48,${(0.55 + heat * 0.4) * live})` : `rgba(${sea ? "120,214,255" : "255,140,50"},${(0.55 + hurt * 0.4) * live})`);
      glow.addColorStop(1, sea ? "rgba(70,150,230,0)" : "rgba(255,110,30,0)");
      g.fillStyle = glow;
      g.fillRect(ex - size, ey - size, size * 2, size * 2);
      for (let i = 0; i < 3; i++) this.spark(g, ex, ey, size * (1.02 + (quiet ? 0 : Math.sin(t * 3 + i * 2) * 0.03) + hurt * 0.35), i * 2.1 + (quiet ? 0 : Math.floor(t * 5 + i) * 0.35), ((sea ? 0.2 : foe === "noise" ? 0.62 : 0.3) + hurt * 0.4) * live); // 細かく描いた敵は、火花にまぎれないように
      if (ghost > 0) { g.save(); g.filter = "brightness(.5)"; const a = this.gone; this.gone = Math.max(a, 1 - ghost * 0.55); this.body(g, foe, bx.x, EYE[1], bx.H, t, 0, true); this.gone = a; g.restore(); }
      this.body(g, foe, ex, ey, size, t, Math.max(hurt, this.move[0] === "stagger" && t - this.move[1] < 0.5 && !still ? 0.8 : 0, menace * 0.35), quiet);
      if (hurt > 0.05 && !calm) { g.globalCompositeOperation = "lighter"; g.save(); g.globalAlpha = hurt; this.body(g, foe, ex, ey, size, t, hurt, calm); g.restore(); g.globalCompositeOperation = "source-over"; }
    }
    if (hero) {
      const [action, began] = this.act, age = t - began;
      party.forEach((n, i) => BODY[n] && puppet(g, n, 40 + i * 36, 780, 560, { t: t + i, dir: 1, still }));
      this.aside = (this.aside || 0) + ((down === 2 && !still ? 1 : 0) - (this.aside || 0)) * 0.12; // ひざをついている間、ロロは体に隠れないように横へよける
      if (!joy) puppet(g, "lolo", 288 + (down === 2 && still ? 1 : this.aside) * 72, 508, 118, { t, dir: 1, still, alpha: 0.999, action: action === "hit" ? "hit" : "idle", age, mood: (action === "hit" && age < 0.6) || down === 3 ? "lolo_hit" : (action === "finish" && age < BURST[1]) || t - this.lent < 1.5 ? "lolo_lend" : "" });
      // ふたりで歌うところでは、もうひとりが、うしろにならぶ
      this.pair = (this.pair || 0) + ((mate ? 1 : 0) - (this.pair || 0)) * (still ? 1 : 0.1); if (mate) this.mate = mate;
      if (this.pair > 0.02 && this.mate && !joy) { g.save(); g.globalAlpha = this.pair; g.translate(96 - 40 * (1 - this.pair), 16); this.hero(g, this.mate, t + 1.3, 9, "idle", { down: 0, still, joy: false }); g.restore(); }
      const side = joy ? 0 : this.pair; g.save(); g.translate(-58 * side, 26 * side); let from = this.hero(g, hero, t, age, action, { down, still, joy }); g.restore();
      if (from && side > 0.02) from = [from[0] + 96 * side, from[1] + 16 * side]; // 声の波は、前に出たほうのマイクから
      if (joy) puppet(g, "lolo", 430, 470, 190, { t, dir: 1, still, alpha: 0.999, mood: "lolo_joy" });
      // 声の光: 歌っているあいだ、マイクから敵へ届く
      const since = t - this.hitAt, pop = since >= 0 && since < 0.55 ? 1 - since / 0.55 : 0;
      this.voice = (this.voice || 0) + (Math.max(0, Math.min(1, voice)) - (this.voice || 0)) * 0.25;
      const loud = Math.max(this.voice, pop);
      const z = Math.max(0.7, Math.min(1, h / k / 430)), foot = Math.min(830, top + h / k + 84 * z); // 足もとは画面の下に少し隠す
      if (loud > 0.04 && !joy && from) this.wave(g, from, crowd.length ? [470, Math.min(330, foot - 366 * z)] : [ex - size * 0.24, ey + 6], quiet ? 0 : t, loud, pop);
      if (action === "guard" && !still) this.shield(g, age);
      const lunge = t - this.move[1]; if ((this.move[0] === "strike" || this.move[0] === "counter") && lunge < 0.62 && !joy) this.dark(g, [ex - size * 0.3, ey], [MIC[0] - 46, MIC[1] + 60], t, lunge / 0.62, still);
      this.beam(g, (action === "finish" && from) || MIC, [bx.x, EYE[1]], t, still);
      if (crowd.length && come > 0) this.crowd(g, crowd, come, t, still, foot, z);
    }
    if (mood) air(g, mood, clock, wide, true);
    g.setTransform(s, 0, 0, s, 0, 0);
    if (jolt > 0.02) { g.fillStyle = `rgba(255,30,40,${0.34 * jolt})`; g.fillRect(0, 0, w, h); }
    // 名前とゲージを読めるように、上だけ暗くする
    const shade = g.createLinearGradient(0, 0, 0, Math.min(150, h * 0.36));
    shade.addColorStop(0, "rgba(5,10,30,.82)");
    shade.addColorStop(1, "rgba(5,10,30,0)");
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    if (stage === "deep" && !quiet) { // 泡
      g.strokeStyle = "rgba(196,234,255,.42)"; g.lineWidth = 1.2;
      for (let i = 0; i < 15; i++) { const u = (t * (0.05 + (i % 4) * 0.018) + i * 0.379) % 1, r = 2 + (i % 5) * 1.5; g.globalAlpha = Math.sin(Math.PI * u); g.beginPath(); g.arc(((i * 83.7) % w) + Math.sin(t * 1.3 + i) * 6, h * (1.04 - u * 1.1), r, 0, 7); g.stroke(); }
      g.globalAlpha = 1;
    }
    if (rain && stage !== "dawn" && !INDOOR.includes(stage) && !quiet) {
      g.strokeStyle = "rgba(190,214,255,.3)";
      g.lineWidth = 1;
      g.beginPath();
      for (let i = 0; i < Math.min(90, w / 7); i++) {
        const x = ((i * 97.3) % (w + 60)) - 30, v = 620 + (i % 7) * 70, y = ((t * v + i * 131) % (h + 60)) - 40;
        g.moveTo(x, y);
        g.lineTo(x - 3, y + 14 + (i % 5) * 4);
      }
      g.stroke();
    }
  }
}
