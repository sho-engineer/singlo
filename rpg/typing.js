// 文字を打つとき、キーボードの分だけ画面そのものが低くなる端末（AndroidのLINEの中など）では、縦の画面が「横長」と見なされて、並びが急に変わる
// そこで、入力欄を押したときの並びを覚えておき、キーボードが出ている間は、そのままにする。打っている欄は、いつも見える所へ
const FIELD = "input:not([type=radio], [type=checkbox], [type=range], [type=button]), textarea", TALL = /height|orientation|aspect/;
export function typing(win = window) {
  const d = win.document; let snap = null, held = null; // snap = 押したときの大きさと、当てはまっていた規則、held = 止めてある規則の、元の条件
  const field = () => (d.activeElement?.matches?.(FIELD) ? d.activeElement : null);
  const take = () => { const list = [], walk = (rules) => { for (const r of rules) { if (r.media && TALL.test(r.media.mediaText)) list.push([r.media, r.media.mediaText, win.matchMedia(r.media.mediaText).matches]); if (r.cssRules) walk(r.cssRules); } }; for (const s of d.styleSheets) try { walk(s.cssRules); } catch { /* よその規則 */ } snap = { w: win.innerWidth, h: win.innerHeight, list }; };
  const hold = () => { if (held) return; held = snap.list; d.documentElement.dataset.typing = ""; for (const [m, , on] of held) m.mediaText = on ? "all" : "not all"; }, free = () => { if (!held) return; for (const [m, was] of held) m.mediaText = was; held = null; delete d.documentElement.dataset.typing; };
  const size = () => {
    const e = field();
    if (snap && win.innerWidth === snap.w && win.innerHeight < snap.h - 120 && (e || held)) hold(); else free();
    if (e && held) win.requestAnimationFrame(() => e.scrollIntoView({ block: "center" }));
  };
  const into = () => { if (field() && !held) take(); }, out = () => setTimeout(() => { if (field()) return; if (win.innerHeight >= (snap?.h || 0) - 120) snap = null; free(); }, 700); // 欄から出たあと、キーボードがしまわれるのを待つ
  d.addEventListener("focusin", into); d.addEventListener("focusout", out); win.addEventListener("resize", size);
  return () => { free(); d.removeEventListener("focusin", into); d.removeEventListener("focusout", out); win.removeEventListener("resize", size); };
}
