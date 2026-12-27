// キャラクターの成長（レベル・能力値・装備）。現実の歌唱力（voice.js）とは別に持ち、互いの数字を書きかえない
// 主人公の初めの名前（自分で付けた名前があれば、そちら）
export const HERO_NAME = { hero_m: "ソラ", hero_f: "ハル" }, nameOf = (s) => s.name || HERO_NAME[s.hero] || HERO_NAME.hero_f;
export const MAX_LEVEL = 50;
export const need = (level) => 60 + (level - 1) * 45; // 次のレベルまでの経験値
export function levelOf(xp) {
  let level = 1, left = xp;
  while (level < MAX_LEVEL && left >= need(level)) left -= need(level++);
  return { level, into: left, next: level < MAX_LEVEL ? need(level) : null };
}
// 装備: slot ごとに1つ。工房で夜光貨と交換、または物語・探索で手に入る
export const ITEMS = {
  mic0: { slot: "mic", name: "5番ルームのマイク", text: "ロロが宿っている。手になじむ。", atk: 2 },
  mic1: { slot: "mic", name: "磨いた真鍮マイク", text: "音の芯がまっすぐ飛ぶ。", atk: 6, cost: 90 },
  mic2: { slot: "mic", name: "想い出の録音機", text: "五本のテープをつないで直した。", atk: 9, mag: 4, from: "町のテープを5本集める" },
  wear0: { slot: "wear", name: "学校のジャンパー", text: "胸に波と朝日の紋。", def: 2 },
  wear1: { slot: "wear", name: "夜釣りの防寒着", text: "雨の岸壁でも声が冷えない。", def: 6, cost: 80 },
  wear2: { slot: "wear", name: "道場の稽古着", text: "三段の稽古を修めた証。", def: 5, atk: 3, from: "道場で合計3段" },
  charm1: { slot: "charm", name: "のど飴の缶", text: "息が続きやすい気がする。", hp: 20, cost: 50 },
  charm2: { slot: "charm", name: "灯台のしおり", text: "だれかが歌詞の本にはさんでいた。", mag: 6, spd: 2, cost: 120 },
  wear3: { slot: "wear", name: "八百屋の前かけ", text: "丈夫で、ポケットが深い。「大根」と書いてある。", def: 4, hp: 10, from: "夜祭りの宝箱から見つける" },
  wear4: { slot: "wear", name: "夜祭りの法被", text: "見つけっこの、一等賞。背中に、波の紋。", def: 7, atk: 3, spd: 3, from: "夜祭りの宝箱をすべて開ける" },
  charm4: { slot: "charm", name: "坂の家の塩むすび", text: "冷めても、おいしい。", hp: 25, def: 2, from: "夜祭りの宝箱から見つける" },
  charm5: { slot: "charm", name: "ラムネのビー玉", text: "かざすと、月がさかさまに入る。", mag: 8, spd: 3, from: "夜祭りの宝箱から見つける" },
  charm3: { slot: "charm", name: "営業中の札", text: "ひっくり返すだけで、朝の気配。", hp: 15, atk: 4, from: "第1話クリア" },
};
export const SLOTS = { mic: "マイク", wear: "衣装", charm: "お守り" };
const KEYS = ["hp", "mp", "atk", "def", "spd", "mag"];
export const STAT = { hp: "HP", mp: "集中", atk: "攻撃力", def: "防御力", spd: "素早さ", mag: "魔力" };
export function statsOf(xp, equip = {}) {
  const { level } = levelOf(xp),
    s = { hp: 90 + level * 10, mp: 18 + level * 4, atk: 8 + level * 2, def: 6 + level * 2, spd: 6 + level, mag: 7 + level * 2 };
  for (const id of Object.values(equip)) for (const k of KEYS) s[k] += ITEMS[id]?.[k] || 0;
  return s;
}
const unit = (x) => Math.max(0, Math.min(1, x));
export const WEIGHT = { sing: 0.4, hero: 0.3, better: 0.2, gear: 0.1 };
// 戦う力（0〜1）= 実際の歌 40% + 育成 30% + 過去の自分からの改善 20% + 装備・仲間・作戦 10%
export function power({ acc, level, rec = 1, better = null, equip = {}, friends = 0 }) {
  const gear = Object.values(equip).reduce((s, id) => s + KEYS.reduce((a, k) => a + (ITEMS[id]?.[k] || 0) / (k === "hp" ? 4 : 1), 0), 0);
  const parts = {
    sing: unit(acc),
    hero: unit(0.5 + (level - rec) * 0.08), // 目安のレベルちょうどで 0.5
    better: better == null ? 0.5 : unit(better), // 記録が足りないうちは真ん中。初回でも損をしない
    gear: unit(gear / 30 + friends * 0.15),
  };
  return { parts, total: Object.entries(WEIGHT).reduce((s, [k, w]) => s + w * parts[k], 0) };
}
// 純粋な歌唱対戦: 育成・装備・改善は使わない
export const purePower = (acc) => unit(acc);
export const damageTaken = (acc, foe, def) => (acc != null && acc >= 0.6 ? 0 : Math.max(1, Math.round(foe * (1 - (acc || 0)) * (30 / (30 + def)))));
export function reward({ base, won, phrases, first }) {
  const sung = phrases.filter((p) => p.acc != null).length / (phrases.length || 1); // 声が測れなかった分は経験にならない
  const xp = Math.round(base * sung * (won ? 1 : 0.4) * (first ? 1 : 0.6));
  return { xp, coin: won ? Math.round(xp * 0.5) : 0 };
}
