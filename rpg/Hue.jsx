// 歌の色と敵の気持ちの見た目
import React from "react";
import { Flame, Wind, Droplet, MoveRight } from "lucide-react";
import { HUES, bestFor, reach } from "./hue";
const ICON = { fire: Flame, wind: Wind, water: Droplet };
// foe = 敵の気持ちとして出すとき
export function Hue({ k, foe, only }) {
  if (!HUES[k]) return null;
  const I = ICON[k];
  return <span className={"hue " + k + (foe ? " feel" : "")}><I size={16} aria-hidden="true" />{only ? <span className="sr">{HUES[k].song}</span> : foe ? HUES[k].feel : HUES[k].song}</span>;
}
// 3つの関係
export const Hues = () => <span className="huelist">{["fire", "wind", "water"].map((k) => <span key={k}><Hue k={k} /><MoveRight size={18} aria-label="が、よく届くのは" /><Hue k={HUES[k].over} foe /></span>)}</span>;
// 曲えらびの、敵の気持ち。mask = 見せかけかもしれない、mix = 三つがまざっている
export function Heart({ step, hue, seen }) {
  if (!hue) return null;
  if (step.mix) return <p className="foefeel"><Hue k="fire" foe /><Hue k="wind" foe /><Hue k="water" foe /><span>どの歌も、どこかで届く</span></p>;
  if (step.mask && !seen) return <p className="foefeel"><Hue k={hue} foe /><b aria-hidden="true">？</b><span>ほんとうの気持ちは、まだ見えない</span></p>;
  return <p className="foefeel"><Hue k={hue} foe /><span>{HUES[bestFor(hue)].song}が、よく届く</span></p>;
}
// 戦いの途中で、本音が見えた
export const Truth = ({ feel }) => <div className="keepon truth" role="status"><small>ほんとうの気持ちは</small><b>「{feel.say}」</b><Hue k={feel.hue} foe /></div>;
export { reach };
