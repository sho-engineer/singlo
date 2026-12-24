// 話の頭の題字と、話の結び。結びは、黒い画面 → 曲と題字 → 次回の予告、の順
import React, { useEffect, useState } from "react";
import { ChevronRight, Footprints } from "lucide-react";
import { EPISODES, MADE, TITLE } from "./story";
import { amb } from "./amb";
import { still } from "./Stage";
import { nameOf } from "./hero";
import { Backdrop, art } from "./ui";

export const EPNO = ["一", "二", "三", "四", "五", "六"];
// 話の頭。押すか、少し待つと始まる
export function Card({ ep, onDone }) {
  const [title] = EPISODES[ep - 1], before = EPISODES[ep - 2]?.[4], [on, setOn] = useState(!before);
  useEffect(() => { amb.leave(); const a = before ? setTimeout(() => setOn(true), 3400) : 0, b = setTimeout(onDone, (before ? 3400 : 0) + 3600); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  return (
    <button className="rpg epcard" onClick={() => (on ? onDone() : setOn(true))} aria-label={`第${ep}話　${title}`}>
      {!on ? <p className="before" key="b"><small>前回</small>{before}</p>
        : <div key="t"><small>第{EPNO[ep - 1]}話</small><h1>{title}</h1><i aria-hidden="true" /></div>}
    </button>
  );
}
export function Closing({ ep, save, onNext, onTown }) {
  const [step, setStep] = useState(0), [title, say, who, , left] = EPISODES[ep - 1], coming = EPISODES[ep], ready = ep < MADE;
  // 黒 → 題字 → 次回
  useEffect(() => {
    amb.leave();
    let b = 0;
    const a = setTimeout(() => { b = setTimeout(() => setStep(1), amb.theme() * 1000); }, still() ? 0 : 1100);
    return () => { clearTimeout(a); clearTimeout(b); amb.stopTheme(); };
  }, []);
  useEffect(() => { if (step !== 1) return; const id = setTimeout(() => setStep(2), still() ? 2500 : 6200); return () => clearTimeout(id); }, [step]);
  if (step < 2) return (
    <button className={"rpg endtitle s" + step} onClick={() => setStep(2)} aria-label="次へ">
      {step === 1 && <><Backdrop name={ep === 1 ? "dawn" : ep === 2 ? "under" : "deep"} /><div className="credit"><h1>{TITLE}</h1><p>第{EPNO[ep - 1]}話　{title}</p>{save.last && <small>劇中歌「{save.last.title}」　うた　{nameOf(save)}</small>}<small>ロロの歌声　VOICEVOX:満別花丸</small></div></>}
    </button>
  );
  return (
    <div className="rpg nextep">
      <Backdrop name={ep === 1 ? "under" : ep === 2 ? "deep" : "hall"} />
      <div className={"trailer t-" + coming[2][0]}>
        {coming[2].map((x) => <img key={x} src={art(x)} alt="" />)}
        <div>
          <small>次回　第{EPNO[ep]}話{!ready && "（制作中）"}</small>
          <h1>{coming[0]}</h1>
          <blockquote>{coming[5]}</blockquote>
          <p>{coming[1]}</p>
          <div className="acts">
            {ready && <button className="go" onClick={onNext}>次の話へ<ChevronRight size={22} /></button>}
            <button className={ready ? "" : "go"} onClick={onTown}><Footprints size={20} />町を歩く</button>
          </div>
        </div>
      </div>
      <p className="lastword">{left}</p>
    </div>
  );
}
