// 曲えらび: 曲を決めるのは、いつも歌う人。相手が出すのは「お題」だけ
import React, { useEffect, useMemo, useState } from "react";
import { X, Plus, Trash2, Star, PenLine, ChevronDown, AudioLines, VolumeX, MicVocal, Mic, Check } from "lucide-react";
import { songs } from "../music";
import { generateBattle, DIFFICULTY } from "../engine/songbattle";
import { levelOf } from "./hero";
import { SONGS } from "./songs";
import { loadSongs, newSong, putSong, dropSong, classicOf, fits, clock } from "./songbook";
import { FEELS } from "./feel";
import { LEVELS } from "./open";
import { amb } from "./amb";
import { Backdrop, art } from "./ui";

// 勝ちかた。はじめのうちは開いておく
export function Rules({ open }) {
  return (
    <details className="rules" open={open}>
      <summary>勝ちかた<ChevronDown size={17} /></summary>
      <ol>
        <li><AudioLines aria-hidden="true" /><span><b>歌うほど、ほどける</b>バーのある歌は音の高さ。自分の歌は、声の響きとつながり。</span></li>
        <li><VolumeX aria-hidden="true" /><span><b>伴奏が消えても、歌いつづける</b>声がつながっていれば、大きく届く。</span></li>
        <li><MicVocal aria-hidden="true" /><span><b>さいごは、ロロのまねっこ</b>短いひとふしを、自分の高さで返す。</span></li>
      </ol>
      <p>大きな声や高い声で、有利にはなりません。</p>
    </details>
  );
}
export function Choose({ step, save, rain, onPick, onSkip, onExit, onNormal }) {
  const [list, setList] = useState(loadSongs), [tab, setTab] = useState("mine"), [title, setTitle] = useState(""), [level, setLevel] = useState(() => (LEVELS[localStorage.rpgLevel] ? localStorage.rpgLevel : "normal")), [drop, setDrop] = useState(null), [back, setBack] = useState(false);
  const learned = (save.learned || []).filter((k) => SONGS[k]), fav = list.find((s) => s.id === save.fav) || list[0], black = step?.steals && !back && fav?.id, bar = classicOf(title);
  useEffect(() => { amb.scene(step?.bg || "room", rain); return () => amb.leave(); }, []);
  const write = (e) => { e.preventDefault(); if (!title.trim()) return; const s = newSong({ title }); setList(putSong(s)); setTitle(""); pick(s); };
  const pick = (s) => { const c = classicOf(s.title); onPick(c ? { kind: "bar", song: c, own: s.id, level } : { kind: "own", song: s, level }); };
  const sorted = [...songs].sort((a, b) => fits(b.title, step?.tags) - fits(a.title, step?.tags));
  // 物語の外では、曲ごとに相手が決まる
  const foes = useMemo(() => (step ? {} : Object.fromEntries(songs.map((s) => [s.id, generateBattle(s, level)]))), [level]), me = levelOf(save.xp).level;
  return (
    <div className={"rpg choose" + (step ? " st-" + step.stage : "")}>
      <Backdrop name={step?.bg || "shop"} />
      <button className="close" aria-label={step ? "表紙へもどる" : "やめる"} onClick={onExit}><X /></button>
      <div className="column">
        {step ? <header className="odai">
          <img src={art(step.foeArt)} alt="" />
          <div><small>{step.enemy}のお題</small><h1>{step.theme}</h1></div>
        </header> : <header className="odai plain"><div><small>カラオケ夜明け</small><h1>好きな曲で戦う</h1></div></header>}
        <section className="songbook">
          <h2><PenLine size={19} aria-hidden="true" />曲は、あなたが決める</h2>
          {!step && <div className="levels" role="group" aria-label="難易度">{Object.entries(LEVELS).map(([k, [t]]) => <button key={k} aria-pressed={level === k} onClick={() => { setLevel(k); localStorage.rpgLevel = k; }}>{t}</button>)}</div>}
          <div className="index" role="tablist" aria-label="歌本">
            {[["mine", "わたしの歌"], ["all", "みんなの歌"], ...(step ? [["scene", "この場面の歌"]] : learned.length ? [["scene", "覚えた歌"]] : [])].map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t}</button>)}
          </div>
          <div className="leaf" role="tabpanel">
            {tab === "mine" && <>
              {black && <p className="scrawl" role="status">いちばん大事なページが、黒くぬられている。</p>}
              {back && <p className="scrawl" role="status">忘れるわけ、ない。</p>}
              <ul className="songs">
                {list.map((s) => (
                  <li key={s.id} className={black === s.id ? "black" : ""}>
                    <button className="song" onClick={() => (black === s.id ? setBack(true) : pick(s))} aria-label={black === s.id ? "黒くぬられた題" : undefined}>
                      <b>{s.id === save.fav && <Star size={17} aria-label="十八番" />}{s.title}</b>
                      <small>{[classicOf(s.title) ? "バーと歌詞つき" : s.video ? "YouTube" + (s.hook != null ? "　サビ " + clock(s.hook) : "") : null, s.n ? s.n + "回歌った" : "まだ歌っていない", s.best != null ? FEELS[s.best] : null].filter(Boolean).join("　")}</small>
                    </button>
                    {black !== s.id && <button className={"drop" + (drop === s.id ? " sure" : "")} aria-label={drop === s.id ? `「${s.title}」を本当に消す` : `「${s.title}」を歌本から消す`} onBlur={() => setDrop(null)} onClick={() => (drop === s.id ? (setList(dropSong(s.id)), setDrop(null)) : setDrop(s.id))}>{drop === s.id ? "消す" : <Trash2 size={16} />}</button>}
                  </li>
                ))}
              </ul>
              <form className="write" onSubmit={write}>
                <label htmlFor="newsong">{list.length ? "新しく書く" : "歌える歌を、ひとつ書こう"}</label>
                <div><input id="newsong" value={title} maxLength={40} placeholder="カラオケで、いつも入れる歌" autoComplete="off" onChange={(e) => setTitle(e.target.value)} /><button disabled={!title.trim()}><Plus size={18} />書いて歌う</button></div>
                {bar && <p>「みんなの歌」にあります。バーと歌詞つきで歌えます。</p>}
              </form>
            </>}
            {tab === "all" && <>
              {!step && <p className="tol">合格の幅 ±{DIFFICULTY[level][2]}¢</p>}
              <ul className="songs">{sorted.map((s) => { const b = foes[s.id]; return (
                <li key={s.id}><button className="song" onClick={() => onPick({ kind: "bar", song: s, level })}>
                  <b>{s.title}{save.won["q" + s.id + level] && !step && <Check size={17} aria-label="祓った" />}</b>
                  {b ? <small>{b.foe.name}　目安 Lv.{b.rec}{b.rec > me ? `（いまは Lv.${me}）` : ""}<br />弱点　{b.foe.weak}</small> : <small>{fits(s.title, step?.tags) && <em>お題に合う</em>}{s.lines[0]}</small>}
                </button></li>); })}</ul>
            </>}
            {tab === "scene" && <ul className="songs">
              {step && <li><button className="song" onClick={() => onPick({ kind: "scene", key: step.song })}><b>{SONGS[step.song].title}</b><small><em>お題に合う</em>{learned.includes(step.song) ? "覚えた歌" : "お手本を聴いてから歌えます"}</small></button></li>}
              {learned.filter((k) => k !== step?.song).map((k) => <li key={k}><button className="song" onClick={() => onPick({ kind: "learned", key: k, level })}><b>{SONGS[k].title}</b><small>ロロと覚えた歌</small></button></li>)}
            </ul>}
          </div>
        </section>
        <Rules open={!!step && Object.keys(save.won).length < 2} />
        {step && <button className="quietbtn skip" onClick={onSkip}>声を出さずに、物語だけ進める</button>}
        {onNormal && <button className="quietbtn skip" onClick={onNormal}><Mic size={18} />戦わずに、ふつうに歌う</button>}
      </div>
    </div>
  );
}
