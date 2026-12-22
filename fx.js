// 歌唱画面と結果発表の光の演出（canvas）。画像や音声の素材は使わず、すべて描画で作る。
// 何が光るか・どの色かは、呼び出し側が実測値から決める。ここの乱数は火花の散り方だけに使う。
export const TECH_COLOR = { shakuri: "#ff6a5e", kobushi: "#4fc9ff", fall: "#c79bff", vibrato: "#5cf09a" };
// 24×24 の線画（canvas とカウンターの両方で使う）
export const TECH_PATH = {
  shakuri: "M4 19C12 19 18 14 20 4",
  kobushi: "M2 17C10 17 8 6 12 6S14 17 22 17",
  fall: "M4 5C12 5 18 10 20 20",
  vibrato: "M2 12C4 4 6 4 8 12S12 20 14 12S18 4 22 12",
};
export const GRADE_COLOR = { rainbow: "#ffffff", yellow: "#ffd83a", red: "#ff5a62", blue: "#4d9bff" };
const RAINBOW = ["#ff5f7e", "#ffb13b", "#fff04d", "#4dff9a", "#45d4ff", "#b07bff"];

// ぼかしは重いので、光の玉を色ごとに1枚だけ作って使い回す
const sprites = new Map();
function sprite(color) {
  if (!sprites.has(color)) {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d"),
      r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, "#fff");
    r.addColorStop(0.18, color);
    r.addColorStop(0.5, color + "44");
    r.addColorStop(1, color + "00");
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    sprites.set(color, c);
  }
  return sprites.get(color);
}
export function orb(g, x, y, r, color, alpha = 1) {
  if (typeof document === "undefined" || !g.drawImage || alpha <= 0) return;
  g.globalAlpha = Math.min(1, alpha);
  g.drawImage(sprite(color), x - r, y - r, r * 2, r * 2);
  g.globalAlpha = 1;
}
const ease = (k) => 1 - (1 - k) ** 3;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Fx {
  constructor(canvas) {
    this.canvas = canvas;
    this.items = [];
    this.last = 0;
  }
  // 火花
  burst(x, y, color, n = 14, speed = 90) {
    for (let i = 0; i < n && this.items.length < 420; i++) {
      const a = Math.random() * Math.PI * 2,
        v = speed * (0.3 + Math.random());
      this.items.push({ kind: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, r: 2 + Math.random() * 5, color: color === "rainbow" ? pick(RAINBOW) : color, life: 0.45 + Math.random() * 0.6 });
    }
  }
  // 音符からカウンターやメーターへ飛ぶ光の尾
  trail(from, to, color, { delay = 0, dur = 0.6, bend = -60, width = 5, done } = {}) {
    this.items.push({ kind: "trail", from, to, color, delay, life: dur, bend, width, done });
  }
  ribbon(from, to, color, done) {
    for (let i = 0; i < 5; i++)
      this.trail({ x: from.x + (i - 2) * (from.spread || 0) * 0.22, y: from.y + (i - 2) * 5 }, to, i % 2 ? "#8a7bff" : color, { delay: i * 0.05, dur: 0.75, bend: -26 + i * 17, width: 4, done: i === 4 ? done : null });
  }
  // フレーズの終わり: 歌ったバー全体が正確さの色で弾ける
  flash(rects, grade) {
    this.items.push({ kind: "flash", rects, grade, life: 0.95 });
    const each = Math.max(2, Math.round(70 / Math.max(1, rects.length)));
    rects.forEach((r, k) => {
      for (let i = 0; i < each; i++) this.burst(r.x + r.w * Math.random(), r.y, grade === "rainbow" ? RAINBOW[(k + i) % 6] : GRADE_COLOR[grade], 1, 70);
    });
  }
  clear() {
    this.items = [];
  }
  frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0);
    this.last = now;
    if (!this.items.length && !this.dirty) return;
    const c = this.canvas,
      s = Math.min(2, Math.max(1, devicePixelRatio || 1)),
      w = Math.round(c.clientWidth * s),
      h = Math.round(c.clientHeight * s);
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    const g = c.getContext("2d");
    g.setTransform(s, 0, 0, s, 0, 0);
    g.clearRect(0, 0, w, h);
    g.globalCompositeOperation = "lighter";
    const done = [];
    for (const i of this.items) {
      if (i.delay > 0) {
        i.delay -= dt;
        continue;
      }
      i.age = (i.age || 0) + dt;
      const k = Math.min(1, i.age / i.life);
      if (i.kind === "spark") {
        i.x += i.vx * dt;
        i.y += i.vy * dt;
        i.vx *= 0.96;
        i.vy = i.vy * 0.96 + 60 * dt;
        orb(g, i.x, i.y, i.r * (1.6 - k), i.color, 1 - k * k);
      } else if (i.kind === "trail") {
        const at = (q) => {
          const u = 1 - q,
            mx = (i.from.x + i.to.x) / 2,
            my = (i.from.y + i.to.y) / 2 + i.bend;
          return [u * u * i.from.x + 2 * u * q * mx + q * q * i.to.x, u * u * i.from.y + 2 * u * q * my + q * q * i.to.y];
        };
        const head = ease(k);
        for (let j = 0; j < 22; j++) {
          const q = head - j * 0.018;
          if (q < 0) break;
          const [x, y] = at(q);
          orb(g, x, y, i.width * (j ? 1.7 - j * 0.06 : 3), i.color, (1 - j / 22) * 0.8);
        }
        if (k >= 1) done.push(i);
      } else if (i.kind === "flash") {
        const a = (1 - k) ** 1.5,
          grow = 1 + ease(k) * 0.7;
        i.rects.forEach((r, n) => {
          const color = i.grade === "rainbow" ? RAINBOW[(n + Math.floor(k * 8)) % 6] : GRADE_COLOR[i.grade];
          g.globalAlpha = (1 - k) ** 4; // 帯は強く光ってすぐ消え、光の粒だけが残る
          g.fillStyle = color;
          g.beginPath();
          g.roundRect(r.x, r.y - (r.h * grow) / 2, r.w, r.h * grow, r.h / 2);
          g.fill();
          if (k < 0.25) {
            g.globalAlpha = 1 - k * 4;
            g.fillStyle = "#fff";
            g.fill();
          }
          const steps = Math.max(1, Math.round(r.w / 34));
          for (let q = 0; q < steps; q++) orb(g, r.x + (r.w * (q + 0.5)) / steps, r.y, 40 + 46 * ease(k), color, a * 0.8);
        });
        g.globalAlpha = 1;
      }
    }
    this.items = this.items.filter((i) => !(i.age >= i.life));
    g.globalCompositeOperation = "source-over";
    this.dirty = this.items.length > 0;
    done.forEach((i) => i.done?.());
  }
}

// 演出用 canvas の中での、要素の中心の位置
export function centerIn(canvas, el, at = 0.5) {
  if (!canvas || !el) return null;
  const c = canvas.getBoundingClientRect(),
    r = el.getBoundingClientRect();
  return { x: r.left - c.left + r.width * at, y: r.top - c.top + r.height / 2 };
}
