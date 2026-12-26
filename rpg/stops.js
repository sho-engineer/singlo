// 集計の数から「どの場面で止まったか」を出す。止まった = その場面まで来て、まだ終えていない端末の数
import { STEPS, MADE, firstOf, lastOf } from "./story.js";
export function stops(v) {
  let came = v("start");
  return STEPS.map((s, i) => {
    const did = v("did:" + s.id), c = Math.max(came, did), stop = c - did, at = [];
    let left = c;
    const cut = (name, n) => { n = Math.max(did, Math.min(left, n)); if (left > n) at.push([name, left - n]); left = n; };
    if (i === firstOf(2)) cut("アンケートの前", v("poll"));
    if (s.place) cut("町を歩く途中", v("in:" + s.id));
    if (s.type === "battle") cut("曲えらび", v("try:" + s.id));
    if (at.length || s.type === "battle") cut(s.type === "battle" ? "戦いの途中" : "場面の途中", did);
    came = did;
    return { ...s, came: c, did, stop, at };
  });
}
export const clears = (v) => Array.from({ length: MADE }, (_, i) => v("did:" + STEPS[lastOf(i + 1)].id));
// 止まった人の多い順。来た人が few 人より少ない場面は、まだ決めつけない
export const worst = (rows, few = 5) => rows.filter((r) => r.stop > 0 && r.came >= few).sort((a, b) => b.stop - a.stop || b.stop / b.came - a.stop / a.came).slice(0, 3);
