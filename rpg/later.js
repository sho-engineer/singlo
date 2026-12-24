// 表紙が出たあとに読むもの: ほかの画面・残りの書体・次の場面の絵
import { PAINT, art, tallScreen } from "./ui";
let P = null, going, letters;
export const loaded = () => P;
export const pages = () => (going ??= import("./pages").then((m) => (P = m), (e) => { going = null; throw e; }));
export const fonts = () => (letters ??= import("./fonts").then(() => { document.documentElement.dataset.letters = "all"; }, () => { letters = null; }));
// 画面が落ち着いてから
export const calm = (f) => { let id; const go = () => { id = setTimeout(f, 250); }; if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true }); return () => { clearTimeout(id); removeEventListener("load", go); }; };
const got = new Set(), take = (n) => { if (!n || got.has(n)) return; got.add(n); new Image().src = art(n); };
export const paint = (bg) => { const p = PAINT[bg]; if (p) take((tallScreen() && p[1]) || p[0]); };
export const NOBODY = ["me", "tape", "sensei"]; // 絵のない人
// その場面に出てくる絵を、先に読む
export function ahead(step, hero = "hero_m") {
  if (!step) return;
  paint(step.bg);
  if (step.type === "battle") ["spark", "noise", step.foeArt, step.stage && "stage-" + step.stage, ...["sing_", "joy_"].map((x) => x + hero.slice(-1))].forEach(take);
  for (const [who, , a = {}] of step.lines || []) { for (const n of [a.show, who]) if (n && !NOBODY.includes(n)) take(n); paint(a.bg); }
}
