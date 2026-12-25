// 町の案内: 紙の地図。押した場所まで、すぐに行ける
import React from "react";
import { X, MapPin } from "lucide-react";
import { PLACES } from "./townmap";
import { segment } from "./street";
// 地図の上の位置（左から %、上から %）と、名前を出す側
const AT = { light: [8, 80, "r"], pier: [21, 70, "r"], ware: [8, 58, "r"], karaoke: [28, 51, "t"], dojo: [45, 60, "r"], craft: [57, 50, "t"], street: [68, 66, "b"], library: [82, 57, "t"], plaza: [91, 71, "b"], bar: [72, 81, "b"], under: [44, 82, "r"], school: [33, 30, "l"], hall: [58, 21, "r"] };
const ROAD = "M8 80C14 78 18 74 21 70C17 65 11 63 8 58C13 53 21 50 28 51C35 53 39 60 45 60C51 59 52 51 57 50C63 52 62 65 68 66C74 65 76 57 82 57C90 58 93 64 91 71C87 80 80 80 72 81C62 84 53 84 44 82C31 78 36 62 34 52C32 44 28 38 33 30C40 24 50 24 58 21";
export function TownMap({ x, goal, known, onGo, onClose }) {
  const now = PLACES[segment(x).i].id, here = AT[now];
  return (
    <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="townmap" role="dialog" aria-label="町の案内">
        <button className="x" aria-label="閉じる" onClick={onClose}><X /></button>
        <h2>凪ヶ浦</h2>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="sea" d="M0 86C8 84 16 88 28 85C38 87 44 92 54 90C66 92 74 87 84 88C92 86 96 82 100 82V100H0Z" />
          {[88.4, 90.8].map((y, i) => <path key={y} className="wave" d={`M${4 + i * 3} ${y}q3 -1.6 6 0t6 0t6 0M${54 - i * 5} ${y + 1}q3 -1.6 6 0t6 0t6 0M${76 + i * 2} ${y - 1}q3 -1.6 6 0t6 0`} />)}
          <path className="hill" d="M8 46C16 28 24 18 38 14C54 6 70 12 78 24C84 34 92 38 98 46" />
          <path className="hill" d="M22 40C28 32 30 30 36 28M60 32C66 28 72 30 76 36" />
          <path className="road" d={ROAD} />
        </svg>
        {PLACES.map((p) => { const [a, b, s] = AT[p.id], ok = known(p); return <button key={p.id} disabled={!ok} className={"spot to-" + s + (goal === p.id ? " goal" : "") + (now === p.id ? " is-here" : "")} style={{ left: a + "%", top: b + "%" }} onClick={() => onGo(p)}><i aria-hidden="true" /><span>{ok ? p.name : "？？？"}{goal === p.id && <small>目的地</small>}</span></button>; })}
        <b className="here" role="img" style={{ left: here[0] + "%", top: here[1] + "%" }} aria-label="いまいる所"><MapPin size={26} /></b>
        <p>これから開く場所　闘技場・ギルドホール・録音スタジオ</p>
      </section>
    </div>
  );
}
