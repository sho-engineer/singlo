// 出会った人: 物語のどこかまで進む（after）か、町で話す（met）と、マイページに載る。alias = 名前を知る前の呼び名
export const CAST = [
  { id: "lolo", name: "ロロ", role: "5番ルームのマイク", text: "コンセントの抜けた、おしゃべりなマイク。", after: "open" },
  { id: "shihan", name: "コブシ師範", role: "コブシ道場の主", text: "店の地下で、サビの稽古をつけてくれる。", after: "down" },
  { id: "old", name: "常連の客", role: "カウンターの、いつもの席", text: "注文のかわりに、指で台を叩く。トーン、トン、トン、トーン。", after: "open" },
  { id: "mute", name: "？？？", role: "サビどろぼう", text: "町じゅうのサビを盗んだ、耳をふさいだ影。", after: "thief" },
  { id: "mio", name: "？？？", role: "波の髪留めの子", text: "どこかで会った気がする。思い出せない。", after: "last" },
  { id: "mother", name: "お母さん", role: "毎朝の、お弁当", text: "箸を、いつも二膳入れてしまう。どうしてかは、わからない。", after: "e2home", ep: 2 },
  { id: "riku", name: "陸", alias: "太鼓の男", role: "高架下の太鼓打ち", text: "八つ数えて、だれかが入ってくるのを待っている。", before: "八まで数えると、手が止まる。", after: "e2under", ep: 2 },
  { id: "ai", name: "藍", alias: "三つ編みの子", role: "たったひとりの合唱部", text: "ろうそくみたいに、ふるえる声。よく届く。", before: "震える声を、だれにも聞かせたくない。", after: "e3bath", ep: 3 },
  { id: "hibiki", alias: "配信者の兄", role: "声の大きいほう", before: "電波が止まっても、しゃべりつづける。", ep: 4 },
  { id: "kanade", alias: "配信者の妹", role: "声の届かないほう", before: "兄に、言いたいことがひとつある。", ep: 4 },
  { id: "noboru", alias: "ギターの男", role: "灯台", before: "ギターは、ただの荷物だと言う。", ep: 5 },
];
// 載せる内容。まだ会っていなければ null
export function known(c, save, flags) {
  if (c.after && flags.includes(c.after)) return { name: c.name, role: c.role, text: c.text };
  return c.before && save.met.includes(c.id) ? { name: c.alias, role: c.role, text: c.before } : null;
}
export const callOf = (id, flags) => { const c = CAST.find((x) => x.id === id); return c.after && flags.includes(c.after) ? c.name : c.alias || c.name; };

// ── アンコール ─────────────────────
// 聴きに来る人: [絵, いつから, 名前, 来たとき, 歌い終わりのひとこと]。しぐさも言葉も、その人の暮らしから出ている
export const GUESTS = [
  ["old", "open", "常連の客", "常連の客が、足を止めた", "サビの前で、俺まで息を止めちまった。……いい夜だ。"],
  ["shihan", "down", "師範", "師範が、戸を開けて出てきた", "届いたぞ。……戸は、開けておく。"],
  ["mother", "e2home", "お母さん", "お母さんが、買い物かごを置いた", "いい歌ね。……拍手を、二人ぶん、しそうになったの。どうしてかしら。"],
  ["riku", "e2under", "陸", "陸が、ばちを置いた", "八つ数えるの、忘れてた。……ずっと、歌があったから。"],
  ["ai", "e3bath", "藍", "藍が、となりに立った", "いっしょに、口が動いてました。……声も、すこし。"],
];
const FIRST = { 1: "old", 2: "riku", 3: "ai" }; // その話でいちばん近くにいた人が、先に来る
export const guestsOf = (flags, ep) => GUESTS.filter((g) => flags.includes(g[1])).sort((a, b) => (b[0] === FIRST[ep]) - (a[0] === FIRST[ep]));
export const comers = (voice, n) => (voice < 2.5 ? 0 : Math.min(n, 1 + (voice - 2.5) / 6)); // 声が入っていた秒 → 何人目まで来たか
