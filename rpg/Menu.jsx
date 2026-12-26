// えらぶ画面: 表紙の「はじめる」の先。えらぶと絵が変わり、ロロが名前を言う。大きなボタンか、えらんだものをもう一度押すと、入る
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Check, ChevronDown, ChevronRight, Cloud, Footprints, List, Lock, LogIn, MessageSquare, MicVocal, NotebookPen, SlidersHorizontal, Swords, UserRound } from "lucide-react";
import { STEPS, EPISODES, MADE, CLUES, firstOf, lastOf } from "./story";
import { BELTS, beltOf } from "./core";
import { nameOf } from "./hero";
import { FREE } from "./poll";
import { call } from "./call";
import { amb } from "./amb";
import { Backdrop, PAINT, art } from "./ui";
import { Room } from "./Places";

// [番号, 名前, 印, ロロのひとこと]
export const MODES = [["story", "ストーリー", BookOpen, "ストーリー！"], ["dojo", "コブシ道場", Swords, "道場！"], ["song", "好きな曲で戦う", MicVocal, "好きな曲で、戦う！"], ["town", "町を歩く", Footprints, "町を、歩く！"]];
const KIND = { story: "物語", dojo: "稽古", puzzle: "謎", book: "歌本", hum: "歌", count: "拍", guess: "予想" };
const VIEW = (step) => { const n = step.stage || step.bg; return PAINT[n] && !/^(cg|m|seat)[-_]/.test(n) ? n : ["street", "under", "deep"][step.ep - 1] || "street"; };

// story = { go: ボタンの文, line: いまの場面 }、walked = 町を歩けるか、hello = 表紙から来たところか（来たときは、はじめからえらんであるものの名前を言う）
export function Menu({ save, step, started, sky, story, walked, mode, hello, onMode, onGo, onEpisodes, onStatus, onSettings, onLogin, onFeedback, onBack, children }) {
  const suit = save.hero.slice(-1), now = MODES.find((m) => m[0] === mode), [views, setViews] = useState([mode]), first = useRef(null);
  const look = { story: [VIEW(step), save.hero], dojo: ["dojo", "shihan"], song: ["roof", "sing_" + suit], town: ["dawn", "back_" + suit] };
  const say = { story: [story.line, story.go], dojo: [`いまは${BELTS[beltOf(save.stars).i][0]}。声の技を、ひとつずつ。`, "道場へ行く"], song: ["知っている歌なら、なんでも。ふたりでも、歌えます。", "曲をえらぶ"], town: [walked ? "人と話す。宝箱をさがす。町の外へ出る。" : "第1話を進めると、歩けるようになります。", "町を歩く"] };
  useEffect(() => { if (hello.current) { hello.current = false; call(mode); } first.current?.focus({ preventScroll: true }); }, []);
  const pick = (m) => { if (m === mode) return walked || m !== "town" ? go() : call(m); setViews([mode, m]); onMode(m); call(m); };
  const go = () => { amb.se("click"); onGo(mode); };
  const side = (name, f) => () => { call(name); f(); };
  return (
    <div className={"rpg menu on-" + mode}>
      <div className="views" aria-hidden="true">{[...new Set(views)].map((m) => <div key={m}><Backdrop name={look[m][0]} /></div>)}<img key={"w" + mode} className={"who w-" + mode} src={art(look[mode][1])} alt="" /></div>
      <button className="cover" onClick={onBack}><ArrowLeft size={18} />表紙</button>
      <div className="show">
        <div className="guide" aria-hidden="true"><p key={mode}>{now[3]}</p><img src={art("lolo")} alt="" /></div>
        <div className="about"><h1>{now[1]}</h1><p>{say[mode][0]}</p>
          {mode === "story" && started && <button type="button" className="eps" onClick={side("eps", onEpisodes)}><List size={17} />話をえらぶ<ChevronRight size={17} /></button>}</div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (mode !== "town" || walked) go(); }}>
        <fieldset><legend>あそびかた</legend>{MODES.map(([m, name, Icon], i) => (
          <label key={m} className={(m === mode ? "on" : "") + (m === "town" && !walked ? " shut" : "")}><input ref={m === mode && !first.current ? first : undefined} type="radio" name="mode" value={m} checked={m === mode} onChange={() => {}} onClick={() => pick(m)} />{m === "town" && !walked ? <Lock size={20} /> : <Icon size={22} />}<b>{name}</b></label>
        ))}</fieldset>
        <button className="go" disabled={mode === "town" && !walked}><span>{say[mode][1]}</span></button>
      </form>
      <nav aria-label="そのほか">
        <button onClick={side("me", onStatus)}><UserRound size={20} />マイページ</button>
        <button onClick={side("set", onSettings)}><SlidersHorizontal size={20} />設定</button>
        {sky.state !== "off" && <button onClick={side("login", onLogin)}>{sky.state === "on" ? <Cloud size={20} /> : <LogIn size={20} />}{sky.state === "on" ? "ログイン中" : "ログイン"}</button>}
        <button onClick={side("talk", onFeedback)}><MessageSquare size={20} />ご意見</button>
      </nav>
      {children}
    </div>
  );
}

