// 回線が切れて読めなかった絵を、つながったあとに、もう一度読む
const dead = (i) => i.complete && !i.naturalWidth && i.getAttribute("src");
export function mend(root = document) {
  for (const i of root.querySelectorAll(".rpg img")) if (dead(i)) { const u = i.getAttribute("src"); i.removeAttribute("src"); i.src = u; }
  for (const e of root.querySelectorAll(".rpg .backdrop > i")) { const b = e.style.backgroundImage, u = /url\("?(.+?)"?\)/.exec(b)?.[1]; if (!u) continue; const t = new Image(); t.onload = () => { if (e.style.backgroundImage !== b) return; e.style.backgroundImage = "none"; getComputedStyle(e).backgroundImage; e.style.backgroundImage = b; }; t.src = u; }
}
// 絵を1枚読みそこねたら、少し待って3回まで。圏外から戻ったら、すぐに。tell(true/false) = 回線が切れた／戻った
export function start(tell, win = window) {
  let n = 0, id = 0;
  const lost = (e) => { if (e.target.tagName !== "IMG" || !e.target.closest(".rpg") || id || n >= 3 || !win.navigator.onLine) return; id = setTimeout(() => { id = 0; mend(win.document); }, [2000, 6000, 15000][n++]); }, on = () => { n = 0; mend(win.document); tell(false); }, off = () => tell(true);
  win.addEventListener("error", lost, true); win.addEventListener("online", on); win.addEventListener("offline", off);
  return () => { clearTimeout(id); win.removeEventListener("error", lost, true); win.removeEventListener("online", on); win.removeEventListener("offline", off); };
}
