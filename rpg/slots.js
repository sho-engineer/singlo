// 自分で残すセーブ（3つまで、この端末の中）。ふだんの進み具合は、これとは別に、いつも自動で残る（save.js）
import { STEPS } from "./story.js";
import { upgrade } from "./save.js";
import { levelOf, nameOf } from "./hero.js";
const KEY = "rpgSlots", N = 3, MINE = ["log", "open", "voice", "asked"]; // MINE = 本人の歌の記録など。前のセーブに戻しても、消さない
export function slots() {
  let a; try { a = JSON.parse(localStorage[KEY] || "[]"); } catch { a = null; }
  return Array.from({ length: N }, (_, i) => { const x = Array.isArray(a) ? a[i] : null; return x && x.s && typeof x.s === "object" && Number.isFinite(x.t) ? x : null; });
}
// 残せたら true（残せない端末では false）
export function keep(i, save, now = Date.now()) {
  const all = slots(), s = { ...save }; for (const k of [...MINE, "flags"]) delete s[k];
  all[i] = { t: now, s };
  try { localStorage[KEY] = JSON.stringify(all); return !!slots()[i]; } catch { return false; }
}
// i 番の所まで戻した進み具合
export function bring(i, now) { const x = slots()[i]; if (!x) return null; const s = upgrade({ ...x.s, v: x.s.v ?? 4 }); for (const k of MINE) if (now[k] !== undefined) s[k] = now[k]; return s; }
// はじめにすすめる場所: 空いている所。なければ、いちばん新しいもの
export const handy = (all = slots()) => { const i = all.findIndex((x) => !x); return i >= 0 ? i : all.reduce((a, x, k) => (x.t > all[a].t ? k : a), 0); };
export const aim = (s) => s.go || { puzzle: `謎「${s.name}」を解く`, battle: `${s.enemy}と戦う` }[s.type] || s.name; // 次にすること
export function told(save) { const over = save.best >= STEPS.length, s = STEPS[Math.max(0, Math.min(save.at || 0, STEPS.length - 1))]; return { where: over ? `第${s.ep}話まで完了` : `第${s.ep}話　${aim(s)}`, who: `${nameOf(save)}　Lv.${levelOf(save.xp || 0).level}` }; }
export const when = (t) => { const d = new Date(t); return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };
