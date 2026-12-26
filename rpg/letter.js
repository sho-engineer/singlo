// 挑戦状: 勝った相手へのリンク。受け取った人は、町に入る前に、その相手と一度だけ戦える
// リンクに入れるのは、相手の番号だけ。送った人の名前も、歌った曲も入れない（好きな文を入れられると、いたずらに使われるため）
import { STEPS } from "./story.js";
import { OUT } from "./outside.js";
const FOES = [...STEPS.filter((s) => s.type === "battle"), ...OUT], HEAD = "d-", NAME = { b1: "忘れられた鼻歌" }; // 名前がただの「ノイズ」の相手だけ、別の呼び名で送る
export const LETTERS = FOES.map((s) => s.id);
// 戦いの番号 → 挑戦状の番号。受け取った挑戦状に勝った人も、同じ相手をまた送れる
export const letterId = (step) => { const id = String(step?.id || "").replace(HEAD, ""); return LETTERS.includes(id) ? id : null; };
export const nameIn = (id) => NAME[id] || FOES.find((s) => s.id === id).enemy;
// 住所から読む: /duel/?to=b1 。知らない番号なら null
export const letterIn = (search) => { const id = new URLSearchParams(search).get("to"); return LETTERS.includes(id) ? id : null; };
export const letterUrl = (id, site) => `${site}duel/?to=${id}&from=duel`; // from = どこから来たかの集計（zero/count.js）
// 物語の敵に勝ったあとに聞こえること [語り, ロロ]。過去は明かさず、町へ誘う。町の外のノイズは、自分の話を持っている（outside.js の after）
const TEASE = {
  b1: ["鼻歌が、ひとつ残った。とちゅうで、とぎれている。", "だれの鼻歌だろう。……凪ヶ浦へ行けば、わかるかな。"],
  b2: ["言えなかった「またね」が、ふたつ。", "だれと、だれの声だろう。……凪ヶ浦で、いっしょにさがして。"],
  b3: ["置いていかれた声が、まだ、だれかを待っている。", "むかえに、行かない？　凪ヶ浦っていう、港の町。"],
  boss: ["声が、いくつも、いくつも、こぼれてきた。", "みんな、歌いたかったんだ。……凪ヶ浦の、古いカラオケ屋で。"],
  e2b1: ["「いまだ」。言えなかった、そのひとこと。", "だれが、言えなかったんだろう。……凪ヶ浦で、待ってるよ。"],
  e2b2: ["だれにも気づかれなかった音が、ひとつ、鳴った。", "いま、きみは気づいた。……持ち主に、会いにいこう。凪ヶ浦へ。"],
  e2boss: ["入ってこなかった歌を、ずっと待っていた声。", "待っていたのは、だれだろう。……凪ヶ浦へ、おいでよ。"],
  e3b1: ["「知らない」と、言えなかった声。", "言えなかったわけが、あるんだ。……凪ヶ浦で、話すね。"],
  e3b2: ["半分だけ挙げた手。だれも、見ていなかった。", "いま、きみが見た。……持ち主は、凪ヶ浦にいるよ。"],
  e3boss: ["「口だけ、動かしていなさい」。その声が、まだ残っている。", "……そう言われた子が、いるんだ。凪ヶ浦に。"],
};
// 強さは、受け取った人のレベルに合わせる（はじめての人にも、うんと進んだ人にも、ちょうどよい）[敵の残り, 攻撃力]
const FIT = [[225, 12], [255, 15], [270, 17], [285, 20], [290, 21], [300, 23], [305, 26]];
export function duelOf(id, level = 1) {
  const x = FOES.find((s) => s.id === id), l = Math.max(1, Math.min(FIT.length, level)), [hp, foe] = FIT[l - 1]; if (!x) return null;
  return {
    type: "battle", wild: true, duel: true, id: HEAD + id, tags: x.tags, enemy: nameIn(id), from: x.wild || NAME[id] ? "町から流れてきた声" : x.from, theme: x.theme, foeArt: x.foeArt, moves: x.moves, big: x.big, stage: x.stage === "shop" ? "rain" : x.stage, bg: x.bg,
    feel: [x.feel[0]], hp, foe, rec: level, rank: Math.min(x.rank || 1, l < 3 ? 1 : l < 6 ? 2 : 3), gentle: l === 1, xp: 45, after: x.after || TEASE[id],
  };
}
