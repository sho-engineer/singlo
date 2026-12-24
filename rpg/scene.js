// 戦闘の舞台（canvas）: 絵の背景に、主人公・ロロ・ノイズを別々に重ねて動かす。
// 座標は元の絵（横528）を基準にした長さで書き、画面に合わせて拡大する
import { puppet, sprite, BODY } from "./puppet";
const PAINT = 528, SLICES = 46, EYE = [408, 262], MIC = [206, 268]; // EYE = 敵の中心、MIC = 声の出どころ
const INDOOR = ["under", "deep"]; // 雨の当たらない舞台
export const lit = (stage) => (INDOOR.includes(stage) ? stage : "dawn"); // 勝ったあとの舞台
export class Scene {
  constructor(canvas, names = []) {
    this.c = canvas;
    this.hitAt = -9;
    this.gone = 0;
    this.act = ["idle", 0];
    this.stage = null;
    this.eye = EYE;
    this.eat = this.warm = 0;
    ["spark", "lolo", ...names].forEach(sprite);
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
    return { k, top: Math.max(0, Math.min(110, 540 - h / k)) };
  }
  at([x, y], rel) {
    const a = this.c.getBoundingClientRect(), b = rel.getBoundingClientRect(), { k, top } = this.view(a.width, a.height);
    return { x: a.left - b.left + x * k, y: a.top - b.top + (y - top) * k };
  }
  heart(rel) { return this.at(this.eye, rel); } // 攻撃の光が飛ぶ先
  mic(rel) { return this.at(MIC, rel); }
  // 味方の動き: attack / magic / guard / hit / joy
  play(name) { this.act = [name, performance.now() / 1000]; }
  hit(damage) {
    this.hitAt = performance.now() / 1000;
    this.power = Math.min(1, damage / 140);
  }
  // 敵の絵の大きさ。縦長でも横長でも同じくらいの広さにし、はみ出す分は内側へ寄せる
  box(name, boss) {
    const i = sprite(name), a = i.naturalWidth ? i.naturalWidth / i.naturalHeight : 0.92, H = (boss ? 312 : 262) * Math.sqrt(0.92 / a) * (name === "noise" ? 1 : boss ? 1.06 : 1.1), W = H * a;
    return { H, W, x: Math.min(EYE[0], PAINT + 16 - W / 2) };
  }
  // 敵: 横の帯に切って、波形のように揺らす。ほどけると帯がばらばらになって消える
  body(g, name, cx, cy, H, t, hurt, quiet) {
    const img = sprite(name);
    if (!img.naturalWidth) return;
    const W = (H * img.naturalWidth) / img.naturalHeight, sh = img.naturalHeight / SLICES, dh = H / SLICES;
    for (let k = 0; k < SLICES; k++) {
      const u = k / SLICES, sway = quiet ? 0 : Math.sin(t * 2.1 + u * 5) * H * 0.014 + Math.sin(t * 23 + k * 2.4) * hurt * H * 0.05;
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
    const img = sprite((joy ? "joy_" : "sing_") + name.slice(-1)), p = still ? 0 : age < 0.45 ? Math.sin((age / 0.45) * Math.PI) : 0, breath = still ? 0 : Math.sin(t * 2) * 0.004;
    if (!img.naturalWidth) return;
    // 絵の左端で切れているので、左下を留めたまま伸び縮みさせる
    const W = joy ? 464 : 320, H = (W * img.naturalHeight) / img.naturalWidth, y = joy ? 118 : 158, push = action === "attack" || action === "magic" ? 0.05 * p : 0, back = action === "hit" ? 0.05 * p : 0;
    g.save();
    g.translate(0, y + H);
    g.transform(1 + push, 0, -0.05 * (push - back) * 6, 1 + push * 0.5 + breath - (down ? 0.035 : 0), 0, 0);
    g.drawImage(img, 0, -H, W, H);
    g.restore();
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
  wave(g, a, b, t, loud, pop) {
    const dx = b[0] - a[0], dy = b[1] - a[1], n = 72, amp = 8 + loud * 9;
    g.save();
    g.lineCap = "round";
    g.globalCompositeOperation = "lighter";
    const at = (u, ph, f, z) => { const e = Math.sin(Math.PI * Math.min(1, u * 1.06)) ** 0.7; return [a[0] + dx * u, a[1] + dy * u + Math.sin(u * f - t * 11 + ph) * amp * z * e]; };
    // 音の粒（細い縦線）
    g.strokeStyle = `rgba(150,255,225,${0.5 * loud})`;
    g.lineWidth = 1.3;
    g.beginPath();
    for (let i = 2; i < n; i++) { const u = i / n, [x, y] = at(u, 0, 12, 1), l = 3 + Math.abs(Math.sin(i * 2.7 + t * 9)) * 13 * loud; g.moveTo(x, y - l); g.lineTo(x, y + l); }
    g.stroke();
    for (const [ph, f, z, lw, al] of [[0, 12, 1, 9 + pop * 8, 0.2], [0, 12, 1, 3.2 + pop * 2, 0.95], [2.1, 10, 0.8, 1.6, 0.6], [4, 14, 0.62, 1.2, 0.45]]) {
      g.beginPath();
      for (let i = 0; i <= n; i++) { const [x, y] = at(i / n, ph, f, z); g[i ? "lineTo" : "moveTo"](x, y); }
      g.lineWidth = lw;
      g.strokeStyle = `rgba(118,248,212,${al * Math.min(1, loud * 1.5)})`;
      g.stroke();
    }
    g.restore();
  }
  draw(ms, { hp = 1, boss = false, rain = true, dead = false, calm = false, still = false, hero = null, party = [], down = false, stage = "rain", joy = false, voice = 0, foe = "noise", eat = 0, chorus = 0 }) {
    const { s, w, h } = this.size(), g = this.c.getContext("2d"), t = ms / 1000, quiet = calm || still;
    if (!w || !h) return;
    if (stage !== this.stage) { this.before = this.stage; this.stage = stage; this.turned = this.before ? t : -9; }
    const { k, top } = this.view(w, h), hurt = Math.max(0, 1 - (t - this.hitAt) / 0.5) * (this.power || 0.5), shake = quiet ? 0 : hurt * 5;
    this.gone += ((dead ? 1 : hp <= 0 ? 0.09 : 0) - this.gone) * 0.035; // 力を失うと、少しずつほどけはじめる
    this.eat += (eat - this.eat) * (still ? 1 : 0.12); this.warm += (chorus - this.warm) * (still ? 1 : 0.05);
    g.setTransform(s, 0, 0, s, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(s * k, 0, 0, s * k, Math.sin(t * 60) * shake * s, (-top * k + Math.cos(t * 53) * shake) * s);
    // 背景。場面が変わるときは、前の絵から溶けて変わる
    const mix = still ? 1 : Math.min(1, (t - this.turned) / 1.6);
    const back = (n, a) => { const i = sprite("stage-" + n); if (!i.naturalWidth || a <= 0) return; g.globalAlpha = a; const W = PAINT + 16; g.drawImage(i, -8, -8, W, (W * i.naturalHeight) / i.naturalWidth); g.globalAlpha = 1; };
    if (mix < 1) back(this.before, 1);
    back(stage, mix);
    if (this.warm > 0.02) this.lights(g, t, this.warm * (1 - this.eat), quiet);
    const float = quiet ? 0 : Math.sin(t * 1.7) * 7, bx = this.box(foe, boss), ex = bx.x, ey = EYE[1] + float, size = bx.H * (1 + this.eat * 0.14), sea = stage === "deep";
    this.eye = [ex, EYE[1]];
    if (this.eat > 0.02) this.swallow(g, ex, ey, t, this.eat, quiet);
    if (!joy && this.gone < 0.97) {
      const live = 1 - this.gone;
      // ノイズの後ろの火花
      const glow = g.createRadialGradient(ex, ey, 10, ex, ey, size * 0.72);
      glow.addColorStop(0, `rgba(${sea ? "120,214,255" : "255,140,50"},${(0.55 + hurt * 0.4) * live})`);
      glow.addColorStop(1, sea ? "rgba(70,150,230,0)" : "rgba(255,110,30,0)");
      g.fillStyle = glow;
      g.fillRect(ex - size, ey - size, size * 2, size * 2);
      for (let i = 0; i < 3; i++) this.spark(g, ex, ey, size * (1.02 + (quiet ? 0 : Math.sin(t * 3 + i * 2) * 0.03) + hurt * 0.35), i * 2.1 + (quiet ? 0 : Math.floor(t * 5 + i) * 0.35), ((sea ? 0.2 : 0.62) + hurt * 0.4) * live);
      if (boss && foe === "noise") for (const d of [-1, 1]) this.body(g, foe, ex + d * 118 - 20, ey + 170 + float * d, 130, t + d * 2, hurt, quiet);
      this.body(g, foe, ex, ey, size, t, hurt, quiet);
      if (hurt > 0.05 && !calm) { g.globalCompositeOperation = "lighter"; g.save(); g.globalAlpha = hurt; this.body(g, foe, ex, ey, size, t, hurt, calm); g.restore(); g.globalCompositeOperation = "source-over"; }
    }
    if (hero) {
      const [action, from] = this.act, age = t - from;
      party.forEach((n, i) => BODY[n] && puppet(g, n, 40 + i * 36, 780, 560, { t: t + i, dir: 1, still }));
      if (!joy) puppet(g, "lolo", 288, 508, 118, { t, dir: 1, still, alpha: 0.999, action: action === "hit" ? "hit" : "idle", age });
      this.hero(g, hero, t, age, action, { down, still, joy });
      if (joy) puppet(g, "lolo", 430, 470, 190, { t, dir: 1, still, alpha: 0.999 });
      // 声の波: 歌っているあいだ、マイクからノイズへ届く。大きさは実際の声の大きさ
      const since = t - this.hitAt, pop = since >= 0 && since < 0.55 ? 1 - since / 0.55 : 0;
      this.voice = (this.voice || 0) + (Math.max(0, Math.min(1, voice)) - (this.voice || 0)) * 0.25;
      const loud = Math.max(this.voice, pop);
      if (loud > 0.04 && !joy) this.wave(g, MIC, [ex - size * 0.24, ey + 6], quiet ? 0 : t, loud, pop);
    }
    g.setTransform(s, 0, 0, s, 0, 0);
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
