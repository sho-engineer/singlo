// えらぶ画面: 表紙の「はじめる」の先。えらぶと、絵とロロのふきだしが変わる。大きなボタンか、えらんだものをもう一度押すと、入る
import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Check, ChevronDown, ChevronRight, Cloud, Footprints, Heart, List, Lock, LogIn, MessageSquare, MicVocal, NotebookPen, Save, SlidersHorizontal, Swords, UserRound } from "lucide-react";
import { STEPS, EPISODES, MADE, CLUES, firstOf, lastOf } from "./story";
import { BELTS, canExam } from "./core";
import { FREE } from "./poll";
import { amb } from "./amb";
import { useShop } from "./shop";
import { Backdrop, PAINT, art } from "./ui";
import { Clues, Room } from "./Places";

// [番号, 名前, 印, ロロのひとこと]
export const MODES = [["story", "ストーリー", BookOpen, "ストーリー！"], ["dojo", "コブシ道場", Swords, "道場！"], ["song", "好きな曲で戦う", MicVocal, "好きな曲で戦う！"], ["town", "町を歩く", Footprints, "町を歩く！"]];
const KIND = { story: "物語", dojo: "稽古", puzzle: "謎", book: "歌本", hum: "歌", count: "拍", guess: "予想" };
const VIEW = (step) => { const n = step.stage || step.bg; return PAINT[n] && !/^(cg|m|seat)[-_]/.test(n) ? n : ["street", "under", "deep"][step.ep - 1] || "street"; };

// story = { go: ボタンの文, line: いまの場面 }、walked = 町を歩けるか
export function Menu({ save, step, started, sky, story, walked, mode, onMode, onGo, onEpisodes, onStatus, onSave, onSettings, onLogin, onFeedback, onShop, onBack, children }) {
  const shop = useShop(), suit = save.hero.slice(-1), now = MODES.find((m) => m[0] === mode), [views, setViews] = useState([mode]), first = useRef(null);
  const look = { story: [VIEW(step), save.hero], dojo: ["dojo", "shihan", 8], song: ["roof", "sing_" + suit], town: ["dawn", "stroll_" + suit] };
  const say = { story: [story.line, story.go], dojo: [`いまは${BELTS[save.belt][0]}。${canExam(save) ? `${BELTS[save.belt + 1][0]}の審査を受けられます。` : "声の技をひとつずつ覚えます。"}`, "道場へ行く"], song: ["知っている歌なら何でも歌えます。ふたりでも遊べます。", "曲を選ぶ"], town: [walked ? "人と話したり、宝箱を探したり、町の外へ出たりできます。" : "第1話を進めると歩けるようになります。", "町を歩く"] };
  useEffect(() => { first.current?.focus({ preventScroll: true }); }, []);
  const pick = (m) => { if (m === mode) return walked || m !== "town" ? go() : undefined; amb.se("click"); setViews([mode, m]); onMode(m); };
  const go = () => { amb.se("click"); onGo(mode); };
  return (
    <div className={"rpg menu on-" + mode}>
      <div className="views" aria-hidden="true">{[...new Set(views)].map((m) => <div key={m}><Backdrop name={look[m][0]} pan={look[m][2]} /></div>)}<img key={"w" + mode} className={"who w-" + mode} src={art(look[mode][1])} alt="" /></div>
      <button className="cover" onClick={onBack}><ArrowLeft size={18} />表紙</button>
      {shop.open && <button className="cover cheer" onClick={onShop}><Heart size={17} />応援する</button>}
      <div className="show">
        <div className="guide" aria-hidden="true"><p key={mode}>{now[3]}</p><img src={art("lolo")} alt="" /></div>
        <div className="about"><h1>{now[1]}</h1><p>{say[mode][0]}</p>
          {mode === "story" && started && <button type="button" className="eps" onClick={onEpisodes}><List size={17} />話を選ぶ<ChevronRight size={17} /></button>}</div>
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (mode !== "town" || walked) go(); }}>
        <fieldset><legend>遊び方</legend>{MODES.map(([m, name, Icon], i) => (
          <label key={m} className={(m === mode ? "on" : "") + (m === "town" && !walked ? " shut" : "")}><input ref={m === mode && !first.current ? first : undefined} type="radio" name="mode" value={m} checked={m === mode} onChange={() => {}} onClick={() => pick(m)} />{m === "town" && !walked ? <Lock size={20} /> : <Icon size={22} />}<b>{name}</b></label>
        ))}</fieldset>
        <button className="go" disabled={mode === "town" && !walked}><span>{say[mode][1]}</span></button>
      </form>
      <nav aria-label="そのほか">
        <button onClick={onStatus}><UserRound size={20} />マイページ</button>
        <button onClick={onSave}><Save size={20} />セーブ</button>
        <button onClick={onSettings}><SlidersHorizontal size={20} />設定</button>
        {sky.state !== "off" && <button onClick={onLogin}>{sky.state === "on" ? <Cloud size={20} /> : <LogIn size={20} />}{sky.state === "on" ? "ログイン中" : "ログイン"}</button>}
        <button onClick={onFeedback}><MessageSquare size={20} />ご意見</button>
      </nav>
      {children}
    </div>
  );
}

