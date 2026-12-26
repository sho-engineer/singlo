// 曲えらび: 曲を決めるのは、いつも歌う人。相手が出すのは「お題」だけ
import React, { useEffect, useMemo, useState } from "react";
import { X, Palette, Plus, Trash2, Star, RefreshCw, PenLine, ChevronDown, AudioLines, VolumeX, MicVocal, Mic, Check, Flame, ShieldCheck } from "lucide-react";
import { generateBattle, DIFFICULTY } from "../engine/songbattle";
import { levelOf } from "./hero";
import { SONGS } from "./songs";
import { loadSongs, newSong, putSong, dropSong, CLASSICS, classicOf, classicBy, fits, clock } from "./songbook";
import { semi } from "./core";
import { hintsFor, recall } from "./jpop";
import { feelOf, WILD } from "./hue";
import { Hue, Hues, Heart, reach } from "./Hue";
import { cardOf, askCard, aiOn } from "./cards";
import { FEELS } from "./feel";
import { Pals } from "./Pals";
import { DuoPick } from "./Duo";
import { LEVELS } from "./open";
import { foeTune } from "./bgm";
import { amb } from "./amb";
import { Backdrop, Names, art, longest, named } from "./ui";

// 勝ちかた。遊び方は、戦いの中でロロが教える（coach.js）。ここは、あとで見直すための一覧
export function Rules() {
  return (
    <details className="rules">
      <summary>勝ちかた<ChevronDown size={17} /></summary>
      <ol>
        <li><Palette aria-hidden="true" /><span><b>歌の色が合うと、よく届く</b><Hues />色は、曲から自動で決まる。</span></li>
        <li><ShieldCheck aria-hidden="true" /><span><b>敵も、攻めてくる</b>技の名前が出たら、声を切らさない。それが盾になる。</span></li>
        <li><Flame aria-hidden="true" /><span><b>歌の力がたまったら、必殺技</b>右下のボタンを押す。サビに入ると、一気にたまる。</span></li>
        <li><VolumeX aria-hidden="true" /><span><b>伴奏が消えても、歌いつづける</b>声がつながっていれば、大きく届く。</span></li>
        <li><AudioLines aria-hidden="true" /><span><b>サビを歌いきって、とどめ</b>話のさいごの戦いは、1番をまるごと。</span></li>
        <li><MicVocal aria-hidden="true" /><span><b>おしまいは、ロロのまねっこ</b>短いひとふしを、自分の高さで返す。</span></li>
      </ol>
      <p>大きな声や高い声で、有利にはなりません。</p>
    </details>
  );
}
export function Choose({ step, save, rain, onPick, onSkip, onExit, onNormal, onPal, duo, onDuo }) {
  const [list, setList] = useState(loadSongs), [tab, setTab] = useState("mine"), [title, setTitle] = useState(""), [level, setLevel] = useState(() => (LEVELS[localStorage.rpgLevel] ? localStorage.rpgLevel : "normal")), [drop, setDrop] = useState(null), [back, setBack] = useState(false);
  const learned = (save.learned || []).filter((k, _, all) => SONGS[k] && !all.some((x) => SONGS[x]?.sabi === k)), // 1番まで覚えた歌は、サビだけの版を並べない
    fav = list.find((s) => s.id === save.fav) || list[0], black = step?.steals && !back && fav?.id, bar = classicOf(title);
  useEffect(() => { amb.scene(step?.bg || "room", rain, step ? foeTune(step) : "dojo"); amb.warm(step ? ["win"] : []); return () => amb.leave(); }, []);
  const hints = useMemo(() => hintsFor(step?.tags), []), [page, setPage] = useState(0), fresh = hints.filter((h) => !list.some((s) => s.title === h.title)), few = Math.min(5, fresh.length);
  const [ai, setAi] = useState(false); // 一覧にない歌の色を、AIにたずねる仕組みが動いているか
  const add = (x) => { const s = newSong(x); setList(putSong(s)); setTitle(""); pick(s); }, write = (e, bar = null) => { e.preventDefault(); if (title.trim()) add({ title, bar }); };
  const known = (h) => add({ title: h.title, by: h.artist, src: "yt" }); // 名前の知られた歌は、YouTubeでさがすところから始める
  // 色は、たずねずに決める。いま分からない歌は、歌っている声で決まる
  const tint = (s, c) => { if (s.hue || !c) return s; const t = { ...s, hue: c.hue, mood: c.mood }; setList(putSong(t)); return t; };
  const pick = (x) => { const s = tint(x, cardOf(x)), c = classicBy(s.bar); onPick(c ? { kind: "bar", song: { ...c, hue: s.hue || c.hue }, own: s.id, level } : { kind: "own", song: s, level }); };
  useEffect(() => { list.filter((s) => !s.hue).forEach((s) => { const c = cardOf(s); if (c) tint(s, c); else askCard(s).then((c) => tint(s, c)); }); aiOn().then(setAi); }, []);
  // 敵の気持ち。見せかけかもしれないうちと、三つがまざっているときは、合う歌に印をつけない
  const heart = feelOf(step, save.damage?.[step?.id] ?? 1), seen = !!heart.say, sure = heart.hue && !step.mix && (!step.mask || seen), good = (hue, foe) => { const { word } = reach(hue, foe || (sure ? heart.hue : null)); return word && <em className={word === "よく届く" ? "" : "low"}>{word}</em>; };
  const rank = (s) => fits(s, step?.tags) + (sure ? reach(s.hue, heart.hue).power * 4 : 0), sorted = [...CLASSICS].sort((a, b) => rank(b) - rank(a));
  // 物語の外では、曲ごとに相手が決まる
  const foes = useMemo(() => (step ? {} : Object.fromEntries(CLASSICS.map((s) => [s.id, generateBattle(s, level)]))), [level]), me = levelOf(save.xp).level;
  return (
    <div className={"rpg choose" + (step ? " st-" + step.stage : "")}>
      <Backdrop name={step?.bg || "shop"} />
      <button className="close" aria-label={step?.wild ? "戦わずに、はなれる" : step ? "えらぶ画面へもどる" : "やめる"} onClick={onExit}><X /></button>
      <div className="column">
        {step ? <header className="odai">
          <img src={art(step.foeArt)} alt="" />
          <div><small>{step.enemy}のお題</small><h1 style={{ "--n": longest(step.theme) }}>{named(step.theme)}</h1><Heart step={step} hue={heart.hue} seen={seen} /></div>
        </header> : <header className="odai plain"><div><small>カラオケ夜明け</small><h1>好きな曲で戦う</h1></div></header>}
        <section className="songbook">
          <h2><PenLine size={19} aria-hidden="true" />曲は、あなたが決める</h2>
          {step && !step.wild && !step.duel && !Object.keys(save.won).length && <p className="lolosay"><img src={art("lolo")} alt="ロロ" /><span>知ってる歌なら、なんでもいいよ。ひとつ、えらんで。</span></p>}
          {!step && <div className="levels" role="group" aria-label="難易度">{Object.entries(LEVELS).map(([k, [t]]) => <button key={k} aria-pressed={level === k} onClick={() => { setLevel(k); localStorage.rpgLevel = k; }}>{t}</button>)}</div>}
          {onDuo && <DuoPick on={duo} onPick={onDuo} />}
          {(!step || step.wild) && !duo && <Pals save={save} onPal={onPal} title="となりで戦う仲間" />}
          <div className="index" role="tablist" aria-label="歌本">
            {[["mine", "わたしの歌"], ["all", "みんなの歌"], ...(step && !step.wild ? [["scene", "この場面の歌"]] : learned.length ? [["scene", "覚えた歌"]] : [])].map(([k, t]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t}</button>)}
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
                      <small>{s.hue ? <Hue k={s.hue} /> : <span className="hue none">色は、歌うと分かる</span>}{good(s.hue)}{[s.by, classicBy(s.bar) ? "バーと歌詞つき" : s.video ? "YouTube" + (s.hook != null ? "　サビ " + clock(s.hook) : "") : null, s.n ? s.n + "回歌った" : "まだ歌っていない", s.best != null ? FEELS[s.best] : null].filter(Boolean).join("　")}</small>
                    </button>
                    {black !== s.id && <button className={"drop" + (drop === s.id ? " sure" : "")} aria-label={drop === s.id ? `「${s.title}」を本当に消す` : `「${s.title}」を歌本から消す`} onBlur={() => setDrop(null)} onClick={() => (drop === s.id ? (setList(dropSong(s.id)), setDrop(null)) : setDrop(s.id))}>{drop === s.id ? "消す" : <Trash2 size={16} />}</button>}
                  </li>
                ))}
              </ul>
              <form className="write" onSubmit={write}>
                <label htmlFor="newsong">{list.length ? "新しく書く" : "歌える歌を、ひとつ書こう"}</label>
                <div><input id="newsong" value={title} maxLength={40} placeholder="曲名" autoComplete="off" onChange={(e) => setTitle(e.target.value)} /><button disabled={!title.trim()}><Plus size={18} />書いて歌う</button></div>
                {ai && <p className="fine">歌の色は、曲名と歌手名だけをAIに見せて決めます。一度決まった色は、みんなで同じです。</p>}
                {bar && <button type="button" className="near" onClick={(e) => write(e, bar.id)}><AudioLines size={20} /><span>{bar.artist}の「{bar.title}」のこと？<small>それなら、バーと歌詞つきで歌えます</small></span></button>}
              </form>
              {title.trim() ? <Names list={recall(title)} onPick={known} /> : !!few && <div className="jpop">
                <h3>{step ? "お題に合うJ-POP" : "J-POP"}<small>知っている歌を押すと、歌本に書いて歌えます</small></h3>
                <Names list={Array.from({ length: few }, (_, i) => fresh[(page * few + i) % fresh.length])} onPick={known} />
                {fresh.length > few && <button type="button" className="more" onClick={() => setPage(page + 1)}><RefreshCw size={16} />ほかの歌を見る</button>}
              </div>}
            </>}
            {tab === "all" && <>
              {!step && <p className="tol">音のずれは、{semi(DIFFICULTY[level][2])}までなら合格</p>}
              <ul className="songs">{sorted.map((s) => { const b = foes[s.id]; return (
                <li key={s.id}><button className="song" onClick={() => onPick({ kind: "bar", song: s, level })}>
                  <b>{s.title}{save.won["q" + s.id + level] && !step && <Check size={17} aria-label="祓った" />}</b>
                  {b ? <small><Hue k={s.hue} />{good(s.hue, WILD[b.foe.id][0][0])}{b.foe.name}<Hue k={WILD[b.foe.id][0][0]} foe /><br />目安 Lv.{b.rec}{b.rec > me ? `（いまは Lv.${me}）` : ""}　弱点　{b.foe.weak}</small> : <small><Hue k={s.hue} />{good(s.hue)}{fits(s, step?.tags) && <em>お題に合う</em>}<br />{s.artist}{s.lang !== "日本語" && `　${s.lang === "Deutsch" ? "ドイツ語" : "英語"}`}<br />{s.lines[0]}</small>}
                </button></li>); })}</ul>
            </>}
            {tab === "scene" && <ul className="songs">
              {step?.song && <li><button className="song" onClick={() => onPick({ kind: "scene", key: step.song })}><b>{SONGS[step.song].title}</b><small><Hue k={SONGS[step.song].hue} />{good(SONGS[step.song].hue)}<em>お題に合う</em>{learned.includes(step.song) ? "覚えた歌" : "お手本を聴いてから歌えます"}</small></button></li>}
              {learned.filter((k) => k !== step?.song).map((k) => <li key={k}><button className="song" onClick={() => onPick({ kind: "learned", key: k, level })}><b>{SONGS[k].title}</b><small><Hue k={SONGS[k].hue} />{good(SONGS[k].hue)}ロロと覚えた歌</small></button></li>)}
            </ul>}
          </div>
        </section>
        <Rules />
        {step && <button className="quietbtn skip" onClick={onSkip}>{step.duel ? "声を出さずに、物語へ" : step.wild ? "声を出さずに、道をあけてもらう" : "声を出さずに、物語だけ進める"}</button>}
        {onNormal && <button className="quietbtn skip" onClick={onNormal}><Mic size={18} />戦わずに、ふつうに歌う</button>}
      </div>
    </div>
  );
}
