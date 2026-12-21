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