// 話を選ぶ: 話の一覧と場面、手帳
export function Episodes({ save, step, started, over, riddle, onPick, onUnlock, onBack, children }) {
  const [open, setOpen] = useState(null), show = open ?? (started ? step.ep : null), thumb = (n) => art("t/" + n);
  return (
    <Room bg="dawn" title="話を選ぶ" onBack={onBack} backLabel="戻る">
      <div className="desk tales">
        {riddle && <blockquote className="riddle"><small>いまの謎</small>{riddle}</blockquote>}
        <h2 className="chapter">第一章</h2>
        <ol className="episodes">
          {EPISODES.map(([t, d, who, color], i) => {
            const ep = i + 1, made = ep <= MADE, can = made && save.best >= firstOf(ep), key = can && ep > FREE && !save.asked, clear = made && save.best > lastOf(ep), body = <><i className="view" style={{ backgroundImage: `url(${thumb(["bg-street", "bg-under", "bg-deep", "night", "port", "night"][i])})` }} />{who.map((x) => <img key={x} src={thumb(x)} alt="" loading="lazy" />)}<div><small>第{ep}話</small><b>{t}</b><span>{d}</span></div></>;
            return (
              <li key={t} style={{ "--c": color }} className={"e-" + who[0] + (made ? "" : " later") + (made && (!can || key) ? " shut" : "") + (show === ep && can && !key && started ? " open" : "")}>
                {key ? <button className="ep" onClick={() => onUnlock(ep)}>{body}<strong><Lock size={14} />アンケートに答えて開く</strong></button>
                  : can && started ? <button className="ep" aria-expanded={show === ep} aria-label={`第${ep}話の場面を選ぶ`} onClick={() => setOpen(show === ep ? 0 : ep)}>{body}<strong className={clear ? "clear" : ""}>{clear ? <><Check size={15} />クリア</> : "続き"}<ChevronDown size={17} /></strong></button>
                  : <div className="ep">{body}{!made ? <strong className="soon">Coming soon</strong> : !can && <strong><Lock size={14} />第{ep - 1}話のあとに</strong>}</div>}
                {can && !key && started && show === ep && <ol className="steps">
                  {STEPS.map((s, k) => s.ep === ep && k <= save.best && (
                    <li key={s.id}><button aria-current={k === save.at && !over ? "step" : undefined} onClick={() => onPick(k)}>
                      <small>{s.type === "battle" ? (s.boss ? "ボス" : "戦い") : KIND[s.type]}</small>{s.name}{save.won[s.id] && <Check size={16} aria-label="勝利" />}
                    </button></li>
                  ))}
                  {lastOf(ep) > save.best && <li className="ahead">この先 {lastOf(ep) - save.best}場面</li>}
                </ol>}
              </li>
            );
          })}
        </ol>
        <p className="onward">物語は第1章のあとも続きます。</p>
        {save.clues.length > 0 && (
          <details className="notebook">
            <summary><NotebookPen size={18} />手帳（{save.clues.length} / {Object.keys(CLUES).length}）<ChevronDown size={17} /></summary>
            <Clues save={save} />
          </details>
        )}
      </div>
      {children}
    </Room>
  );
}
