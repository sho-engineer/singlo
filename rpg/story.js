// サビどろぼう: 話の目次。台本は1話ずつ ep1.js・ep2.js…に置く。{name} は主人公の名前、{song} は最後に歌った自分の歌の題（どちらも端末の中だけ）
import ep1 from "./ep1.js";
import ep2 from "./ep2.js";
import ep3 from "./ep3.js";
export const WHO = { me: null, lolo: "ロロ", shihan: "コブシ師範", mute: "？？？", mio: "？？？", old: "常連の客", noise: "ノイズ", tape: "テープの声", riku: "陸", ai: "藍", mother: "お母さん", sensei: "先生" };
export const TITLE = "サビどろぼう";
// [題, ひとこと, 絵, 色, 話の終わりに残る一言（表紙に出す）, 次回の一言]
// いまの6話は第1章。話は、このあとも足していく（完結と書かない）
export const EPISODES = [
  ["夜明け前の店", "盗まれなかった、ひとつのサビ", ["lolo"], "#c9431f", "「ぼく、いま、だれの声で歌った？」"],
  ["高架下の8ビート", "拍の止まったドラマー、陸", ["riku"], "#d8622c", "「笑われてるの、俺たちじゃねえんだ」", "「八まで数えたら、だれか来るはずだった」"],
  ["水の底の声", "震える声を恥じる、藍", ["ai"], "#5d9fc4", "「その、となりの席だけ」", "「きみは、口だけ動かしていなさい」"],
  ["ふたつのこだま", "声の届かない双子、響と奏", ["hibiki", "kanade"], "#e5ad1c", "", "「文化祭の動画？　……あれは、見なくていい」"],
  ["灯台のロングトーン", "夢をしまった歌うたい、昇", ["noboru"], "#6d7440", "", ""],
  ["サビどろぼう", "点数の消える、ひとつの歌", ["king"], "#4a2038", "", ""],
];
const PARTS = [ep1, ep2, ep3];
export const MADE = PARTS.length; // いま遊べる話の数
export const STEPS = PARTS.flatMap((part, i) => part.map((s) => ({ ...s, ep: i + 1 })));
export const firstOf = (ep) => STEPS.findIndex((s) => s.ep === ep); // その話の最初の場面。まだない話は -1
export const lastOf = (ep) => STEPS.findLastIndex((s) => s.ep === ep);
// 手帳: 物語の中で気になったこと。答えはまだ書かない
export const CLUES = {
  clock: ["止まった時計", "町の時計は、どれも4時17分で止まっている。"],
  plug: ["抜けたコンセント", "ロロの線は、どこにもつながっていない。なのに声がする。"],
  hum: ["ロロの鼻歌", "{name}しか知らないはずの歌を、ロロは先に口ずさんだ。"],
  crest: ["朝日の紋", "師範の着物と、{name}の制服に、同じ紋がある。"],
  machine: ["布をかけた機械", "道場の隅。師範は「二度と点けん」と言った。画面のついた、古い機械。"],
  laugh: ["ノイズのことば", "「ハズシタ　ミンナ　ワラッタ」。だれの記憶だろう。"],
  clasp: ["波の留め具", "ミュートの胸元に、二本の波。どこかで見た形。"],
  tape: ["題のないテープ", "ミュートのテープには、どれも曲名がある。一本だけ、白紙だった。"],
  number: ["41.7", "三十年のノイズが、くり返していた数字。"],
  letter: ["頭の文字", "夜明けのうたには、言葉が隠してあった。書いたのは、どちらだろう。"],
  pin: ["波の髪留め", "堤防の少女の髪に、二本の波。"],
  eight: ["八つ目の音", "陸の太鼓は、八つ目で止まる。二年前から、ずっと。"],
  poster: ["色のあせたポスター", "バンドの名前は「次はサビ」。いちども、サビまで行かなかった。"],
  aiko: ["あいこ", "じゃんけんを「あいこ」から始めるくせ。だれとの、じゃんけんだったろう。"],
  kei: ["圭のゆくえ", "文化祭の夜に、町を出た。葉書は二枚。住所はない。"],
  fifth: ["五番目の人", "四時十七分、舞台にいた人。しおりの名前だけ、黒くぬられている。"],
  chorus: ["二年前の合唱", "音楽室で歌っていたのは、人ではなく、古いテープだった。"],
  mouth: ["口だけ動かして", "音無先生が、藍に言った言葉。先生も、文化祭の夜から、いない。"],
  sea: ["出なかった声の海", "旧講堂にたまった水は、出なかった声。いちばん前の席に、白い手袋。"],
  one: ["笑わなかった人", "満員の客席で、ひとりだけ。"],
};
// 前の版（第1話だけのころ）の場面の並び。保存を引きつぐのに使う
export const V1 = ["open", "q1", "down", "first", "alley", "b1", "bridge", "b2", "gate", "q2", "thief", "b3", "before", "boss", "end", "q3", "last"];
export const V3 = ["open", "q1", "down", "first", "send", "mybook", "alley", "b1", "thanks", "bridge", "b2", "gate", "q2", "thief", "b3", "before", "boss", "end", "q3", "last",
  "e2home", "e2shop", "e2under", "e2count", "e2rope", "e2b1", "e2wait", "e2store", "e2q1", "e2room", "e2q2", "e2seventeen", "e2b2", "e2once", "e2hole", "e2boss", "e2nine", "e2last",
  "e3class", "e3ai", "e3q1", "e3bath", "e3b1", "e3paper", "e3deep", "e3b2", "e3laugh", "e3q2", "e3me", "e3boss", "e3voice", "e3guess", "e3last"];
export const V2 = ["open", "q1", "down", "first", "send", "alley", "b1", "thanks", "bridge", "b2", "gate", "q2", "thief", "b3", "before", "boss", "end", "q3", "last"];
