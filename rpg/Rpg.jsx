// サビどろぼう: 表紙、物語、道場、戦いをつなぐ。進み具合はこの端末の中だけに保存する
import React, { useEffect, useRef, useState } from "react";
import { X, FastForward, ChevronDown, Check, Swords, BookOpen, NotebookPen } from "lucide-react";
import { STEPS, EPISODES, WHO, TITLE, CLUES } from "./story";
import { Puzzle } from "./Puzzle";
import { BELTS, beltOf } from "./core";
import { Battle } from "./Battle";
import { Dojo } from "./Dojo";
import { Backdrop, art } from "./ui";
import "@fontsource/dela-gothic-one";
import "./rpg.css";

const EMPTY = { name: "", hero: "hero_m", at: 0, best: 0, clues: [], stars: {}, damage: {}, won: {} };
function load() {
  try { return { ...EMPTY, ...JSON.parse(localStorage.rpg || "{}") }; } catch { return EMPTY; }
}
export function Rpg({ exit }) {
  const [save, setSave] = useState(load), [view, setView] = useState("title"), [name, setName] = useState(save.name);
  const latest = useRef(save);
  const put = (patch) => { const s = { ...latest.current, ...patch }; latest.current = s; localStorage.rpg = JSON.stringify(s); setSave(s); };
  useEffect(() => { document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; }; }, []);
  const step = STEPS[save.at];
  const goTo = (at) => { put({ at, best: Math.max(latest.current.best, at) }); setView("play"); };
  const next = () => (save.at + 1 < STEPS.length ? goTo(save.at + 1) : (put({ best: STEPS.length }), setView("title")));
  const pass = (id, level) => put({ stars: { ...latest.current.stars, [id]: Math.max(latest.current.stars[id] || 0, level) } });

  const note = (id) => id && !latest.current.clues.includes(id) && put({ clues: [...latest.current.clues, id] });
  if (view === "play" && step.type === "puzzle") return <Puzzle key={save.at} step={step} onSolve={() => { note(step.clue); next(); }} onExit={() => setView("title")} />;
  if (view === "dojo") return <Dojo save={save} onPass={pass} onBack={() => setView("title")} />;
  if (view === "play" && step.type === "dojo") return <Dojo key={save.at} save={save} onPass={pass} only={step.lesson} onBack={() => setView("title")} onNext={next} />;
  if (view === "play" && step.type === "story") return <Story key={save.at} step={step} name={save.name || "ハル"} hero={save.hero} clues={save.clues} onClue={note} onDone={next} onExit={() => setView("title")} />;
  if (view === "play")
    return (
      <Battle key={save.at} step={step} save={save} onExit={() => setView("title")}
        onEnd={(r) => {
          if (r.stay) return put({ damage: { ...latest.current.damage, [step.id]: r.left }, won: r.won ? { ...latest.current.won, [step.id]: true } : latest.current.won });
          if (r.dojo) return setView("dojo");
          if (r.won || r.skipped) next();
        }} />
    );
  const started = save.best > 0, over = save.best >= STEPS.length, belt = beltOf(save.stars);
  return (
    <div className="rpg title">
      <Backdrop name="dawn" />
      <button className="close" aria-label="SINGLOへもどる" onClick={exit}><X /></button>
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
            <label>名前<input value={name} maxLength={8} placeholder="ハル" onChange={(e) => setName(e.target.value)} /></label>
          </div>
        )}
        <div className="acts">
          <button className="go" onClick={() => { if (!started) { put({ name: name.trim() || "ハル" }); goTo(0); } else if (over) goTo(0); else setView("play"); }}>
            <BookOpen size={20} />{!started ? "第1話をはじめる" : over ? "第1話をもう一度" : "つづきから"}
          </button>
          <button onClick={() => setView("dojo")}><Swords size={19} />コブシ道場<small>{BELTS[belt.i][0]}</small></button>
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
            <ul>{Object.entries(CLUES).map(([id, [t, d]]) => save.clues.includes(id) ? <li key={id}><b>{t}</b>{d.replaceAll("{name}", save.name || "ハル")}</li> : <li key={id} className="blank">まだ気づいていない</li>)}</ul>
          </details>
        )}
        <ol className="episodes">
          {EPISODES.map(([t, d, who, color], i) => (
            <li key={t} style={{ "--c": color }} className={"e-" + who[0]}>
              {who.map((x) => <img key={x} src={art(x)} alt="" loading="lazy" />)}
              <div><small>第{i + 1}話{i > 0 && " ・ 制作中"}</small><b>{t}</b><span>{d}</span></div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Story({ step, name, hero, clues, onClue, onDone, onExit }) {
  const [i, setI] = useState(0), [shown, setShown] = useState(0), [reply, setReply] = useState(null);
  const line = step.lines[i], [who, raw, act = {}] = line, text = (reply || raw).replaceAll("{name}", name);
  // 選択肢の返事は、次の行の話し手が答える
  const speaker = reply ? step.lines[i + 1]?.[0] ?? who : who;
  const bg = step.lines.slice(0, i + 1).findLast((l) => l[2]?.bg)?.[2].bg || "street";
  const quiet = matchMedia("(prefers-reduced-motion: reduce)").matches, full = quiet || shown >= text.length, ask = full && !reply && act.ask;
  useEffect(() => {
    setShown(0);
    if (quiet) return;
    const id = setInterval(() => setShown((n) => { if (n >= text.length) clearInterval(id); return n + 1; }), 38);
    return () => clearInterval(id);
  }, [i, reply]);
  const [fresh, setFresh] = useState(null);
  useEffect(() => {
    setFresh(act.clue && !clues.includes(act.clue) ? act.clue : null);
    onClue(act.clue);
  }, [i]);
  function tap() {
    if (!full) return setShown(text.length);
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
      {ask && <div className="asks">{act.ask.map(([a, b]) => <button key={a} onClick={() => setReply(b)}>{a}</button>)}</div>}
      <div className={"talkbox" + (speaker ? "" : " narr")} onClick={tap}>
        {label && <b className={"nm " + speaker}>{label}</b>}
        <p aria-live="polite" aria-label={text}>{quiet ? text : <><span>{text.slice(0, shown)}</span><span className="rest" aria-hidden="true">{text.slice(shown)}</span></>}</p>
        {full && !ask && <ChevronDown className="more" size={22} />}
      </div>
    </div>
  );
}
