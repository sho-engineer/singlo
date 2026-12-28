// 進み具合の保存（この端末の中だけ）。前の版の保存も、今の場面の並びに合わせて引きつぐ
import { STEPS, V1, V2, V3, firstOf } from "./story.js";
import { beltOf } from "./core.js";
export const EMPTY = { v: 4, name: "", hero: "hero_m", at: 0, best: 0, clues: [], stars: {}, damage: {}, help: {}, won: {}, xp: 0, coin: 0, items: ["mic0", "wear0"], equip: { mic: "mic0", wear: "wear0" }, tapes: [], foes: [], log: [], open: [], met: [], learned: [], guess: {}, fav: null, last: null, voice: null, where: [], errands: {}, pal: "lolo", boxes: [], asked: 0, belt: 0 }; // asked = アンケートに答えた時（0 はまだ）、belt = 審査に合格した帯
export function upgrade(old) {
  const s = { ...EMPTY, ...old };
  // こわれた値は、はじめの値にもどす（形がちがうと、画面が止まるため）
  for (const k in EMPTY) if (EMPTY[k] !== null && (s[k] === null || typeof s[k] !== typeof EMPTY[k] || Array.isArray(s[k]) !== Array.isArray(EMPTY[k]) || (typeof s[k] === "number" && !Number.isFinite(s[k])))) s[k] = EMPTY[k];
  if (old.at != null && old.v !== 4) {
    const order = old.v === 3 ? V3 : old.v ? V2 : V1, over = old.best >= order.length, end = old.v === 3 ? STEPS.length : firstOf(2), now = (i) => Math.max(0, STEPS.findIndex((x) => x.id === order[i]));
    s.best = over ? end : now(old.best);
    s.at = over && old.v !== 3 ? s.best : Math.min(s.best, now(old.at));
    if (old.v !== 3) s.damage = {}; // 敵の残りは、点数から割合に変わった
  }
  s.v = 4; s.best = Math.max(0, Math.min(STEPS.length, Math.floor(s.best))); s.at = Math.floor(s.at); if (!["hero_m", "hero_f"].includes(s.hero)) s.hero = EMPTY.hero;
  // 帯: 審査ができる前から遊んでいる人は、そのときの段数の帯をそのまま持つ
  { const most = beltOf(s.stars).i; s.belt = old.belt == null ? most : Math.max(0, Math.min(most, Math.floor(s.belt))); }
  // 新しい話が増えていたら、その頭から
  if (STEPS[s.best] && s.at === s.best - 1 && STEPS[s.best].ep !== STEPS[s.at].ep) s.at = s.best;
  s.at = Math.max(0, Math.min(STEPS.length - 1, s.at));
  return s;
}
let seen = ""; // このタブが最後に読み書きした中身
export function load() { try { seen = localStorage.rpg || ""; return upgrade(JSON.parse(seen || "{}")); } catch { return { ...EMPTY }; } }
export function store(s) { try { localStorage.rpg = seen = JSON.stringify(s); } catch { /* 保存できない端末でも、続きは遊べる */ } }
// ほかのタブで進んだとき（別のタブの古い続きで、上書きしないため）
export function moved() { try { return (localStorage.rpg || "") !== seen; } catch { return false; } }
// 町の進みの数: 第1話 0〜4、第2話 10〜13、第3話 20〜23（十の位が話、一の位が取り戻したサビ）
export function progress(s) {
  const at = Math.min(s.best, STEPS.length - 1), ep = STEPS[at].ep;
  return (ep - 1) * 10 + STEPS.filter((x, i) => x.ep === ep && x.type === "battle" && (i < s.best || s.won[x.id])).length;
}
