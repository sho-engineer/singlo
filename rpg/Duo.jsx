// ふたりで歌うときの部品: 人数をえらぶ・いま、だれの番か・結果
import React from "react";
import { Users } from "lucide-react";
import { JOIN, label } from "./duo";
import { Face } from "./ui";

export const DuoPick = ({ on, onPick }) => <div className="levels duopick" role="group" aria-label="歌う人数">
  <button type="button" aria-pressed={!on} onClick={() => onPick(false)}>ひとりで</button>
  <button type="button" aria-pressed={on} onClick={() => onPick(true)}>ふたりで<small>1台を交代で使う</small></button>
</div>;
export const DuoTip = ({ long }) => <p className="tip duotip"><Users size={20} aria-hidden="true" /><span><span className="nb">名前が出た人が歌います。</span><span className="nb also">{long ? "サビはふたりで歌います。" : "最後はふたりで歌います。"}</span></span></p>;
// 歌うところの、すぐ上。いまの人は大きく、つぎの人は小さく
export const Turn = ({ team, who = 0, next = null, soon }) => <p className={"turn t" + who + (soon ? " soon" : "")} role="status">
  <b key={who}>{(who === JOIN ? [0, 1] : [who]).map((i) => <Face key={i} hero={team[i].hero} />)}{who === JOIN ? "ふたりで" : label(team, who) + "の番"}</b>
  {next != null && <small><i>{soon ? "もうすぐ" : "次は"}　</i>{label(team, next)}</small>}
</p>;
// 結果。くらべず、ひとりずつの、いちばんよかったところを出す
export const PairUp = ({ d }) => <ul className="pairup">{d.team.map((x, i) => <li key={i}><Face hero={x.hero} /><span><small>{x.name}</small>{d.good[i] || "隣で支えた"}</span></li>)}</ul>;
