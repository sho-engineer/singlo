// セーブの画面と、ボス戦の前の「セーブしますか？」
import React, { useState } from "react";
import { Check, Save, SkipForward } from "lucide-react";
import { slots, keep, handy, told, when } from "./slots";
import { amb } from "./amb";
import { Backdrop, art } from "./ui";
import { Room } from "./Places";

const FAIL = "この端末には保存できませんでした。ブラウザのプライベートモードを終了してから、もう一度お試しください。";
const Row = ({ x }) => { const v = x && told(x.s); return v ? <><b>{v.where.split("　").map((s) => <span key={s}>{s}</span>)}</b><small><span className="nb">{v.who}</span><span className="nb">{when(x.t)}</span></small></> : <b className="none">空き</b>; };

// can = いま、残せるものがあるか（第1話をはじめる前は、ない）
export function Slots({ save, can, onLoad, onBack, backLabel }) {
  const [all, setAll] = useState(slots), [ask, setAsk] = useState(null), [done, setDone] = useState(null), [bad, setBad] = useState(false); // ask = [番号, "over" | "load"]、done = いま残した番号
  const put = (i) => { const ok = keep(i, save); setBad(!ok); setAll(slots()); setAsk(null); setDone(ok ? i : null); if (ok) amb.se("done"); };
  return (
    <Room bg="dawn" title="セーブ" onBack={onBack} backLabel={backLabel}>
      <div className="slots">
        <p>進み具合は自動で残ります。あとで戻りたい所を、3つまで残しておけます。</p>
        {bad && <p className="error" role="alert">{FAIL}</p>}
        <ol>{all.map((x, i) => (
          <li key={i} className={done === i ? "fresh" : ""}>
            <i aria-hidden="true">{i + 1}</i>
            <div className="is"><Row x={x} />{done === i && <em role="status"><Check size={16} aria-hidden="true" />セーブしました</em>}</div>
            {ask?.[0] === i ? (
              <div className="sure" role="alert">
                <p>{ask[1] === "over" ? "前のセーブは消えます。" : "いまの続きは消えます。残したいときは、先に別の所へセーブしてください。"}</p>
                <button className="yes" autoFocus onClick={() => (ask[1] === "over" ? put(i) : onLoad(i))}>{ask[1] === "over" ? "上書きする" : "ここまで戻る"}</button>
                <button onClick={() => setAsk(null)}>やめる</button>
              </div>
            ) : (
              <div className="do">
                {x && <button className="load" aria-label={`セーブ${i + 1}から再開`} onClick={() => { amb.se("click"); setDone(null); setAsk([i, "load"]); }}>ここから再開</button>}
                {can && <button aria-label={`セーブ${i + 1}に${x ? "上書き" : "セーブ"}`} onClick={() => (x ? (amb.se("click"), setDone(null), setAsk([i, "over"])) : put(i))}><Save size={18} aria-hidden="true" />{x ? "上書き" : "セーブする"}</button>}
              </div>
            )}
          </li>
        ))}</ol>
      </div>
    </Room>
  );
}

// ボス戦の前。残す場所は、空いている所をはじめから選んでおく
export function BossSave({ step, save, onDone }) {
  const [all, setAll] = useState(slots), [i, setI] = useState(() => handy(slots())), [state, setState] = useState(null); // state = "ok" | "bad"
  const put = () => { const ok = keep(i, save); setAll(slots()); setState(ok ? "ok" : "bad"); if (ok) amb.se("done"); };
  return (
    <div className="rpg bossask">
      <Backdrop name={step.stage || step.bg} />
      <img className="it" src={art(step.foeArt)} alt="" />
      <section className="slip" role="dialog" aria-label="ボス戦の前のセーブ">
        <small>この先はボス戦です</small>
        <h2>{state === "ok" ? "セーブしました" : "セーブしますか？"}</h2>
        {state === "bad" && <p className="error" role="alert">{FAIL}</p>}
        {state !== "ok" && <div className="pick" role="radiogroup" aria-label="セーブする場所">{all.map((x, k) => <button key={k} role="radio" aria-checked={i === k} onClick={() => { amb.se("click"); setI(k); }}><i aria-hidden="true">{k + 1}</i><span><Row x={x} /></span></button>)}</div>}
        <div className="acts">
          {state === "ok" ? <button className="go" autoFocus onClick={onDone}>ボス戦へ進む</button> : <>
            <button className="go" autoFocus onClick={put}><Save size={20} aria-hidden="true" />{all[i] ? "上書きしてセーブ" : "セーブする"}</button>
            <button onClick={onDone}><SkipForward size={18} aria-hidden="true" />セーブせずに進む</button></>}
        </div>
      </section>
    </div>
  );
}
