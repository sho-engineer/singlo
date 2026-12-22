// 戦闘の舞台（canvas）: 朱い日輪、ノイズ、雨。動きは波形のような横の揺れで作る
import { puppet } from "./puppet";
const img = typeof Image === "undefined" ? null : Object.assign(new Image(), { src: "/rpg/noise.webp" });
const SLICES = 46, EX = 0.68; // EX = 敵の立つ位置
export class Scene {
  constructor(canvas) {
    this.c = canvas;
    this.hitAt = -9;
    this.gone = 0;
    this.act = ["idle", 0];
  }
  size() {
    const c = this.c, s = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * s), h = Math.round(c.clientHeight * s);
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    return { s, w: c.clientWidth, h: c.clientHeight };
  }
  // 敵の中心（攻撃の光が飛ぶ先）。rel は光を描く canvas
  heart(rel) {
    const a = this.c.getBoundingClientRect(), b = rel.getBoundingClientRect();
    return { x: a.left - b.left + a.width * EX, y: a.top - b.top + a.height * 0.55 };
  }
  // 味方の動き: attack / magic / guard / hit / joy
  play(name) { this.act = [name, performance.now() / 1000]; }
  hit(damage) {
    this.hitAt = performance.now() / 1000;
    this.power = Math.min(1, damage / 140);
  }
  body(g, cx, foot, H, t, hurt, calm, a) {
    if (!img?.naturalWidth) return;
    const W = (H * img.naturalWidth) / img.naturalHeight, sh = img.naturalHeight / SLICES, dh = H / SLICES;
    for (let k = 0; k < SLICES; k++) {
      const u = k / SLICES, sway = calm ? 0 : Math.sin(t * 2.1 + u * 5) * H * 0.012 + Math.sin(t * 23 + k * 2.4) * hurt * H * 0.06,
        tear = this.gone * (Math.sin(k * 7.7) * W * 0.9), lift = this.gone * (0.2 + (k % 6) * 0.1) * H;
      g.globalAlpha = a * Math.max(0, 1 - this.gone * (1 + (k % 4) * 0.3));
      g.drawImage(img, 0, k * sh, img.naturalWidth, sh, cx - W / 2 + sway + tear, foot - H + k * dh - lift + (calm ? 0 : Math.sin(t * 1.7) * H * 0.008), W, dh + 0.7);
    }
    g.globalAlpha = 1;
  }
  draw(ms, { hp = 1, boss = false, rain = true, dead = false, calm = false, still = false, hero = null, party = [], down = false }) {
    const { s, w, h } = this.size(), g = this.c.getContext("2d"), t = ms / 1000;
    if (!w || !h) return;
    g.setTransform(s, 0, 0, s, 0, 0);
    g.clearRect(0, 0, w, h);
    const hurt = Math.max(0, 1 - (t - this.hitAt) / 0.5) * (this.power || 0.5);
    this.gone += ((dead ? 1 : 0) - this.gone) * 0.035;
    const H = Math.min(h * (boss ? 1.08 : 0.96), w * (boss ? 0.66 : 0.58)), foot = h * 0.97, cx = w * EX, r = H * 0.47;
    // 日輪: 敵の力が残っているほど大きく欠けている
    g.fillStyle = dead ? "#e9672f" : "#c9431f";
    g.beginPath();
    g.arc(cx, foot - H * 0.55, r * (1 + hurt * 0.05), 0, 7);
    g.fill();
    if (this.gone < 0.97) {
      if (boss) for (const d of [-0.8, 0.75]) this.body(g, cx + d * H * 0.62, foot, H * 0.42, t + d * 2, hurt, calm || still, 0.92);
      this.body(g, cx, foot, H, t, hurt, calm || still, 1);
      if (hurt > 0.05 && !calm) {
        g.globalCompositeOperation = "lighter";
        this.body(g, cx, foot, H, t, hurt, calm, Math.min(1, hurt * 1.4));
        g.globalCompositeOperation = "source-over";
      }
    }
    if (hero) {
      const [action, from] = this.act, hh = Math.min(h * 0.8, w * 0.62), hx = w * (w < 600 ? 0.25 : 0.27);
      party.forEach((n, i) => puppet(g, n, hx - hh * (0.32 + i * 0.3), foot - 4, hh * 0.94, { t: t + i, dir: 1, still }));
      puppet(g, hero, hx, foot, hh * (down ? 0.9 : 1), { t, dir: 1, action, age: t - from, still });
      puppet(g, "lolo", hx - hh * (w < 600 ? 0.27 : 0.32), foot - hh * 0.62, hh * (w < 600 ? 0.22 : 0.27), { t, dir: 1, still, alpha: 0.999 });
    }
    if (rain && !calm && !still) {
      g.strokeStyle = "rgba(214,224,255,.28)";
      g.lineWidth = 1;
      g.beginPath();
      for (let k = 0; k < Math.min(90, w / 8); k++) {
        const x = ((k * 97.3) % (w + 60)) - 30, v = 620 + (k % 7) * 70, y = ((t * v + k * 131) % (h + 60)) - 40;
        g.moveTo(x, y);
        g.lineTo(x - 3, y + 14 + (k % 5) * 4);
      }
      g.stroke();
    }
  }
}
