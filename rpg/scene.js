// 戦闘の舞台（canvas）: 絵の背景に、主人公・ロロ・ノイズを別々に重ねて動かす。
// 座標は元の絵（横528）を基準にした長さで書き、画面に合わせて拡大する
import { puppet, sprite, BODY } from "./puppet";
const PAINT = 528, SLICES = 46, EYE = [408, 262]; // EYE = ノイズの中心
const MIC = { hero_f: [206, 268], hero_m: [146, 292] }; // 声の出どころ
export class Scene {
  constructor(canvas) {
    this.c = canvas;
    this.hitAt = -9;
    this.gone = 0;
    this.act = ["idle", 0];
    this.stage = null;
    ["stage-rain", "stage-shop", "stage-dawn", "noise", "spark", "lolo", "sing_f", "joy_f", "hero_m"].forEach(sprite);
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
  heart(rel) { return this.at(EYE, rel); } // 攻撃の光が飛ぶ先
  mic(rel, hero) { return this.at(MIC[hero], rel); }
  // 味方の動き: attack / magic / guard / hit / joy
  play(name) { this.act = [name, performance.now() / 1000]; }
  hit(damage) {
    this.hitAt = performance.now() / 1000;
    this.power = Math.min(1, damage / 140);
  }
  // ノイズ: 横の帯に切って、波形のように揺らす。祓うと帯がほどけて消える
  body(g, cx, cy, H, t, hurt, quiet) {
    const img = sprite("noise");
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
    const img = sprite(joy ? "joy_f" : "sing_f"), p = still ? 0 : age < 0.45 ? Math.sin((age / 0.45) * Math.PI) : 0, breath = still ? 0 : Math.sin(t * 2) * 0.004;
    if (name === "hero_f" && img.naturalWidth) {
      // 絵の左端で切れているので、左下を留めたまま伸び縮みさせる
      const W = joy ? 464 : 320, H = (W * img.naturalHeight) / img.naturalWidth, y = joy ? 118 : 158, push = action === "attack" || action === "magic" ? 0.05 * p : 0, back = action === "hit" ? 0.05 * p : 0;
      g.save();
      g.translate(0, y + H);
      g.transform(1 + push, 0, -0.05 * (push - back) * 6, 1 + push * 0.5 + breath - (down ? 0.035 : 0), 0, 0);
      g.drawImage(img, 0, -H, W, H);
      g.restore();
      return;
    }
    if (joy && !still) return puppet(g, name, 205, 860, 680, { t, dir: 1, action: "joy", age: t % 2.4 });
    puppet(g, name, 122, 800 + (down ? 20 : 0), 640, { t, dir: 1, action, age, still });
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
  draw(ms, { hp = 1, boss = false, rain = true, dead = false, calm = false, still = false, hero = null, party = [], down = false, stage = "rain", joy = false, voice = 0 }) {
    const { s, w, h } = this.size(), g = this.c.getContext("2d"), t = ms / 1000, quiet = calm || still;
    if (!w || !h) return;
    if (stage !== this.stage) { this.before = this.stage; this.stage = stage; this.turned = this.before ? t : -9; }
    const { k, top } = this.view(w, h), hurt = Math.max(0, 1 - (t - this.hitAt) / 0.5) * (this.power || 0.5), shake = quiet ? 0 : hurt * 5;
    this.gone += ((dead ? 1 : 0) - this.gone) * 0.035;
    g.setTransform(s, 0, 0, s, 0, 0);
    g.clearRect(0, 0, w, h);
    g.setTransform(s * k, 0, 0, s * k, Math.sin(t * 60) * shake * s, (-top * k + Math.cos(t * 53) * shake) * s);
    // 背景。場面が変わるときは、前の絵から溶けて変わる
    const mix = still ? 1 : Math.min(1, (t - this.turned) / 1.6);
    const back = (n, a) => { const i = sprite("stage-" + n); if (!i.naturalWidth || a <= 0) return; g.globalAlpha = a; const W = PAINT + 16; g.drawImage(i, -8, -8, W, (W * i.naturalHeight) / i.naturalWidth); g.globalAlpha = 1; };
    if (mix < 1) back(this.before, 1);
    back(stage, mix);
    const float = quiet ? 0 : Math.sin(t * 1.7) * 7, [ex, ey] = [EYE[0], EYE[1] + float], size = boss ? 310 : 262;
    if (!joy && this.gone < 0.97) {
      const live = 1 - this.gone;
      // ノイズの後ろの火花
      const glow = g.createRadialGradient(ex, ey, 10, ex, ey, size * 0.72);
      glow.addColorStop(0, `rgba(255,140,50,${(0.55 + hurt * 0.4) * live})`);
      glow.addColorStop(1, "rgba(255,110,30,0)");
      g.fillStyle = glow;
      g.fillRect(ex - size, ey - size, size * 2, size * 2);
      for (let i = 0; i < 3; i++) this.spark(g, ex, ey, size * (1.02 + (quiet ? 0 : Math.sin(t * 3 + i * 2) * 0.03) + hurt * 0.35), i * 2.1 + (quiet ? 0 : Math.floor(t * 5 + i) * 0.35), (0.62 + hurt * 0.4) * live);
      if (boss) for (const d of [-1, 1]) this.body(g, ex + d * 118 - 20, ey + 170 + float * d, 130, t + d * 2, hurt, quiet);
      this.body(g, ex, ey, size, t, hurt, quiet);
      if (hurt > 0.05 && !calm) { g.globalCompositeOperation = "lighter"; g.save(); g.globalAlpha = hurt; this.body(g, ex, ey, size, t, hurt, calm); g.restore(); g.globalCompositeOperation = "source-over"; }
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
      if (loud > 0.04 && !joy) this.wave(g, MIC[hero], [ex - size * 0.24, ey + 6], quiet ? 0 : t, loud, pop);
    }
    g.setTransform(s, 0, 0, s, 0, 0);
    // 名前とゲージを読めるように、上だけ暗くする
    const shade = g.createLinearGradient(0, 0, 0, Math.min(150, h * 0.36));
    shade.addColorStop(0, "rgba(5,10,30,.82)");
    shade.addColorStop(1, "rgba(5,10,30,0)");
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
    if (rain && stage !== "dawn" && !quiet) {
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
