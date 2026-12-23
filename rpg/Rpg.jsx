// サビどろぼう: 表紙、物語、道場、戦いをつなぐ。進み具合はこの端末の中だけに保存する
import React, { useEffect, useRef, useState } from "react";
import { X, FastForward, ChevronDown, Check, Swords, Music, BookOpen, NotebookPen, UserRound, MessageSquare } from "lucide-react";
import { STEPS, EPISODES, WHO, TITLE, CLUES } from "./story";
import { Puzzle } from "./Puzzle";
import { BELTS, beltOf } from "./core";
import { Battle } from "./Battle";
import { Dojo } from "./Dojo";
import { Town } from "./Town";
import { TAPES } from "./townmap";
import { ITEMS, nameOf, HERO_NAME } from "./hero";
import { KEEP } from "./voice";
import { OpenBattle } from "./OpenBattle";
import { Feedback } from "./Feedback";
import { Karaoke, Craft, Library, Status, Ending } from "./Places";
import { Backdrop, art } from "./ui";
import "@fontsource/dela-gothic-one";
import "@fontsource/shippori-mincho-b1/600.css";
import "@fontsource/shippori-mincho-b1/800.css";
import "@fontsource/yuji-boku";
import "./rpg.css";

// 前の版の保存（場面の番号だけ）を、今の並びに合わせる
const OLD = ["open", "q1", "down", "first", "alley", "b1", "bridge", "b2", "gate", "q2", "thief", "b3", "before", "boss", "end", "q3", "last"];
const EMPTY = { v: 2, name: "", hero: "hero_m", at: 0, best: 0, clues: [], stars: {}, damage: {}, won: {}, xp: 0, coin: 0, items: ["mic0", "wear0"], equip: { mic: "mic0", wear: "wear0" }, tapes: [], foes: [], log: [], open: [], met: [], x: 1180 };
function load() {
  try {
    const s = JSON.parse(localStorage.rpg || "{}");
    if (s.at != null && !s.v) { const now = (i) => (i >= OLD.length ? STEPS.length : STEPS.findIndex((x) => x.id === OLD[i])); s.at = Math.min(STEPS.length - 1, now(s.at)); s.best = now(s.best); s.v = 2; }
    return { ...EMPTY, ...s };
  } catch { return EMPTY; }
}
const BATTLES = STEPS.filter((s) => s.type === "battle").map((s) => s.id);
export function Rpg({ exit }) {
  const [save, setSave] = useState(load), [view, setView] = useState("title"), [name, setName] = useState(save.name), [quest, setQuest] = useState(null), [lesson, setLesson] = useState(null), [got, setGot] = useState(null), [home, setHome] = useState(false);
  const latest = useRef(save);
  // 条件を満たした装備は、その場で手に入る
  const put = (patch) => {
    const s = { ...latest.current, ...patch }, gift = [["mic2", s.tapes.length >= TAPES.length], ["wear2", Object.values(s.stars).reduce((a, b) => a + b, 0) >= 3], ["charm3", s.best >= STEPS.length]].filter(([id, ok]) => ok && !s.items.includes(id)).map(([id]) => id);
    if (gift.length) { s.items = [...s.items, ...gift]; setGot(ITEMS[gift[0]].name); }
    latest.current = s;
    localStorage.rpg = JSON.stringify(s);
    setSave(s);
  };
  useEffect(() => { if (!got) return; const id = setTimeout(() => setGot(null), 3600); return () => clearTimeout(id); }, [got]);
  useEffect(() => { document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);
  const step = STEPS[save.at], over = save.best >= STEPS.length, flags = STEPS.slice(0, save.best).map((s) => s.id), full = { ...save, flags };
  const goTo = (at) => { put({ at, best: Math.max(latest.current.best, at) }); setView("play"); };
  // 次の場面へ。place がある場面は、町を歩いてその場所へ行くと始まる
  const next = () => {
    const at = latest.current.at + 1;
    if (at >= STEPS.length) { put({ best: STEPS.length }); return setView("ending"); }
    put({ at, best: Math.max(latest.current.best, at) });
    setView(STEPS[at].place ? "town" : "play");
  };
  const pass = (id, level) => { const s = latest.current, had = s.stars[id] || 0; if (level > had) put({ stars: { ...s.stars, [id]: level }, xp: s.xp + 20 * (level - had) }); };
  const note = (id) => id && !latest.current.clues.includes(id) && put({ clues: [...latest.current.clues, id] });
  // 戦いの結果をしまう。経験値（キャラクター）と、測った歌声の記録（本人）は別々に残す
  const keep = (id, r) => { const s = latest.current; put({ xp: s.xp + r.gain.xp, coin: s.coin + r.gain.coin, log: r.entry ? [...s.log, r.entry].slice(-KEEP) : s.log, won: r.won ? { ...s.won, [id]: true } : s.won }); };
  const resume = () => setView(over || step.place ? "town" : "play");
  const equip = (slot, id) => put({ equip: { ...latest.current.equip, [slot]: id } });
  const back = () => { setHome(false); setView("title"); }, town = () => { setLesson(null); setView("town"); };

  let page = null;
  if (view === "play" && step.type === "puzzle") page = <Puzzle key={save.at} step={step} onSolve={() => { if (save.best <= save.at) put({ xp: latest.current.xp + 15 }); note(step.clue); next(); }} onExit={back} />;
  else if (view === "dojo") page = <Dojo save={save} onPass={pass} start={lesson} onBack={() => (flags.includes("down") ? town() : back())} />;
  else if (view === "play" && step.type === "dojo") page = <Dojo key={save.at} save={save} onPass={pass} only={step.lesson} onBack={back} onNext={next} />;
  else if (view === "play" && step.type === "story") page = <Story key={save.at} step={step} name={nameOf(save)} hero={save.hero} clues={save.clues} onClue={note} onDone={next} onExit={back} />;
  else if (view === "play")
    page = <Battle key={save.at} step={step} save={save} onExit={back}
      onEnd={(r) => {
        if (r.stay) { keep(step.id, r); return put({ damage: { ...latest.current.damage, [step.id]: r.left } }); }
        if (r.dojo) return setView("dojo");
        if (r.won || r.skipped) next();
      }} />;
  else if (view === "quest")
    page = <Battle key={quest.id} step={quest} save={save} onExit={() => setView("karaoke")}
      onEnd={(r) => {
        if (r.stay) { keep(quest.id, r); if (r.won) put({ foes: [...new Set([...latest.current.foes, quest.free.foe.id])] }); return; }
        if (r.dojo) return setView("dojo");
        if (r.won) setView("karaoke");
      }} />;
  else if (view === "town") page = <Town save={full} goal={step.place} hint={step.place ? step.hint : over ? "灯りが少し戻った町" : ""} won={BATTLES.filter((id) => save.won[id] || flags.includes(id)).length} onReach={() => setView("play")} onEnter={setView} onMove={(x) => put({ x })} onExit={back}
    onMeet={(id) => { if (!latest.current.met.includes(id)) put({ met: [...latest.current.met, id] }); }}
    onTape={(i) => put({ tapes: [...latest.current.tapes, i], xp: latest.current.xp + 10 })} />;
  else if (view === "open") page = <OpenBattle save={save} onExit={() => (flags.includes("send") ? setView("karaoke") : back())} onEnd={(r) => { const s = latest.current; put({ xp: s.xp + r.xp, coin: s.coin + r.coin, open: r.entry ? [...s.open, r.entry].slice(-100) : s.open, foes: [...new Set([...s.foes, ...r.foes])] }); }} />;
  else if (view === "karaoke") page = <Karaoke save={full} onOpen={() => setView("open")} onBack={town} onNormal={exit} onQuest={(s, b) => { setQuest({ id: "q" + s.id + b.difficulty, free: b, song: s.id, enemy: b.foe.name, from: s.title, hp: b.hp, rec: b.rec, bg: b.stage }); setView("quest"); }} />;
  else if (view === "craft") page = <Craft save={save} onBack={town} onEquip={equip} onBuy={(id) => { const s = latest.current; if (s.coin >= ITEMS[id].cost && !s.items.includes(id)) put({ coin: s.coin - ITEMS[id].cost, items: [...s.items, id] }); }} />;
  else if (view === "library") page = <Library save={save} onBack={town} onReplay={goTo} />;
  else if (view === "status") page = <Status save={full} onBack={home ? back : town} backLabel={home ? "もどる" : undefined} onProfile={put} onFeedback={() => setView("feedback")} onEquip={equip} onDojo={(id) => { setLesson(id); setView("dojo"); }} />;
  else if (view === "feedback") page = <Feedback step={step.id} onBack={back} />;
  else if (view === "ending") page = <Ending save={save} onTown={town} />;
  if (page) return <>{page}{got && <p className="gift" role="status">「{got}」を手に入れた</p>}</>;
  const started = save.best > 0, belt = beltOf(save.stars);
  return (
    <div className="rpg title">
      <Backdrop name="dawn" />
      {exit && <button className="close" aria-label="SINGLOへもどる" onClick={exit}><X /></button>}
      <div className="poster">
        <div className="sun" aria-hidden="true" />
        <div className="cast" aria-hidden="true">
          <img className="p-mute" src={art("mute")} alt="" />
          <img className="p-shihan" src={art("shihan")} alt="" />
          <img className="p-mio" src={art("mio")} alt="" />
          <img className="p-hero" src={art(save.hero)} alt="" />
          <img className="p-lolo" src={art("lolo")} alt="" />
        </div>
        <h1>{TITLE}</h1>
      </div>
      <div className="desk">
        <p className="tagline">うまく歌うな。届くように歌え。</p>
        {!started && (
          <div className="maker">
            <fieldset><legend>主人公</legend>
              {[["hero_m", "黒髪の主人公"], ["hero_f", "ポニーテールの主人公"]].map(([h, label]) => (
                <button key={h} aria-pressed={save.hero === h} aria-label={label} className={h} onClick={() => put({ hero: h })}><img src={art(h)} alt="" /></button>
              ))}
            </fieldset>
            <label>名前<input value={name} maxLength={8} placeholder={HERO_NAME[save.hero]} onChange={(e) => setName(e.target.value)} /></label>
          </div>
        )}
        <div className="acts">
          <button className="go" onClick={() => { if (!started) { put({ name: name.trim() || HERO_NAME[save.hero] }); goTo(0); } else resume(); }}>
            <BookOpen size={20} />{!started ? "第1話をはじめる" : over ? "町を歩く" : "つづきから"}
          </button>
          <button onClick={() => setView("dojo")}><Swords size={19} />コブシ道場<small>{BELTS[belt.i][0]}</small></button>
          <button onClick={() => setView("open")}><Music size={19} />好きな曲で戦う</button>
          <button onClick={() => { setHome(true); setView("status"); }}><UserRound size={19} />マイページ</button>
        </div>
        {started && (
          <details>
            <summary>第1話の場面をえらぶ<ChevronDown size={17} /></summary>
            <ol className="steps">
              {STEPS.map((s, i) => (
                <li key={s.id}><button disabled={i > save.best} aria-current={i === save.at && !over ? "step" : undefined} onClick={() => goTo(i)}>
                  <small>{{ story: "物語", dojo: "稽古", puzzle: "謎", battle: s.boss ? "ボス" : "戦い" }[s.type]}</small>{i > save.best ? "？？？" : s.name}{save.won[s.id] && <Check size={16} aria-label="勝利" />}
                </button></li>
              ))}
            </ol>
          </details>
        )}
        {save.clues.length > 0 && (
          <details className="notebook">
            <summary><NotebookPen size={18} />手帳（{save.clues.length} / {Object.keys(CLUES).length}）<ChevronDown size={17} /></summary>
            <ul>{Object.entries(CLUES).map(([id, [t, d]]) => save.clues.includes(id) ? <li key={id}><b>{t}</b>{d.replaceAll("{name}", nameOf(save))}</li> : <li key={id} className="blank">まだ気づいていない</li>)}</ul>
          </details>
        )}
        <h2 className="chapter">第1章</h2>
        <ol className="episodes">
          {EPISODES.map(([t, d, who, color], i) => (
            <li key={t} style={{ "--c": color }} className={"e-" + who[0] + (i ? " later" : "")}>
              <i className="view" style={{ backgroundImage: `url(${art(i % 2 ? "night" : "port")})` }} />
              {who.map((x) => <img key={x} src={art(x)} alt="" loading="lazy" />)}
              <div><small>第{i + 1}話</small><b>{t}</b><span>{d}</span></div>
              {i > 0 && <strong className="soon">Coming soon</strong>}
            </li>
          ))}
        </ol>
        <p className="onward">物語は、第1章のあとも続きます。新しい話を増やしていく予定です。</p>
        <button className="letter" onClick={() => setView("feedback")}><MessageSquare size={18} />ご意見・ご感想を送る</button>
      </div>
    </div>
  );
}

function Story({ step, name, hero, clues, onClue, onDone, onExit }) {
  const [i, setI] = useState(0), [typed, setTyped] = useState({ n: 0 }), [reply, setReply] = useState(null);
  const line = step.lines[i], [who, raw, act = {}] = line, text = (reply || (hero === "hero_m" && act.m) || raw).replaceAll("{name}", name);
  // 選択肢の返事は、次の行の話し手が答える
  const speaker = reply ? step.lines[i + 1]?.[0] ?? who : who;
  const bg = step.lines.slice(0, i + 1).findLast((l) => l[2]?.bg)?.[2].bg || "street";
  const quiet = matchMedia("(prefers-reduced-motion: reduce)").matches, shown = typed.text === text ? typed.n : 0, /* 前のセリフの文字数を持ち越さない */ full = quiet || shown >= text.length, ask = full && !reply && act.ask;
  useEffect(() => {
    setTyped({ text, n: 0 });
    if (quiet) return;
    const id = setInterval(() => setTyped((t) => { if (t.n >= text.length) { clearInterval(id); return t; } return { text, n: t.n + 1 }; }), 38);
    return () => clearInterval(id);
  }, [i, reply]);
  const [fresh, setFresh] = useState(null);
  useEffect(() => {
    setFresh(act.clue && !clues.includes(act.clue) ? act.clue : null);
    onClue(act.clue);
  }, [i]);
  function tap() {
    if (!full) return setTyped({ text, n: text.length });
    if (ask) return;
    setReply(null);
    i + 1 < step.lines.length ? setI(i + 1) : onDone();
  }
  useEffect(() => {
    const k = (e) => { if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button")) { e.preventDefault(); tap(); } };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  });
  // 立ち絵: 同じ場面のなかで、最後に話した人（show は語りの途中で見せる人）
  const from = step.lines.slice(0, i + 1).findLastIndex((l) => l[2]?.bg),
    cast = step.lines.slice(Math.max(0, from), i + 1).map((l) => l[2]?.show || (l[0] && !["me", "old"].includes(l[0]) ? l[0] : null)).filter(Boolean),
    seen = reply && speaker && speaker !== "me" ? speaker : cast.at(-1), actor = seen === "mio" && step.id === "end" && bg === "roof" ? "mio2" : seen;
  const label = speaker === "me" ? name : WHO[speaker];
  return (
    <div className={"rpg story " + (reply ? "" : act.fx || "")}>
      <Backdrop name={bg} />
      <button className="scene" aria-label="次へ" onClick={tap} />
      {actor && <img key={actor} className={"actor a-" + actor + (speaker && speaker !== "me" ? "" : " rest")} src={art(actor)} alt="" />}
      {speaker === "me" && <img className={"actor me a-" + hero} src={art(hero)} alt="" />}
      {speaker === "noise" && <div className="static" aria-hidden="true">{text}</div>}
      <div className="top">
        <button onClick={() => { step.lines.forEach((l) => onClue(l[2]?.clue)); onDone(); }}><FastForward size={17} />場面を飛ばす</button>
        <button aria-label="表紙へもどる" onClick={onExit}><X size={20} /></button>
      </div>
      {fresh && <p className="found" role="status"><NotebookPen size={17} />手帳に書きとめた「{CLUES[fresh][0]}」</p>}
      {ask && <div className="asks">{act.ask.map(([a, b, m]) => <button key={a} onClick={() => setReply(b)}>{(hero === "hero_m" && m) || a}</button>)}</div>}
      <div className={"talkbox" + (speaker ? "" : " narr")} onClick={tap}>
        {label && <b className={"nm " + speaker}>{label}</b>}
        <p aria-live="polite" aria-label={text}>{quiet ? text : <><span>{text.slice(0, shown)}</span><span className="rest" aria-hidden="true">{text.slice(shown)}</span></>}</p>
        {full && !ask && <ChevronDown className="more" size={22} />}
      </div>
    </div>
  );
}
