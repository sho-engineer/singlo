// 端末の「文字の大きさ」がそのまま効く画面（AndroidのLINEの中など）で、字がボタンや絵からあふれないようにする
// Safari や Chrome では text-size-adjust で元の大きさになるので、何もしない。縦の画面は CAP 倍まで大きくし、せまい画面と低い横の画面は元の大きさにする
const CAP = 1.1, LOW = "(max-width: 350px), (orientation: landscape) and (max-height: 520px)";
// 縦でも元の大きさのままにするもの: 歌っている間の題と札と、答えを書く欄
const KEEP = /\.(cutin|vital|keepon|telop|strike|until|word input)/;
// CSSの値の中の、字の大きさの部分だけを f 倍にする。"600 19px/1.7 var(--serif)" → "600 calc((19px)*0.8)/1.7 var(--serif)"
export function scale(font, f) {
  const m = /(^|\s)((?:clamp|min|max|calc|var)\(|[\d.]+px)/.exec(font); if (!m) return font;
  const a = m.index + m[1].length; let b = a + m[2].length;
  if (m[2].endsWith("(")) for (let d = 1; d && b < font.length; b++) d += font[b] === "(" ? 1 : font[b] === ")" ? -1 : 0;
  return `${font.slice(0, a)}calc((${font.slice(a, b)})*${f})${font.slice(b)}`;
}
// 字の大きさを決めている規則を、全部集める。画面の幅（vw）で決めた題なども、元の大きさのまま
function sizes(doc) {
  const list = [], walk = (rules) => { for (const r of rules) { const s = r.style; if (s) for (const k of ["font-size", "font"]) { const v = s.getPropertyValue(k); if (v && scale(v, 1) !== v && (k === "font-size" || !s.getPropertyValue("font-size"))) list.push([s, k, v, s.getPropertyPriority(k), KEEP.test(r.selectorText) || /\dvw/.test(v)]); } if (r.cssRules) walk(r.cssRules); } };
  for (const s of doc.styleSheets) try { walk(s.cssRules); } catch { /* よその規則 */ }
  return list;
}
export function steady(win = window) {
  const d = win.document, i = d.body.appendChild(d.createElement("i")); i.className = "tzprobe"; i.textContent = "あ"; const k = i.offsetHeight / 100; i.remove();
  if (!(k > 1.02)) return k;
  const list = sizes(d), low = win.matchMedia(LOW), fit = () => { const f = (low.matches ? 1 : Math.min(k, CAP)) / k; for (const [s, p, v, imp, keep] of list) s.setProperty(p, scale(v, keep ? 1 / k : f), imp); };
  fit(); low.addEventListener("change", fit); return k;
}
