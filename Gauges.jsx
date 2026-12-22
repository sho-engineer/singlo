// バーの下に置く、加点テクニックの回数と感性メーター
import React from "react";
import { NAMES } from "./technique";
import { TECHS, GRADES } from "./phrase";
import { TECH_PATH, TECH_COLOR, GRADE_COLOR } from "./fx";

export function TechRow({ counts, hot = {}, sense, surge }) {
  return (
    <div className="tech-row">
      {TECHS.map((k) => (
        <div key={k} data-tech={k} className={"tech-cell" + (hot[k] ? " hot" : "")} style={{ "--c": TECH_COLOR[k] }} aria-label={NAMES[k] + counts[k] + "回"}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={TECH_PATH[k]} />
          </svg>
          <span>{NAMES[k]}</span>
          <b key={counts[k]}>{counts[k]}</b>
        </div>
      ))}
      <SenseGauge value={sense} surge={surge} />
    </div>
  );
}
export function SenseGauge({ value, surge }) {
  const pct = value == null ? null : Math.round(value * 100);
  return (
    <div className={"sense" + (surge ? " surge" : "")} role="meter" aria-label="感性" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct ?? undefined} aria-valuetext={pct == null ? "測定前" : undefined}>
      <span>感性</span>
      <i>
        <u style={{ width: (pct ?? 0) + "%" }} data-tip="" />
      </i>
      <b>{pct ?? "—"}</b>
    </div>
  );
}
// 曲の5つの区間のうち、今どこか
export function Sections({ at }) {
  return (
    <span className="sections" aria-label={"区間 " + (at + 1) + " / 5"}>
      {[0, 1, 2, 3, 4].map((k) => (
        <i key={k} className={k === at ? "now" : k < at ? "past" : ""}>
          {k + 1}
        </i>
      ))}
    </span>
  );
}
export function PhraseTag({ phrase }) {
  return phrase ? (
    <span key={phrase.id} className="phrase-tag" style={{ "--c": GRADE_COLOR[phrase.grade] }} data-grade={phrase.grade}>
      フレーズ {Math.round(phrase.acc * 100)}%
    </span>
  ) : null;
}
export function PhraseTally({ phrases }) {
  if (!phrases || !Object.values(phrases).some(Boolean)) return null;
  return (
    <p className="phrase-tally">
      フレーズの色
      {GRADES.map(([g, , label]) => (
        <span key={g} data-grade={g} style={{ "--c": GRADE_COLOR[g] }}>
          <i />
          {label} {phrases[g]}
        </span>
      ))}
    </p>
  );
}
