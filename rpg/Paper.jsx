// 紙に書く場面: わたしの歌本のはじめのページと、予想の封筒。どちらもこの端末の中だけに置く
import React, { useState } from "react";
import { X, Star, Mail, MailCheck } from "lucide-react";
import { loadSongs, newSong, putSong, classicOf } from "./songbook";
import { recall } from "./jpop";
import { Backdrop, Names, art } from "./ui";

const NOTE = ["カラオケでいつも入れる歌", "お風呂でつい歌ってしまう歌", "J-POPでも、アニメの歌でも"];
export function Book({ step, save, onDone, onExit }) {
  const old = loadSongs(), [title, setTitle] = useState(old.find((s) => s.id === save.fav)?.title || ""), [by, setBy] = useState(null), [mine, setMine] = useState(false), [done, setDone] = useState(false), near = classicOf(title);
  function write(e) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    const have = old.find((s) => s.title === t), s = { ...(have || newSong({ title: t })), ...(by && { by, src: have?.src || "yt" }), bar: mine && near ? near.id : null };
    putSong(s);
    setDone(true);
    setTimeout(() => onDone(s.id), 1500);
  }
  return (
    <div className="rpg paperwork">
      <Backdrop name="dojo" />
      <button className="close" aria-label="メニューへ戻る" onClick={onExit}><X /></button>
      <form className={"booklet" + (done ? " done" : "")} onSubmit={write}>
        <small>わたしの歌本</small>
        <label htmlFor="juhachi"><Star size={20} aria-hidden="true" />一曲目　十八番</label>
        <input id="juhachi" value={title} maxLength={40} autoComplete="off" readOnly={done} placeholder={NOTE[0]} onChange={(e) => { setTitle(e.target.value); setBy(null); }} />
        {by && <small className="singer">{by}</small>}
        {!done && !by && <Names list={recall(title, 3)} onPick={(h) => { setTitle(h.title); setBy(h.artist); }} />}
        <ul className="notes" aria-hidden="true">{NOTE.map((t, i) => <li key={t}>{i + 1}　{t}</li>)}</ul>
        {near && !done && <label className="near"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /><span>{near.artist}の「{near.title}」のこと<small>バーと歌詞つきで歌えます</small></span></label>}
        <p className="promise"><img src={art("lolo")} alt="" /><span>だれにも見せないよ。<br />この端末の中だけに残るから。</span></p>
        {done && <b className="sealed" role="status">書いた</b>}
      </form>
      <div className="acts">
        <button className="go" disabled={!title.trim() || done} onClick={write}>歌本に書く</button>
        <button className="quietbtn" disabled={done} onClick={() => onDone(null)}>まだ決められない</button>
      </div>
    </div>
  );
}
export function Guess({ step, save, onDone, onExit }) {
  const [pick, setPick] = useState(save.guess?.[step.id]?.text ?? null), [shut, setShut] = useState(false);
  return (
    <div className="rpg paperwork">
      <Backdrop name={step.bg} />
      <button className="close" aria-label="メニューへ戻る" onClick={onExit}><X /></button>
      <section className={"booklet letterbox" + (shut ? " done" : "")}>
        <small>{step.name}</small>
        <h2>{step.ask}</h2>
        {!shut && <p className="how">ひとり選んで、封をしてください。</p>}
        {!shut ? <div className="picks" role="group" aria-label="予想">{step.choices.map((c) => <button key={c} type="button" aria-pressed={pick === c} onClick={() => setPick(c)}>{c}</button>)}</div>
          : <div className="envelope" role="status"><MailCheck size={54} aria-hidden="true" /><b>「{pick}」</b><p>封をしました。答えが分かる話まで進むと開けられます。</p></div>}
      </section>
      <div className="acts">
        {!shut ? <><button className="go" disabled={!pick} onClick={() => setShut(true)}><Mail size={20} />封をする</button><button className="quietbtn" onClick={() => onDone(null)}>今は予想しない</button></>
          : <button className="go" onClick={() => onDone(pick)}>先へ進む</button>}
      </div>
    </div>
  );
}
