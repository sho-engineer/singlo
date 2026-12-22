// 出会った人: 物語のどこかまで進む（after）か、町で話す（met）と、キャラページに載る
export const CAST = [
  { id: "lolo", name: "ロロ", role: "5番ルームのマイク", text: "コンセントの抜けた、おしゃべりなマイク。", after: "open" },
  { id: "shihan", name: "コブシ師範", role: "コブシ道場の主", text: "店の地下で、サビの稽古をつけてくれる。", after: "down" },
  { id: "mute", name: "？？？", role: "サビどろぼう", text: "町じゅうのサビを盗んだ、耳をふさいだ影。", after: "thief" },
  { id: "mio", name: "？？？", role: "波の髪留めの子", text: "どこかで会った気がする。思い出せない。", after: "last" },
  { id: "riku", name: "太鼓の男", role: "高架下", text: "八まで数えると、手が止まる。", ep: 2 },
  { id: "ai", name: "三つ編みの子", role: "岸壁通り", text: "震える声を、だれにも聞かせたくない。", ep: 3 },
  { id: "hibiki", name: "配信者の兄", role: "声の大きいほう", text: "電波が止まっても、しゃべりつづける。", ep: 4 },
  { id: "kanade", name: "配信者の妹", role: "声の届かないほう", text: "兄に、言いたいことがひとつある。", ep: 4 },
  { id: "noboru", name: "ギターの男", role: "灯台", text: "ギターは、ただの荷物だと言う。", ep: 5 },
];
export const known = (c, save, flags) => (c.after ? flags.includes(c.after) : save.met.includes(c.id));
