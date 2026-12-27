// 第1話のあとのアンケート。三つえらぶと、つづきが開く
import React, { useState } from "react";
import { ArrowLeft, LockOpen } from "lucide-react";
import { POLL, whole, tell } from "./poll";
import { Backdrop, art } from "./ui";
export function Poll({ ep, onDone, onBack }) {
  const [pick, setPick] = useState([]), [text, setText] = useState(""), left = POLL.filter((_, i) => pick[i] == null).length;
  const send = (e) => { e.preventDefault(); if (!whole(pick)) return; tell(pick, text.trim()); onDone(); };
  return (
    <div className="rpg dojo place">
      <Backdrop name="shop" />
      <div className="sheet pollsheet">
        <button className="back" onClick={onBack}><ArrowLeft size={19} />戻る</button>
        <h1 className="lolosay"><img src={art("lolo")} alt="ロロ" /><span>つづきの前に、三つだけ聞かせて。</span></h1>
        <form className="opinion poll" onSubmit={send}>
          {POLL.map(([id, q, list], i) => <fieldset key={id}><legend>{q}</legend><div className="levels">{list.map((c, k) => <button type="button" key={c} aria-pressed={pick[i] === k} onClick={() => setPick(POLL.map((_, j) => (j === i ? k : pick[j])))}>{c}</button>)}</div></fieldset>)}
          <label>ひとこと（任意）<textarea value={text} maxLength={1000} rows={3} onChange={(e) => setText(e.target.value)} /></label>
          <p className="fine"><span className="nb">回答は匿名で送信されます。</span><span className="nb">名前や連絡先は書かないでください。</span></p>
          <div className="acts"><button className="go" disabled={left > 0}>{left ? `あと${left}問` : <><LockOpen size={20} aria-hidden="true" />第{ep}話を開く</>}</button></div>
        </form>
      </div>
    </div>
  );
}
