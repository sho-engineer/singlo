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
