// 戦いの数字の札（「クリティカル 162」など）を、敵の名前・HP・帯の文字・ボタンに重ねない
// 画面の大きさごとに位置を決めておくのではなく、札が出るたびに、いま出ている文字を見て、いちばん近い空きへよける。空きが足りなければ、字を小さくし、それでも入らなければ一行にする
const MOVE = ".enemy > .strike, .enemy > .chain", WALL = ".foe, .hp, .keepon, .telop, .until, .pause, .close, .vital", SIZES = [1, 0.88, 0.76, 0.66, 0.56];
const shown = (e) => (e.checkVisibility ? e.checkVisibility({ visibilityProperty: true }) : e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden");
// 文字の箱（1行ずつ）。ボタンとHPの線は、そのものの箱
const boxes = (e) => {
  if (e.matches(".close, .pause, .hp")) return [e.getBoundingClientRect()];
  const o = [], w = document.createTreeWalker(e, 4), g = document.createRange();
  while (w.nextNode()) { if (!w.currentNode.data.replace(/\u200b/g, "").trim()) continue; g.selectNodeContents(w.currentNode); for (const q of g.getClientRects()) if (q.width > 2) o.push(q); }
  return o;
};
// 札 s（箱の列）を dy だけ動かしたとき、壁に当たらず、絵の中に収まるか。gap は、帯が弾んで出てくるぶんの余裕
export const clear = (s, walls, stage, dy, gap = 0) => s.every((a) => a.top + dy >= stage.top + 3 + gap && a.bottom + dy <= stage.bottom - 2 && walls.every((b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) < 3 || a.bottom + dy + 2 + gap <= b.top || a.top + dy - 6 >= b.bottom));
export function place(s, walls, stage) { for (const gap of [7, 0]) for (let d = 0; d < stage.bottom - stage.top; d += 2) for (const dy of d ? [-d, d] : [0]) if (clear(s, walls, stage, dy, gap)) return dy; return null; }
function settle(m, walls, fresh) {
  m.style.top = m.style.bottom = m.style.left = m.style.right = m.style.fontSize = m.style.visibility = ""; m.classList.remove("flat"); if (!shown(m)) return;
  const stage = m.parentElement.getBoundingClientRect(), base = parseFloat(getComputedStyle(m).fontSize);
  for (const [k, flat] of [...SIZES.map((k) => [k, false]), ...SIZES.map((k) => [k, true])]) {
    m.classList.toggle("flat", flat && m.matches(".strike")); m.style.fontSize = k < 1 ? `${(base * k).toFixed(1)}px` : "";
    const s = boxes(m); if (!s.length) return;
    const l = Math.min(...s.map((x) => x.left)), r = Math.max(...s.map((x) => x.right)), dx = l < stage.left + 5 ? stage.left + 5 - l : r > stage.right - 5 ? Math.max(stage.right - 5 - r, stage.left + 5 - l) : 0;
    const t = dx ? s.map((x) => ({ left: x.left + dx, right: x.right + dx, top: x.top, bottom: x.bottom })) : s, dy = place(t, walls, stage);
    if (dy === null) continue;
    if (fresh && (dy || dx || k < 1 || flat)) m.style.animationName = "strike-calm"; // よけた札は、大きく弾ませない（弾んだ一瞬に、となりへ重なる）
    const c = getComputedStyle(m), top = parseFloat(c.top), left = parseFloat(c.left), right = parseFloat(c.right);
    if (dy) { m.style.top = `${top + dy}px`; m.style.bottom = "auto"; } if (dx) { m.style.left = `${left + dx}px`; m.style.right = `${right - dx}px`; }
    return;
  }
  m.style.visibility = "hidden"; // どうしても入らないときは、読む文字のほうを残す（減ったHPは線で分かる）
}
function run(fresh = []) {
  const l = [...document.querySelectorAll(MOVE)]; if (!l.length) return;
  for (const e of fresh) e.style.animation = "none"; // 出たばかりのものは、動きだす前の、落ちつく先で測る
  for (const m of l.sort((a, b) => b.matches(".strike") - a.matches(".strike"))) {
    const root = m.closest(".rpg"); if (root) settle(m, [...root.querySelectorAll(m.matches(".chain") ? WALL + ", .strike" : WALL)].filter((e) => !e.contains(m) && shown(e)).flatMap(boxes), fresh.includes(m));
  }
  for (const e of fresh) { const n = e.style.animationName; e.style.animation = ""; if (n !== "none") e.style.animationName = n; }
}
export function start(root = document.body) {
  new MutationObserver((l) => {
    const f = []; for (const r of l) for (const n of r.addedNodes) if (n.nodeType === 1) { if (n.matches(`${MOVE}, ${WALL}`)) f.push(n); }
    if (f.length) run(f);
  }).observe(root, { childList: true, subtree: true });
  addEventListener("resize", () => run());
}
