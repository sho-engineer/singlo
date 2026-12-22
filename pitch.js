// 横スクロールのピッチバー。再生位置の線より左が歌い終えた部分、右がこれから歌う音符。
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
  LAVENDER = "#b7a4ff";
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
}

// YouTube用: お手本のメロディがない曲の横スクロール。歌った音を半音ごとのバーにして左へ流す。
// 動画の上でも読めるよう、音の段（1半音ごと）と音名の目盛り、濃い縁取り、今の音の大きな表示をつける。
// 合格した音はミント、まだ判定前・外れた音は明るいラベンダー。曲のキーがわかるときはキーの音の段を明るくする。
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
export function voiceLane(canvas, { now, notes, trace, lo, hi, scale, plain }) {
  const dpr = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 2));
  const w = Math.round(canvas.clientWidth * dpr),
    h = Math.round(canvas.clientHeight * dpr);
  if (!w || !h) return;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const g = canvas.getContext("2d");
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
    g.fillStyle = n.good ? MINT : "#cdbfff";
    g.globalAlpha = n.good ? 1 : n.judged ? 0.7 : 0.95;
    if (n.good) glow(MINT, 10);
    g.fill();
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
  g.fillStyle = "rgba(255,255,255,0.85)";
  g.fillRect(x0 - dpr, 0, 2 * dpr, h);
  if (live && g.arc) {
    const cy = clampY(y(live.p));
    glow(MINT, 14);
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
}
