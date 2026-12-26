// マイページの下書き。「保存する」を押すまでは、ゲームの続きには入れない
import { ITEMS, SLOTS, HERO_NAME, nameOf } from "./hero.js";
import { PALS, palOf } from "./pals.js";
export const drafted = (kept, d) => (d ? { ...kept, ...d, equip: { ...kept.equip, ...d.equip } } : kept);
// 見た目を変えたとき、自分で付けた名前でなければ、名前もその主人公のものにする
export const suit = (save, hero) => ({ hero, name: save.name && !Object.values(HERO_NAME).includes(save.name) ? save.name : HERO_NAME[hero] });
const LOOK = { hero_m: "黒髪", hero_f: "ポニーテール" };
// 変えた所: [何を, 前, 後]
export function changes(kept, d) {
  if (!d) return [];
  const s = tidy(kept, d), name = nameOf(s), was = palOf(null, kept), pal = palOf(null, s);
  return [kept.hero !== s.hero && ["見た目", LOOK[kept.hero], LOOK[s.hero]], nameOf(kept) !== name && ["名前", nameOf(kept), name], ...Object.entries(SLOTS).map(([k, n]) => kept.equip[k] !== s.equip[k] && [n, ITEMS[kept.equip[k]]?.name || "なし", ITEMS[s.equip[k]]?.name || "なし"]), was !== pal && ["仲間", PALS[was].name, PALS[pal].name]].filter(Boolean);
}
// しまう形にする。名前の前後の空白は取り、空なら主人公の名前にもどす
export function tidy(kept, d) { const s = drafted(kept, d); return "name" in (d || {}) ? { ...s, name: s.name.trim() || HERO_NAME[s.hero] } : s; }
export function patchOf(kept, d) { const s = tidy(kept, d), p = {}; for (const k of ["hero", "name", "pal"]) if (s[k] !== kept[k]) p[k] = s[k]; if (d?.equip) p.equip = s.equip; return p; }
