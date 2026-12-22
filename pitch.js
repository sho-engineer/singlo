import { pagesOf, pageAt } from "./phrase.js";
import { orb, TECH_COLOR, TECH_PATH } from "./fx.js";
// 横スクロールのピッチバー（設定の「流れるバー」）。再生位置の線より左が歌い終えた部分、右がこれから歌う音符。
// 音符は角の丸いバー、合っていた区間はミント、外れた区間は実測位置に短い印、歌声は白い線でつなぐ。
const cache = new WeakMap();
function layout(s) {
  if (!cache.has(s)) {
    const pitches = s.notes.map((n) => n.p);
    cache.set(s, {
      lo: Math.min(...pitches) - 2,
      hi: Math.max(...pitches) + 2,
    });
  }
  return cache.get(s);
}
export const MINT = "#45f0c2",
  LAVENDER = "#b7a4ff",
  GOLD = "#ffd42e";
const PLAYHEAD = 0.42, // 再生位置の線（横幅に対する位置）
  BEATS = 8; // 画面に見える拍数

export function pitchBoard(canvas, s, pos, hits, plain) {
  const scale = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 2));
  const w = Math.round(canvas.clientWidth * scale),
    h = Math.round(canvas.clientHeight * scale);
  if (!w || !h) return;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const g = canvas.getContext("2d");
  g.setTransform?.(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  const { lo, hi } = layout(s);
  const beat = w / BEATS,
    x0 = w * PLAYHEAD,
    x = (t) => x0 + (t - pos) * beat,
    pad = h * 0.08,
    step = (h - pad * 2) / (hi - lo + 1),
    y = (p) => pad + step * (hi - p + 0.5);
  const size = Math.max(6 * scale, Math.min(26 * scale, step * 0.9)),
    gap = Math.min(8 * scale, beat * 0.06);
  const glow = (color, blur) => {
    g.shadowColor = color;
    g.shadowBlur = plain ? 0 : blur * scale;
  };
  function pill(left, top, width, height, color) {
    if (width <= 0) return;
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(left, top, width, height, Math.min(height, width) / 2);
    g.fill();
  }
  const from = pos - (PLAYHEAD * BEATS + 0.5),
    to = pos + (1 - PLAYHEAD) * BEATS + 0.5;
  const visible = s.notes.filter((n) => n.t + n.len > from && n.t < to);
  const trace = [];
  for (const n of visible) {
    const l = x(n.t) + gap / 2,
      r = x(n.t + n.len) - gap / 2,
      top = y(n.p) - size / 2;
    const past = pos >= n.t + n.len;
    g.globalAlpha = past ? 0.38 : 0.92;
    pill(l, top, r - l, size, LAVENDER);
    g.globalAlpha = 1;
    const segs = [];
    for (const sample of hits.get(n) || []) {
      const a = Math.max(l, x(sample.t) - 1),
        b = Math.min(r, x(sample.t + sample.duration) + 1, x0);
      trace.push({
        t: sample.t,
        y: Math.max(4, Math.min(h - 4, y(n.p + sample.error / 100))),
      });
      if (b <= a) continue;
      if (sample.hit) {
        // 続いている合格区間は1本のバーにまとめる
        const last = segs.at(-1);
        if (last && a <= last.b + 3 * scale) last.b = Math.max(last.b, b);
        else segs.push({ a, b });
      } else {
        const v = Math.max(8, Math.min(h - 8, y(n.p + sample.error / 100)));
        g.globalAlpha = 0.85;
        pill(a, v - 3 * scale, b - a, 6 * scale, sample.error > 0 ? "#ff7ab8" : "#6ad4ff");
        g.globalAlpha = 1;
      }
    }
    for (const { a, b } of segs) {
      glow(MINT, 14);
      pill(a, top, b - a, size, MINT);
      g.shadowBlur = 0;
    }
  }
  // 歌声の線（続いている区間だけつなぐ）
  trace.sort((p, q) => p.t - q.t);
  g.lineWidth = 2.5 * scale;
  g.lineJoin = g.lineCap = "round";
  g.strokeStyle = "rgba(255,255,255,0.92)";
  glow("rgba(255,255,255,0.6)", 6);
  let open = false,
    prev = null;
  for (const p of trace) {
    const px = Math.min(x(p.t), x0);
    if (!open || p.t - prev.t > 0.35) {
      if (open) g.stroke?.();
      g.beginPath?.();
      g.moveTo?.(px, p.y);
      open = true;
    } else {
      const mx = (Math.min(x(prev.t), x0) + px) / 2,
        my = (prev.y + p.y) / 2;
      g.quadraticCurveTo?.(Math.min(x(prev.t), x0), prev.y, mx, my);
    }
    prev = p;
  }
  if (open) {
    g.lineTo?.(Math.min(x(prev.t), x0), prev.y);
    g.stroke?.();
  }
  g.shadowBlur = 0;
  // 再生位置の線（上下はぼかして消す）
  if (g.createLinearGradient) {
    const line = g.createLinearGradient(0, 0, 0, h);
    line.addColorStop(0, "rgba(255,255,255,0)");
    line.addColorStop(0.12, "rgba(255,255,255,0.9)");
    line.addColorStop(0.88, "rgba(255,255,255,0.9)");
    line.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = line;
    glow("rgba(200,190,255,0.8)", 8);
    g.fillRect(x0 - scale, 0, 2 * scale, h);
    g.shadowBlur = 0;
  }
  // 今の声の位置（なければ今の音符の高さ）に光る点
  const last = trace.at(-1);
  const now = s.notes.find((n) => pos >= n.t && pos < n.t + n.len);
  const dotY =
    last && pos - last.t < 0.3 ? last.y : now && trace.length ? y(now.p) : null;
  if (dotY != null && g.arc) {
    glow(MINT, 16);
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(x0, dotY, 6.5 * scale, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
  }
  return { x: (t) => x(t) / scale, y: (p) => y(p) / scale, size: size / scale, w: w / scale };
}

// 金色のバー（歌った音）
function gold(g, x, y, w, h) {
  if (w <= 0) return;
  g.beginPath();
  g.roundRect(x, y, w, h, Math.min(h, w) / 2);
  if (g.createLinearGradient) {
    const f = g.createLinearGradient(0, y, 0, y + h);
    f.addColorStop(0, "#fff7b8");
    f.addColorStop(0.45, GOLD);
    f.addColorStop(1, "#e08a00");
    g.fillStyle = f;
  } else g.fillStyle = GOLD;
  g.fill();
}
// テクニックの印を音符の上に描く
function mark(g, type, x, y, size) {
  if (typeof Path2D === "undefined") return;
  const p = new Path2D(TECH_PATH[type]);
  g.save();
  g.translate(x - size / 2, y - size / 2);
  g.scale(size / 24, size / 24);
  g.lineCap = g.lineJoin = "round";
  g.lineWidth = 8;
  g.strokeStyle = "rgba(8,4,36,0.9)";
  g.stroke(p);
  g.lineWidth = 4;
  g.strokeStyle = TECH_COLOR[type];
  g.stroke(p);
  g.restore();
}

// 1フレーズを1画面に出すピッチバー（標準）。バーは止まっていて、黄色い線が左から右へ進む。
// 歌った部分は金色に満ち、先端が光る。外した部分は、実際に歌った高さに細く出す。
// 戻り値は画面上の座標（CSS px）。フレーズの終わりの演出が同じ位置から光るように使う
export function pageLayout(page, w, h) {
  const ps = page.notes.map((n) => n.p),
    mid = (Math.min(...ps) + Math.max(...ps)) / 2,
    half = Math.max(5, (Math.max(...ps) - Math.min(...ps)) / 2 + 2),
    span = Math.max(4, page.b - page.a),
    side = Math.max(14, w * 0.035),
    top = 26, // 上の状態表示とテクニックの印の分をあける
    step = (h - top - 10) / (half * 2);
  return {
    page,
    w,
    x: (t) => side + ((t - page.a) / span) * (w - side * 2),
    y: (p) => top + (mid + half - p) * step,
    size: Math.max(7, Math.min(24, w * 0.045, step * 1.2)),
    side,
  };
}
export const rectsOf = (geo, notes) =>
  notes.map((n) => ({ x: geo.x(n.t) + 1, w: Math.max(2, geo.x(n.t + n.len) - geo.x(n.t) - 2), y: geo.y(n.p), h: geo.size })).filter((r) => r.x + r.w > 0 && r.x < geo.w);
export function pageBoard(canvas, s, pos, hits, { marks = [], plain = false, skin = null, tag = "" } = {}) {
  const scale = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 2)),
    w = canvas.clientWidth,
    h = canvas.clientHeight,
    pages = pagesOf(s);
  if (!w || !h || !pages.length) return null;
  if (canvas.width !== Math.round(w * scale)) canvas.width = Math.round(w * scale);
  if (canvas.height !== Math.round(h * scale)) canvas.height = Math.round(h * scale);
  const g = canvas.getContext("2d");
  g.setTransform?.(scale, 0, 0, scale, 0, 0);
  g.clearRect(0, 0, w, h);
  const page = pageAt(pages, pos),
    geo = pageLayout(page, w, h),
    { x, y, size } = geo,
    head = Math.max(geo.side - 8, Math.min(x(page.b), x(pos)));
  // 五線のような横線
  if (!skin) {
    g.fillStyle = "rgba(8,4,40,0.34)";
    g.fillRect(0, 0, w, h);
  }
  for (let k = 0; k < 6; k++) {
    g.fillStyle = k % 5 ? "rgba(190,205,255,0.13)" : "rgba(190,205,255,0.3)";
    g.fillRect(0, Math.round(26 + ((h - 36) * k) / 5), w, 1);
  }
  let tip = null;
  for (const n of page.notes) {
    const l = x(n.t) + 1,
      r = x(n.t + n.len) - 1,
      top = y(n.p) - size / 2;
    // お手本: 暗いバーに明るい縁
    g.beginPath();
    g.roundRect(l, top, r - l, size, Math.min(size, r - l) / 2);
    // skin = サビどろぼうの塗り: 平らなバー。通りすぎて歌えなかった音は暗くなる
    g.fillStyle = skin ? (head > r ? skin.missed : skin.bar) : LAVENDER;
    g.fill();
    if (!skin) {
    g.beginPath();
    g.roundRect(l + 1.5, top + 1.5, Math.max(1, r - l - 3), size - 3, Math.min(size - 3, Math.max(1, r - l - 3)) / 2);
    g.fillStyle = "#1a0f52";
    g.fill();
    }
    const segs = [];
    for (const m of hits.get(n) || []) {
      const a = Math.max(l, x(m.t) - 1),
        b = Math.min(r, x(m.t + m.duration) + 1, Math.max(head, l)),
        v = Math.max(8, Math.min(h - 6, y(n.p + m.error / 100)));
      if (!tip || m.t > tip.t) tip = { t: m.t, y: m.hit ? y(n.p) : v, hit: m.hit };
      if (b <= a) continue;
      const last = segs.at(-1);
      if (last && last.hit === m.hit && a <= last.b + 4 && Math.abs(last.v - v) < (m.hit ? Infinity : 4)) last.b = Math.max(last.b, b);
      else segs.push({ a, b, v, hit: m.hit });
    }
    for (const q of segs) {
      if (!q.hit && skin) continue; // 外した高さは、歌声の線で見せる
      if (!q.hit) {
        g.globalAlpha = 0.75;
        g.fillStyle = "#ff9d6b";
        g.beginPath();
        g.roundRect(q.a, q.v - 2.5, q.b - q.a, 5, 2.5);
        g.fill();
        g.globalAlpha = 1;
        continue;
      }
      if (skin) {
        g.fillStyle = skin.hit;
        g.beginPath();
        g.roundRect(q.a, top, q.b - q.a, size, Math.min(size, q.b - q.a) / 2);
        g.fill();
        continue;
      }
      g.shadowColor = GOLD;
      g.shadowBlur = plain ? 0 : 10 * scale;
      gold(g, q.a, top, q.b - q.a, size);
      g.shadowBlur = 0;
    }
  }
  for (const m of marks) if (m.pos >= page.a - 0.5 && m.pos <= page.b + 0.2) mark(g, m.type, x(m.pos) + 6, Math.max(12, y(m.p) - size / 2 - 11), 17);
  // 進む線
  if (pos > page.a - 4) {
    g.shadowColor = skin?.line || "#fff04d";
    g.shadowBlur = plain ? 0 : 8 * scale;
    g.fillStyle = skin?.line || "#fff04d";
    if (skin) g.fillRect(head - 1, 22, 2, h - 26);
    else g.fillRect(head - 1.5, 4, 3, h - 8);
    g.shadowBlur = 0;
  }
  if (skin) {
    // 実際に歌った高さを、1本の線でつなぐ
    const line = page.notes.flatMap((n) => (hits.get(n) || []).map((m) => ({ t: m.t, y: Math.max(26, Math.min(h - 8, y(n.p + m.error / 100))) })));
    g.strokeStyle = "#fff";
    g.lineWidth = 2;
    g.lineJoin = g.lineCap = "round";
    g.beginPath();
    line.forEach((q, i) => {
      const a = line[i - 1];
      if (!a || q.t - a.t > 0.7) g.moveTo(x(q.t), q.y);
      else g.quadraticCurveTo(x(a.t), a.y, (x(a.t) + x(q.t)) / 2, (a.y + q.y) / 2);
    });
    g.stroke();
    if (tag) {
      const tx = Math.max(32, Math.min(w - 32, head));
      g.beginPath();
      [[-28, 11], [-21, 1], [21, 1], [28, 11], [21, 21], [-21, 21]].forEach(([a, b], i) => g[i ? "lineTo" : "moveTo"](tx + a, b));
      g.closePath();
      g.fillStyle = "#0b1430";
      g.fill();
      g.strokeStyle = "#e8d3a2";
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = "#ffedc6";
      g.font = '800 13px "Shippori Mincho B1", serif';
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(tag, tx, 11.5);
    }
  }
  if (tip && pos - tip.t < 0.35) {
    if (!plain) {
      g.globalCompositeOperation = "lighter";
      orb(g, head, tip.y, 30, tip.hit ? skin?.hit || "#7fe9ff" : "#ff9d6b", 0.9);
      orb(g, head, tip.y, 15, "#ffffff");
      g.globalCompositeOperation = "source-over";
    }
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc?.(head, tip.y, 4.5, 0, Math.PI * 2);
    g.fill();
  }
  return { ...geo, head, tip: tip?.y ?? null };
}

