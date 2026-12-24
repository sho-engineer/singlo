// 自分の声の線。歌った音が、その場で音符のバーになっていく。まっすぐ当たっている音はミント色になる
const FRAMES = 130;
export function paint(c, trace, { off = 0, hush = false } = {}) {
  if (!c) return;
  const s = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, g = c.getContext("2d");
  if (c.width !== Math.round(w * s)) c.width = Math.round(w * s);
  if (c.height !== Math.round(h * s)) c.height = Math.round(h * s);
  g.setTransform(s, 0, 0, s, 0, 0);
  g.clearRect(0, 0, w, h);
  const v = trace.filter(Number.isFinite).sort((a, b) => a - b), q = (x) => v[Math.floor((v.length - 1) * x)],
    mid = v.length ? (q(0.1) + q(0.9)) / 2 : 60, half = Math.max(6, v.length ? (q(0.98) - q(0.02)) / 2 + 2 : 6),
    y = (p) => h / 2 - ((p - mid) / half) * (h / 2 - 12), x = (i) => ((i + FRAMES - trace.length) / FRAMES) * (w - 26);
  g.strokeStyle = "rgba(255,255,255,.07)";
  g.lineWidth = 1;
  for (let p = Math.ceil(mid - half); p <= mid + half; p++) { g.beginPath(); g.moveTo(0, y(p + off)); g.lineTo(w, y(p + off)); g.stroke(); }
  // 同じ高さが続いた所を、1本のバーにする
  const size = Math.max(9, Math.min(15, h * 0.1));
  let from = 0;
  const bar = (a, b) => {
    const list = trace.slice(a, b).sort((m, n) => m - n), p = list[list.length >> 1];
    if (b - a < 3) return;
    const clean = Math.abs(p - off - Math.round(p - off)) < 0.24, now = b >= trace.length - 1, l = x(a), r = Math.max(l + size, x(b - 1) + 4);
    g.globalAlpha = 0.35 + 0.65 * Math.min(1, (b + FRAMES - trace.length) / FRAMES + 0.1);
    g.fillStyle = clean ? "#85f7dc" : "#b6a8ff";
    if (now) { g.shadowColor = g.fillStyle; g.shadowBlur = 16; }
    g.beginPath(); g.roundRect(l, y(p) - size / 2, r - l, size, size / 2); g.fill();
    g.shadowBlur = 0; g.globalAlpha = 1;
  };
  for (let i = 1; i <= trace.length; i++) {
    const a = trace[i - 1], b = trace[i], ref = trace[from];
    if (Number.isFinite(a) && Number.isFinite(b) && Math.abs(b - (trace[(from + i) >> 1] ?? ref)) < 0.75) continue;
    if (Number.isFinite(a)) bar(from, i);
    from = i;
  }
  // 実際の声の動き
  g.lineWidth = 2; g.lineCap = "round"; g.strokeStyle = hush ? "#ffd98c" : "rgba(255,246,224,.85)";
  g.beginPath();
  for (let i = 1; i < trace.length; i++) { const a = trace[i - 1], b = trace[i]; if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) > 2.5) continue; g.moveTo(x(i - 1), y(a)); g.lineTo(x(i), y(b)); }
  g.stroke();
  // いま
  const last = trace.at(-1);
  if (Number.isFinite(last)) { const k = g.createRadialGradient(w - 24, y(last), 0, w - 24, y(last), 16); k.addColorStop(0, "#fff6df"); k.addColorStop(0.35, "rgba(255,214,120,.8)"); k.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = k; g.fillRect(w - 42, y(last) - 18, 36, 36); }
}
