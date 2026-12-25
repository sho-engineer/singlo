// 仲間をえらぶ。物語の戦いでは、だれがとなりにいるかは、物語が決める
import React from "react";
import { PALS, joined, palOf, palsOf } from "./pals";
import { art } from "./ui";

export function Pals({ save, onPal, title }) {
  const list = palsOf(save), now = palOf(null, save);
  if (list.length < 2) return null;
  return <>{title && <h3 className="palshead">{title}</h3>}<div className="pals" role="group" aria-label="となりで戦う仲間">{list.map((id) => <button type="button" key={id} aria-pressed={now === id} onClick={() => onPal(id)}><img src={art("t/" + id)} alt="" className={id} /><span><b>{PALS[id].name}</b><small>{PALS[id].does}</small></span></button>)}</div></>;
}
// 話の結びで: この話で仲間になった人
export const Joined = ({ ep }) => { const id = joined(ep); return id && <p className="joined"><img src={art("t/" + id)} alt="" className={id} /><span><b>{PALS[id].name}が、仲間になった</b><small>好きな曲の戦いで、となりに立つ</small></span></p>; };