// YouTube用: お手本のメロディがない曲の横スクロール。歌った音を半音ごとのバーにして左へ流す。
// 動画の上でも読めるよう、音の段（1半音ごと）と音名の目盛り、濃い縁取り、今の音の大きな表示をつける。
// 合格した音は金色、まだ判定前・外れた音は明るいラベンダー。曲のキーがわかるときはキーの音の段を明るくする。
const SPAN = 6, // 画面に見える秒数
  HEAD = 0.68, // 再生位置の線（横幅に対する位置）
  KANA = ["ド", "ド♯", "レ", "レ♯", "ミ", "ファ", "ファ♯", "ソ", "ソ♯", "ラ", "ラ♯", "シ"],
  WHITE = [0, 2, 4, 5, 7, 9, 11];
const pc = (p) => ((p % 12) + 12) % 12;
export const kana = (p) => KANA[pc(Math.round(p))];
// 直近の声が収まる範囲（最低9半音）。行き来で揺れないよう、広げるのは速く、狭めるのはゆっくり
export function voiceRange(prev, pitches) {
  if (pitches.length < 6) return prev;
  const s = [...pitches].sort((a, b) => a - b),
    lo = s[Math.floor(s.length * 0.04)] - 1.5,
    hi = s[Math.ceil(s.length * 0.96) - 1] + 1.5,
    half = Math.max(4.5, Math.min(12, (hi - lo) / 2)),
    mid = (lo + hi) / 2;
  if (!prev) return { lo: mid - half, hi: mid + half };
  const ease = (from, to, grow) => from + (to - from) * (grow ? 0.12 : 0.015);
  return {
    lo: ease(prev.lo, mid - half, mid - half < prev.lo),
    hi: ease(prev.hi, mid + half, mid + half > prev.hi),
  };
}
export function voiceLane(canvas, { now, notes, trace, lo, hi, scale, plain, marks = [] }) {
  const dpr = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 2));
  const w = Math.round(canvas.clientWidth * dpr),
    h = Math.round(canvas.clientHeight * dpr);
  if (!w || !h) return;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const g = canvas.getContext("2d");
  g.setTransform?.(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  const per = w / SPAN,
    x0 = w * HEAD,
    x = (t) => x0 + (t - now) * per,
    pad = 10 * dpr,
    step = (h - pad * 2) / (hi - lo + 1),
    y = (p) => pad + step * (hi - p + 0.5),
    clampY = (v) => Math.max(8 * dpr, Math.min(h - 8 * dpr, v));
  const size = Math.max(12 * dpr, Math.min(30 * dpr, step * 0.92));
  const glow = (color, blur) => {
    g.shadowColor = color;
    g.shadowBlur = plain ? 0 : blur * dpr;
  };
  const last = trace.at(-1),
    live = last && now - last.t < 0.25 ? last : null;
  // 音の段と音名。キーがわかるときはキーの音、わからないときは白鍵を明るくする
  const main = scale || WHITE;
  g.font = `700 ${11 * dpr}px "Noto Sans JP Variable", sans-serif`;
  g.textBaseline = "middle";
  const gap = Math.ceil((13 * dpr) / step); // 目盛りの文字が重ならない間隔
  let shown = Infinity;
  for (let p = Math.ceil(lo - 0.5); p <= hi + 0.5; p++) {
    const on = main.includes(pc(p)),
      cur = live && Math.round(live.p) === p;
    g.fillStyle = cur ? "rgba(69,240,194,0.2)" : on ? "rgba(255,255,255,0.075)" : "rgba(255,255,255,0.02)";
    g.fillRect(0, y(p) - step / 2 + dpr / 2, w, step - dpr);
    if (g.fillText && (cur || (on && Math.abs(p - shown) >= gap))) {
      shown = p;
      g.fillStyle = cur ? MINT : "rgba(255,255,255,0.72)";
      g.fillText(KANA[pc(p)], 8 * dpr, y(p));
    }
  }
  for (const n of notes) {
    const l = x(n.t0),
      r = Math.min(x(n.t1), x0),
      width = Math.max(r - l, size * 0.6);
    if (r < -20) continue;
    const top = clampY(y(n.p)) - size / 2;
    g.beginPath();
    g.roundRect(l, top, width, size, Math.min(size, width) / 2);
    g.fillStyle = "#cdbfff";
    g.globalAlpha = n.good ? 1 : n.judged ? 0.7 : 0.95;
    if (n.good) {
      glow(GOLD, 10);
      gold(g, l, top, width, size);
    } else g.fill();
    g.shadowBlur = 0;
    g.globalAlpha = 1;
    g.lineWidth = 1.5 * dpr;
    g.strokeStyle = "rgba(10,5,40,0.9)";
    g.stroke?.();
  }
  // 歌声の線: 濃い縁取りの上に白を重ねる
  const line = (width, color) => {
    g.lineWidth = width * dpr;
    g.lineJoin = g.lineCap = "round";
    g.strokeStyle = color;
    let prev = null;
    for (const s of trace) {
      if (x(s.t) < -10) continue;
      const px = Math.min(x(s.t), x0),
        py = clampY(y(s.p));
      if (!prev || s.t - prev.t > 0.2) {
        if (prev) g.stroke?.();
        g.beginPath?.();
        g.moveTo?.(px, py);
      } else g.lineTo?.(px, py);
      prev = s;
    }
    if (prev) g.stroke?.();
  };
  line(7, "rgba(10,5,40,0.75)");
  line(3.5, "#fff");
  g.fillStyle = "#fff04d";
  g.fillRect(x0 - 1.5 * dpr, 0, 3 * dpr, h);
  for (const m of marks) if (x(m.t) > 40 * dpr) mark(g, m.type, x(m.t), Math.max(12 * dpr, clampY(y(m.p)) - size / 2 - 12 * dpr), 20 * dpr);
  if (live && g.arc) {
    const cy = clampY(y(live.p));
    if (!plain) {
      g.globalCompositeOperation = "lighter";
      orb(g, x0, cy, 34 * dpr, "#7fe9ff", 0.9);
      g.globalCompositeOperation = "source-over";
    }
    glow("#7fe9ff", 14);
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(x0, cy, 9 * dpr, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    if (g.fillText) {
      // 今の音を大きく出し、半音からのずれを言葉で添える
      const cents = Math.round((live.p - Math.round(live.p)) * 100),
        ty = Math.max(26 * dpr, Math.min(h - 26 * dpr, cy));
      const text = (value, px, dy, color) => {
        g.font = `800 ${px * dpr}px "Noto Sans JP Variable", sans-serif`;
        g.lineWidth = 5 * dpr;
        g.strokeStyle = "rgba(10,5,40,0.9)";
        g.strokeText?.(value, x0 + 18 * dpr, ty + dy * dpr);
        g.fillStyle = color;
        g.fillText(value, x0 + 18 * dpr, ty + dy * dpr);
      };
      text(kana(live.p), 28, -7, "#fff");
      text(cents > 20 ? "少し高い" : cents < -20 ? "少し低い" : "ぴったり", 13, 17, cents > 20 ? "#ff9cc9" : cents < -20 ? "#8fdcff" : MINT);
    }
  }
  return { x: (t) => x(t) / dpr, y: (p) => clampY(y(p)) / dpr, size: size / dpr, w: x0 / dpr };
}
