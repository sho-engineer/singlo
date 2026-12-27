// 表紙が出たあとに読むもの: ほかの画面・残りの書体・次の場面の絵
import { useEffect, useState } from "react";
import { PAINT, tallScreen } from "./ui";
import { image, later, needed, seen } from "./queue";
let P = null, going, letters;
export const loaded = () => P;
export const pages = () => { if (!going) needed([going = import("./pages").then((m) => (P = m), (e) => { going = null; throw e; })]).catch(() => {}); return going; };
export const fonts = () => (letters ??= import("./fonts").then(() => { document.documentElement.dataset.letters = "all"; }, () => { letters = null; }));
// いま見えている絵と文字がそろうのを待つ（長くても12秒）
const shown = () => Promise.race([new Promise((r) => setTimeout(r, 12000)), Promise.all([document.fonts?.ready, ...[...document.images, ...[...document.querySelectorAll(".backdrop > i")].flatMap((e) => { const u = getComputedStyle(e).display !== "none" && /url\("(.+?)"\)/.exec(getComputedStyle(e).backgroundImage); return u ? [Object.assign(new Image(), { src: u[1] })] : []; })].map((i) => i.complete || i.loading === "lazy" || new Promise((r) => { i.addEventListener("load", r, { once: true }); i.addEventListener("error", r, { once: true }); }))])]);
// 画面が落ち着いてから。先のものを読むのは、いまの画面がそろったあと
export const calm = (f) => { let id, off; const go = () => { id = setTimeout(() => shown().then(() => off || f()), 250); }; if (document.readyState === "complete") go(); else addEventListener("load", go, { once: true }); return () => { off = true; clearTimeout(id); removeEventListener("load", go); }; };
const got = new Set(), take = (n) => { if (!n || got.has(n)) return; got.add(n); later(() => image(n)); };
const picked = (bg) => { const p = PAINT[bg]; return p && ((tallScreen() && p[1]) || p[0]); };
export const paint = (bg) => take(picked(bg));
// 第1話の前: 冒頭の戦いと、はじまりの映像で使う絵。戦いを見終えた端末では、映像の分だけ
export const night = (hero) => ["stage-shop", "foe-thirty", "sing_" + hero.slice(-1), "lolo", "spark"];
const COLD = "rpgCold";
export const fought = (done) => { try { if (done) localStorage[COLD] = "1"; return !!localStorage[COLD]; } catch { return false; } };
export const reel = (hero) => [...(fought() ? [] : [...night(hero), "kneel_" + hero.slice(-1), "power_" + hero.slice(-1)]), "bg-street", "tape", "back_" + hero.slice(-1)].forEach(take);
export const NOBODY = ["me", "tape", "sensei"]; // 絵のない人
// その場面に出てくる絵を、先に読む
export function ahead(step, hero = "hero_m") {
  if (!step) return;
  paint(step.bg);
  if (step.type === "battle") ["spark", "noise", step.foeArt, step.stage && "stage-" + step.stage, ...["sing_", "joy_"].map((x) => x + hero.slice(-1))].forEach(take);
  for (const [who, , a = {}] of step.lines || []) { for (const n of [a.show, who]) if (n && !NOBODY.includes(n)) { take(n); if (a.look) take(n + "_" + a.look); } if (a.look && who === "me") take(hero + "_" + a.look); paint(a.bg); }
}
// その場面で、はじめに見える絵（背景と、ひとりめ）
export function faces(step, hero) {
  if (!step) return [];
  const [who, , a = {}] = step.lines?.[0] || [], one = a.show || who;
  return [picked(a.bg || step.bg), ...(step.type === "battle" ? [step.stage && "stage-" + step.stage, step.foeArt] : [one === "me" ? hero : NOBODY.includes(one) ? null : one])].filter(Boolean);
}
// 絵がそろったか。そろうまで、先読みは止まる
export function useReady(names) {
  const key = names.join(), [done, setDone] = useState(null), ok = done === key || names.every(seen);
  useEffect(() => { if (ok) return; let off; needed(names.map((n) => image(n, "high"))).then(() => off || setDone(key)); return () => { off = true; }; }, [key]);
  return ok;
}