// 話をえらぶ: 話の一覧と場面、手帳
export function Episodes({ save, step, started, over, riddle, onPick, onUnlock, onBack, children }) {
  const [open, setOpen] = useState(null), show = open ?? (started ? step.ep : null), thumb = (n) => art("t/" + n);
  return (
    <Room bg="dawn" title="話をえらぶ" onBack={onBack} backLabel="もどる">
      <div className="desk tales">
        {riddle && <blockquote className="riddle"><small>いまの謎</small>{riddle}</blockquote>}
        <h2 className="chapter">第一章</h2>
        <ol className="episodes">
          {EPISODES.map(([t, d, who, color], i) => {
            const ep = i + 1, made = ep <= MADE, can = made && save.best >= firstOf(ep), key = can && ep > FREE && !save.asked, clear = made && save.best > lastOf(ep), body = <><i className="view" style={{ backgroundImage: `url(${thumb(["bg-street", "bg-under", "bg-deep", "night", "port", "night"][i])})` }} />{who.map((x) => <img key={x} src={thumb(x)} alt="" loading="lazy" />)}<div><small>第{ep}話</small><b>{t}</b><span>{d}</span></div></>;
            return (
              <li key={t} style={{ "--c": color }} className={"e-" + who[0] + (made ? "" : " later") + (made && (!can || key) ? " shut" : "") + (show === ep && can && !key && started ? " open" : "")}>
                {key ? <button className="ep" onClick={() => onUnlock(ep)}>{body}<strong><Lock size={14} />アンケートで開く</strong></button>
                  : can && started ? <button className="ep" aria-expanded={show === ep} aria-label={`第${ep}話の場面をえらぶ`} onClick={() => setOpen(show === ep ? 0 : ep)}>{body}<strong className={clear ? "clear" : ""}>{clear ? <><Check size={15} />クリア</> : "つづき"}<ChevronDown size={17} /></strong></button>
                  : <div className="ep">{body}{!made ? <strong className="soon">Coming soon</strong> : !can && <strong><Lock size={14} />第{ep - 1}話のあとに</strong>}</div>}
                {can && !key && started && show === ep && <ol className="steps">
                  {STEPS.map((s, k) => s.ep === ep && (
                    <li key={s.id}><button disabled={k > save.best} aria-current={k === save.at && !over ? "step" : undefined} onClick={() => onPick(k)}>
                      <small>{s.type === "battle" ? (s.boss ? "ボス" : "戦い") : KIND[s.type]}</small>{k > save.best ? "？？？" : s.name}{save.won[s.id] && <Check size={16} aria-label="勝利" />}
                    </button></li>
                  ))}
                </ol>}
              </li>
            );
          })}
        </ol>
        <p className="onward">物語は、第1章のあとも続きます。</p>
        {save.clues.length > 0 && (
          <details className="notebook">
            <summary><NotebookPen size={18} />手帳（{save.clues.length} / {Object.keys(CLUES).length}）<ChevronDown size={17} /></summary>
            <ul>{Object.entries(CLUES).map(([id, [t, d]]) => save.clues.includes(id) ? <li key={id}><b>{t}</b>{d.replaceAll("{name}", nameOf(save))}</li> : <li key={id} className="blank">まだ気づいていない</li>)}</ul>
          </details>
        )}
      </div>
      {children}
    </Room>
  );
}
