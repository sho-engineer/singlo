// 表紙が出たあとに読むもの: ほかの画面・残りの書体・次の場面の絵
import { PAINT, art, tallScreen } from "./ui";
let P = null, going, letters;
export const loaded = () => P;
export const pages = () => (going ??= import("./pages").then((m) => (P = m), (e) => { going = null; throw e; }));
export const fonts = () => (letters ??= import("./fonts").then(() => { document.documentElement.dataset.letters = "all"; }, () => { letters = null; }));
// いま見えている絵と文字がそろうのを待つ（長くても12秒）
const shown = () => Promise.race([new Promise((r) => setTimeout(r, 12000)), Promise.all([document.fonts?.ready, ...[...document.images, ...[...document.querySelectorAll(".backdrop > i")].flatMap((e) => { const u = getComputedStyle(e).display !== "none" && /url\("(.+?)"\)/.exec(getComputedStyle(e).backgroundImage); return u ? [Object.assign(new Image(), { src: u[1] })] : []; })].map((i) => i.complete || i.loading === "lazy" || new Promise((r) => { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); }))])]);
// 画面が落ち着いてから。先のものを読むのは、いまの画面がそろったあと
export const calm = (f) => { let id, off; const go = () => { id = setTimeout(() => shown().then(() => off || f()), 250); }; if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true }); return () => { off = true; clearTimeout(id); removeEventListener("load", go); }; };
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
