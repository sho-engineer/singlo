// 三すくみ。歌の色は、自動で決まる（cards.js）。敵の色は、歌えなかったときの気持ち
// 火は風に、風は水に、水は火に、よく届く。合わない色でも、歌えば勝てる差にとどめる
export const HUES = {
  fire: { song: "燃える歌", feel: "くやしさ", over: "wind" },
  wind: { song: "はずむ歌", feel: "こわさ", over: "water" },
  water: { song: "泣ける歌", feel: "さびしさ", over: "fire" },
};
export const against = (song, foe) => (!HUES[song] || !HUES[foe] ? 0 : HUES[song].over === foe ? 1 : HUES[foe].over === song ? -1 : 0);
const REACH = { 1: ["よく届く", 1.3], 0: ["", 1], "-1": ["届きにくい", 0.9] };
export const reach = (song, foe) => { const [word, power] = REACH[against(song, foe)]; return { word, power }; };
export const bestFor = (foe) => Object.keys(HUES).find((k) => HUES[k].over === foe) || null;
// 敵の気持ち。step.feel = [[色, 本音のことば, 残りの力がここまで減ると見える（0〜1）], …]。はじめの1つは、最初から見えている
export const feelOf = (step, left = 1) => { const [hue, say = null] = (step?.feel || []).findLast(([, , at = 1]) => left <= at) || [null]; return { hue, say }; };
// 物語の外の敵
export const WILD = { plain: [["water"]], guard: [["wind"]], swift: [["fire"]], wide: [["water"]], twin: [["wind"]] };
// 一覧にない歌の色を、歌っている声から決める。ゆったりした歌は「泣ける」。速い歌のうち、高低が大きく、長くのばすものは「燃える」、ほかは「はずむ」。声の大きさは見ない
export function tintOf(phrases) {
  const sum = (f) => phrases.reduce((t, p) => t + f(p), 0), sec = sum((p) => p.seconds);
  if (phrases.length < 3 || sec < 7) return null;
  const spans = phrases.map((p) => p.span).sort((a, b) => a - b), rate = sum((p) => p.notes) / sec;
  return rate < 1.95 ? "water" : spans[spans.length >> 1] >= 7 && sum((p) => (p.long ? 1 : 0)) >= phrases.length * 0.6 ? "fire" : "wind";
}
