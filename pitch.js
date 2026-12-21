// Fixed 8-beat phrase, one capsule per target. No connection between samples.
const cache = new WeakMap();
function layout(s) {
  if (!cache.has(s)) {
    const pitches = s.notes.map((n) => n.p);
    cache.set(s, {
      lo: Math.min(...pitches) - 2,
      hi: Math.max(...pitches) + 2,
      lines: s.lines.map((_, i) => s.notes.filter((n) => n.i === i)),
    });
  }
  return cache.get(s);
}
export function pitchBoard(canvas, s, pos, hits, plain) {
  const scale = Math.min(2, Math.max(1, globalThis.devicePixelRatio || 2));
  const w = Math.round(canvas.clientWidth * scale),
    h = Math.round(canvas.clientHeight * scale);
  if (!w || !h) return;
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const g = canvas.getContext("2d");
  g.clearRect(0, 0, w, h);
  const page = Math.max(
    0,
    Math.min(s.lines.length - 1, Math.floor((pos - 4) / 8)),
  );
  const { lo, hi, lines } = layout(s);
  const start = 4 + page * 8,
    phrase = lines[page];
  const x = (t) => w * (0.025 + (0.95 * (t - start)) / 8),
    step = h / (hi - lo + 1),
    y = (p) => step * (hi - p + 0.5);
  const size = Math.min(15 * scale, step * 0.86),
    gap = Math.min(10, w * 0.01);
  function box(left, top, width, height, color, r = 5) {
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(left, top, width, height, r);
    g.fill();
  }
  box(0, 0, w, h, "#080b24a0", 22);
  for (let p = lo; p <= hi; p++) box(0, y(p), w, 1.5, "#ffffff18");
  for (let i = 0; i <= 8; i++)
    box(x(start + i), 0, 2, h, i % 4 ? "#ffffff17" : "#ffffff42");
  for (const n of phrase) {
    let l = x(n.t) + gap / 2,
      r = x(n.t + n.len) - gap / 2,
      top = y(n.p) - size / 2;
    let active = pos >= n.t && pos < n.t + n.len;
    box(
      l,
      top,
      r - l,
      size,
      active ? "#fbfdff" : pos >= n.t + n.len ? "#606a86" : "#b9b8eb",
    );
    if (active) box(l, top, r - l, 3, "#72eaff");
    for (const sample of hits.get(n) || []) {
      const a = Math.max(l, x(sample.t) - 1),
        b = Math.min(r, x(sample.t + sample.duration) + 1, x(pos));
      if (b <= a) continue;
      if (sample.hit) {
        g.shadowColor = "#ffd445";
        g.shadowBlur = plain || !active || b < x(pos) - 4 ? 0 : 7 * scale;
        box(a, top, b - a, size, "#ffd34f", 1);
        g.shadowBlur = 0;
      } else {
        const v = Math.max(8, Math.min(h - 8, y(n.p + sample.error / 100)));
        box(a, v - 4, b - a, 8, sample.error > 0 ? "#ff749c" : "#50ccff", 2);
      }
    }
  }
  if (pos < start || pos > start + 8) return;
  const cursor = x(pos);
  g.shadowColor = "#41ecff";
  g.shadowBlur = plain ? 0 : 14;
  box(cursor - 2, 0, 4, h, "#efffff");
  g.shadowBlur = 0;
  const n = phrase.find((n) => pos >= n.t && pos < n.t + n.len),
    sample = hits.get(n)?.at(-1);
  if (!sample || pos - sample.t > sample.duration * 1.6) return;
  const cy = y(n.p);
  if (!sample.hit) {
    g.font = "bold 28px sans-serif";
    g.fillStyle = sample.error > 0 ? "#ff749c" : "#50ccff";
    g.fillText(sample.error > 0 ? "↑" : "↓", cursor + 6, cy + 10);
  } else if (!plain) {
    for (let i = 0; i < 6; i++) {
      let f = (pos * 2 + i / 6) % 1;
      const dx = cursor - 45 * f,
        dy = cy + (i % 2 ? 1 : -1) * f * step * 1.7;
      g.globalAlpha = 1 - f;
      box(dx - 2, dy - 7, 4, 14, "#ffed91");
      box(dx - 7, dy - 2, 14, 4, "#fff");
    }
    g.globalAlpha = 1;
  }
}
