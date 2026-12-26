// 夜祭りの宝箱と、町の外にいるノイズ
// 宝箱: 夜祭りの「見つけっこ」。町の人が、見つけた人のために、ことばを入れて隠した。中身は決まっている（くじ引きにはしない）
// at = [場面, x, y]。note = 箱の中の手紙、by = 隠した人、coin = 夜光貨、item = 装備
import { STEPS } from "./story.js";
export const BOXES = [
  { id: "pier", at: ["pier", 1300, 852], coin: 20, note: "見つけた人へ。声は、つり糸より遠くへ、投げられる。", by: "港の漁師" },
  { id: "light", at: ["light", 520, 818], coin: 20, note: "見つけた人へ。三段目が低いのは、わざとじゃないよ。", by: "灯台守" },
  { id: "ware", at: ["ware", 720, 812], coin: 25, note: "見つけた人へ。ここで泣くと、声がよくひびく。ためした。", by: "倉庫番" },
  { id: "karaoke", at: ["karaoke", 640, 818], coin: 30, note: "見つけた人へ。一杯、おごる。……水じゃがの。", by: "カラオケ夜明け" },
  { id: "street", at: ["street", 1130, 800], coin: 20, item: "wear3", note: "見つけた人へ。大根は、大きすぎて入らなかった。", by: "八百屋" },
  { id: "plaza", at: ["plaza", 300, 860], coin: 40, note: "見つけた人へ。ことしも、見つけてくれて、ありがとう。", by: "夜祭りの係" },
  { id: "library", at: ["library", 905, 730], coin: 25, note: "見つけた人へ。本を返しそびれて、三年たちました。ごめんなさい。", by: "名なし" },
  { id: "under", at: ["under", 480, 862], coin: 30, note: "見つけた人へ。この箱を見つけたきみは、つぎのライブ、ただ。", by: "次はサビ" },
  { id: "slope", at: ["slope", 1010, 742], coin: 20, item: "charm4", note: "見つけた人へ。おなかがすいたら、うちへどうぞ。", by: "坂の上の家" },
  { id: "school", at: ["school", 180, 868], coin: 25, note: "見つけた人へ。音楽室のピアノは、ラだけ、少し低い。直さないでください。", by: "卒業生" },
  { id: "cape", at: ["cape", 1330, 862], coin: 30, note: "見つけた人へ。ここから見る町が、いちばん好きです。帰りたくなるから。", by: "旅の人" },
  { id: "beach", at: ["beach", 1330, 884], coin: 30, item: "charm5", note: "見つけた人へ。落とし物です。持ち主が来たら、返してあげて。", by: "浜のそばの家" },
];
export const boxOf = (id) => BOXES.find((b) => b.id === id);
// 町の外のノイズ。町から流れてきた、だれかの歌えなかった声。after = ほどけたあとに聞こえること
const BASE = { type: "battle", wild: true, stage: "rain" };
export const OUT = [
  { ...BASE, id: "x1", tags: ["夜", "元気"], at: ["cape", 1000, 846], enemy: "はぐれた口笛", foeArt: "noise", feel: [["water"]], theme: "遠くまで、よく通る歌", hp: 210, rec: 2, xp: 45, foe: 13, rank: 1, moves: ["ひと吹き", "聞こえないふり"], big: "返事のない夜", bg: "cape",
    after: ["いなくなった犬を呼ぶ、口笛だった。", "犬は三日めの夜に、自分で帰ってきた。……口笛だけが、まだ、さがしていたんだ。"] },
  { ...BASE, id: "x2", tags: ["走る", "元気"], at: ["cape", 1200, 760], enemy: "四回はねた石", foeArt: "foe-pair", feel: [["wind"]], theme: "あと一歩を、押してくれる歌", hp: 235, rec: 3, xp: 55, foe: 14, rank: 1, moves: ["水切り", "あと、一回"], big: "しずむ石", bg: "cape",
    after: ["石が五回はねたら、言うつもりだった。……四回だった。", "言わなかった言葉は、海の底で、まだ順番を待っている。"] },
  { ...BASE, id: "x3", tags: ["いっしょに", "元気"], at: ["cape", 1070, 690], enemy: "忘れた合言葉", foeArt: "foe-horn", feel: [["fire"]], theme: "友だちと、大声で歌いたい歌", hp: 260, rec: 4, xp: 65, foe: 16, rank: 2, moves: ["ちがう、それじゃない", "しめだし"], big: "あかない戸", bg: "cape",
    after: ["ひみつ基地の、合言葉。みんな、ちがう言葉を覚えていた。だから、だれも入れなかった。", "ほんとうは、戸は、ずっとあいていたのに。"] },
  { ...BASE, id: "x4", tags: ["大事", "思い出"], at: ["beach", 1140, 850], enemy: "ぬれた手紙", foeArt: "noise", feel: [["water"]], theme: "元気ですか、と伝えたい歌", hp: 245, rec: 3, xp: 55, foe: 15, rank: 1, moves: ["にじむ文字", "読めない宛名"], big: "とどかない便り", bg: "beach",
    after: ["びんの中の手紙。「元気ですか」のつづきが、ぬれて読めない。", "でも、返事は書ける。……元気です、って。"] },
  { ...BASE, id: "x5", tags: ["思い出", "帰り道"], at: ["beach", 820, 790], enemy: "ビー玉の音", foeArt: "foe-cymbal", feel: [["wind"]], theme: "夏のおわりに、聴きたい歌", hp: 270, rec: 5, xp: 70, foe: 17, rank: 2, moves: ["からん", "とれない約束"], big: "割れないびん", bg: "beach",
    after: ["ラムネのビー玉を、とってあげると約束した。びんを割るのが、こわくて、できなかった。", "その子はいまも、からん、と鳴ると、ふりむく。"] },
  { ...BASE, id: "x6", tags: ["元気", "いっしょに"], at: ["beach", 300, 760], enemy: "逆まわりの盆おどり", foeArt: "foe-rope", feel: [["fire"]], theme: "まちがえても、楽しい歌", hp: 300, rec: 6, xp: 80, foe: 18, rank: 2, moves: ["逆まわり", "そろわない手"], big: "ひとりの輪", bg: "beach",
    after: ["ひとりだけ、逆にまわっていた。はずかしくて、つぎの年から、行かなくなった。", "となりの子は、笑っていた。……ばかにしたんじゃない。その夜が、いちばん楽しかったから。"] },
];
// 一度ほどけた声は、もどってこない。同じ所には、名前のない小さなノイズが流れつく
const NAMELESS = { enemy: "はぐれノイズ", foeArt: "noise", theme: "いま、歌いたい歌", tags: undefined, moves: ["ざわめき", "すきま風"], big: "だれでもない声", after: ["持ち主も、題も、もうわからない声だった。", "でも、ちゃんと聴いたよ。……それで、いいんだと思う。"] };
// 姿は、物語で会ったものだけ
export const outOf = (id, save) => {
  const x = OUT.find((o) => o.id === id), done = save.won?.[id], y = { ...x, ...(done && { ...NAMELESS, xp: Math.round(x.xp * 0.6) }) }, met = STEPS.some((s) => s.foeArt === y.foeArt && save.won?.[s.id]);
  return { ...y, name: y.enemy, from: "町から流れてきた声", foeArt: met ? y.foeArt : "noise" };
};
// 戦ったあと・はなれたあとは、しばらく出てこない（ページを開いている間だけ覚える）。同じ場面のほかのノイズも、少しだけ間をおく
const resting = new Map(), GAP = 12;
export const calm = (id, sec, now = Date.now()) => { resting.set(id, now + sec * 1000); resting.set(OUT.find((x) => x.id === id).at[0], now + GAP * 1000); };
const awake = (key, now) => !(resting.get(key) > now);
// いま、その場面に出ているノイズ。一度に一体だけ。まだほどいていないものから
export const outAt = (field, won = {}, now = Date.now()) => { const l = awake(field, now) ? OUT.filter((x) => x.at[0] === field && awake(x.id, now)) : []; return (l.find((x) => !won[x.id]) || l[0])?.id || ""; };
