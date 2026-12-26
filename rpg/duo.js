// ふたりで歌う: スマホ1台を、交代で使う。どちらが上手いかは比べず、声をつないで、いっしょに倒す
// だれの声かは、聞き分けていない。画面に出た人が歌う、というふたりの約束で進む（画面にも、そう書く）
import { nameOf } from "./hero.js";
export const FRIEND = "ともだち", JOIN = 2, BATON = 1.25; // JOIN = ふたりで歌うところ、BATON = 交代したすぐあとの声が、よく届く分
export const pairOf = (save) => [{ hero: save.hero, name: nameOf(save) }, { hero: save.hero === "hero_m" ? "hero_f" : "hero_m", name: FRIEND }];
export const label = (team, who) => (who === JOIN ? "ふたりで" : team[who].name);

// バーのある歌: フレーズごとの、歌う人。長さ（秒）をならべて渡す。短すぎる交代はさせず、さいごは、いつもふたりで
export function partsOf(secs) {
  const sum = (a) => a.reduce((t, x) => t + x, 0), total = sum(secs), who = secs.map(() => JOIN); let end = secs.length;
  for (let s = 0; end > 2 && s < Math.min(7, total * 0.3) - 0.01; ) s += secs[--end];
  const need = Math.min(7, sum(secs.slice(0, end)) * 0.42); let turn = 0, s = 0;
  for (let i = 0; i < end; i++) { who[i] = turn % 2; s += secs[i]; if (s >= need && (turn < 1 || sum(secs.slice(i + 1, end)) >= need * 0.6)) { turn++; s = 0; } }
  return who;
}
export const passesOf = (who) => who.filter((w, i) => i && w !== who[i - 1]).length;

// 自分の歌: 歌った秒を数えて、息つぎの切れ目で交代する。サビだけなら、ひとりずつ歌ってから、ふたりで。はじめから歌うなら、サビでふたりになり、また交代にもどる
export class Relay {
  constructor({ long = false } = {}) { Object.assign(this, { long, who: 0, last: 0, sang: 0, passes: 0, made: 0, fresh: false }); }
  get need() { return this.who === JOIN ? (this.long ? 16 : Infinity) : this.long ? 14 : 8; }
  get due() { return this.sang >= this.need; }
  get soon() { return this.sang >= this.need - 2.5; }
  get next() { return this.who === JOIN ? 1 - this.last : !this.long && this.passes ? JOIN : 1 - this.who; }
  sing(dt) { this.sang += dt; }
  pass(to = this.next) { if (this.who !== JOIN) this.last = this.who; this.who = to; this.sang = 0; this.passes++; this.fresh = true; return to; }
  join() { return this.long && this.who !== JOIN ? this.pass(JOIN) : null; } // サビに入った
  // 交代のあとの、はじめのフレーズ。声が続いていれば、バトンがつながる
  land(ok) { if (!this.fresh) return false; this.fresh = false; if (ok) this.made++; return ok; }
}
// 結果: ひとりずつの、いちばんよかったところ。くらべない・点数を出さない。list = [{ who, score, word }]
export const goodOf = (list) => [0, 1].map((w) => list.filter((x) => x.who === w && x.score != null).sort((a, b) => b.score - a.score)[0]?.word || null);
