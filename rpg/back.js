// スマホの「戻る」（Androidのボタン・画面のはしからなぞる）と、パソコンの Esc。ゲームを閉じずに、いま見えている「閉じる」「戻る」「一時停止」と同じことをする
// 進んだ先に、中身の同じ頁を3つまで積んでおき、戻るたびに1つ使う。積むのは、画面にさわった直後だけ（さわらずに積んだ頁は、ブラウザーが飛ばす）
const DEEP = 3, seen = (e) => (e.checkVisibility ? e.checkVisibility({ visibilityProperty: true }) : e.getClientRects().length > 0) && !e.disabled, last = (root, q) => [...root.querySelectorAll(q)].filter(seen).at(-1);
// いちばん手前にあるものを、1つだけ閉じる。閉じるものがなければ false
export function shut(root = document) {
  const box = [...root.querySelectorAll("dialog[open]")].at(-1);
  if (box) { if (box.dispatchEvent(new Event("cancel", { cancelable: true }))) box.close(); return true; }
  const veil = last(root, ".veil");
  if (veil) { (last(veil, "[data-back], .x") || veil).click(); return true; }
  const b = last(root, "[data-back]") || last(root, ".close, .back, .cover");
  if (!b) return false;
  b.click(); return true;
}
// 素早く二度押したとき、二度目が、開いたばかりの画面のボタンに当たらないようにする
const BOX = ".rpg, .slip, .sheet, .veil, dialog, [role=dialog]";
export function once(win = window) {
  let was = new Set(), t = -999, x = 0, y = 0;
  const f = (e) => {
    if (!e.isTrusted || !e.detail) return; // キーボードや、プログラムからの押し
    const c = e.target.closest?.(BOX), near = e.timeStamp - t < 350 && Math.hypot(e.clientX - x, e.clientY - y) < 30;
    if (near && c && !was.has(c)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
    t = e.timeStamp; x = e.clientX; y = e.clientY; was = new Set(win.document.querySelectorAll(BOX));
  };
  const typed = () => { t = -999; }; // 文字を入れたあとの押しは、二度押しではない
  win.addEventListener("click", f, true); win.addEventListener("input", typed, true); return () => { win.removeEventListener("click", f, true); win.removeEventListener("input", typed, true); };
}
// inside() = 表紙より先にいるか、otherwise() = 閉じるものがない画面で戻ったとき。やめる関数を返す
export function start({ inside, otherwise }, win = window) {
  const h = win.history; let at = h.state?.deep || 0, quiet = 0;
  const fill = () => { if (inside()) while (at < DEEP) h.pushState({ ...h.state, deep: ++at }, ""); };
  const back = () => { if (shut(win.document)) return true; if (!inside()) return false; otherwise(); return true; };
  const pop = () => {
    const was = at; at = h.state?.deep || 0;
    if (quiet) return void quiet--;
    if (at >= was || back()) return; // 「進む」では、なにもしない
    h.go(-at - 1); // 表紙で戻ったら、そのままゲームの前のページへ
    if (at) setTimeout(() => { if (at) { quiet++; h.go(-at); } }, 400); // 前のページがないとき（ホーム画面から開いたなど）は、次に戻ると閉じる
  };
  const key = (e) => { if (e.key !== "Escape" || e.isComposing || e.defaultPrevented || e.target.closest?.("input:not([type=radio], [type=checkbox], [type=range]), textarea") || !inside()) return; if (win.document.querySelector("dialog[open]")) return; e.preventDefault(); back(); };
  const touch = () => setTimeout(fill); // 押した先の画面に変わってから
  win.addEventListener("popstate", pop); win.addEventListener("keydown", key); win.addEventListener("click", touch, true);
  return () => { win.removeEventListener("popstate", pop); win.removeEventListener("keydown", key); win.removeEventListener("click", touch, true); };
}
