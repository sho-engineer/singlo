// 町の案内: 紙の地図。押した場所まで、すぐに行ける
import React from "react";
import { X, MapPin } from "lucide-react";
import { PLACES, FIELDS } from "./townmap";
// 地図の上の位置（左から %、上から %）と、名前を出す側。どの大きさでも名前どうしが重ならない並び（rpg/map.ui.test.js で測る）
const AT = { light: [13, 75, "r"], pier: [36, 69, "r"], ware: [7, 49, "r"], karaoke: [34, 49, "b"], dojo: [11, 32, "r"], street: [54, 56, "b"], craft: [48, 46, "t"], library: [79, 54, "t"], plaza: [64, 74, "l"], bar: [88, 75, "b"], under: [90, 37, "t"], slope: [66, 36, "t"], school: [46, 24, "l"], hall: [68, 16, "r"], cape: [5, 83, "r"], beach: [5, 62, "r"] };
const HOME = { counter: "karaoke", store: "karaoke", dojo: "dojo", hall: "hall" }; // 建物の中にいるときの、地図での場所
const BRANCH = [["karaoke", "dojo"], ["street", "craft"], ["school", "hall"]];
// 場面のつながりを、手で引いたような、ゆるい曲線にする
const pairs = Object.keys(FIELDS).filter((a) => !FIELDS[a].room).flatMap((a) => FIELDS[a].exits.map((e) => e[0]).filter((b) => a < b).map((b) => [a, b]));
const line = ([a, b], i) => { const [x, y] = AT[a], [u, v] = AT[b], k = (i % 2 ? 1 : -1) * 0.12; return `M${x} ${y}Q${(x + u) / 2 + (v - y) * k} ${(y + v) / 2 - (u - x) * k} ${u} ${v}`; };
const ROAD = pairs.map(line).join(""), PATH = BRANCH.map(line).join("");
export function TownMap({ at, goal, known, onGo, onClose }) {
  const now = HOME[at] || at, here = AT[now];
  return (
    <div className="veil" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="townmap" role="dialog" aria-label="町の案内">
        <button className="x" aria-label="閉じる" onClick={onClose}><X /></button>
        <h2>凪ヶ浦</h2>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="sea" d="M0 86C8 84 16 88 28 85C38 87 44 92 54 90C66 92 74 87 84 88C92 86 96 82 100 82V100H0Z" />
          {[88.4, 90.8].map((y, i) => <path key={y} className="wave" d={`M${4 + i * 3} ${y}q3 -1.6 6 0t6 0t6 0M${54 - i * 5} ${y + 1}q3 -1.6 6 0t6 0t6 0M${76 + i * 2} ${y - 1}q3 -1.6 6 0t6 0`} />)}
          <path className="hill" d="M22 40C28 24 36 14 48 11C62 5 76 9 83 21C88 30 92 32 98 36" />
          <path className="hill" d="M32 34C36 30 38 28 42 28M72 28C76 25 79 26 82 30" />
          <path className="road" d={ROAD} /><path className="road branch" d={PATH} />
        </svg>
        {PLACES.map((p) => { const [a, b, s] = AT[p.id], ok = known(p); return <button key={p.id} disabled={!ok} className={"spot to-" + s + (goal === p.id ? " goal" : "") + (now === p.id ? " is-here" : "")} style={{ left: a + "%", top: b + "%" }} aria-label={(ok ? p.name : "？？？") + (goal === p.id ? "　目的地" : "")} onClick={() => onGo(p)}><i aria-hidden="true" /><span>{ok ? p.name : "？？？"}</span></button>; })}
        <b className="here" role="img" style={{ left: here[0] + "%", top: here[1] + "%" }} aria-label="現在地"><MapPin size={26} /></b>
        <p className="legend" aria-hidden="true">{goal && <span><i />目的地</span>}<span><MapPin size={17} />現在地</span></p>
        <p>準備中　闘技場・ギルドホール・録音スタジオ</p>
      </section>
    </div>
  );
}
