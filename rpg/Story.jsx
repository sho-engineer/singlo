// 物語の画面: 背景・立ち絵・吹き出し・音。台本は ep1.js などの1行ずつ
import React, { useEffect, useRef, useState } from "react";
import { X, FastForward, ChevronDown, NotebookPen, Volume2, VolumeX, ScrollText } from "lucide-react";
import { WHO, CLUES } from "./story";
import { tuneAt, tunesOf } from "./bgm";
import { amb } from "./amb";
import { conf, still } from "./config";
import { HERO_NAME } from "./hero";
import { Backdrop, art } from "./ui";
import { NOBODY, ahead } from "./later";
import { dropLine, keepLine, lineOf } from "./line";

const INSIDE = { counter: ["shihan"], "cg-drum": ["riku"] }; // 背景の絵の中にいる人
const LOOKS = ["joyriku", "joyai"]; // 台本に look とある行だけ、その表情にする。主人公は oh（おどろく）と low（うつむく）
const QUIET = { hero_f: "hero_f2" }; // ふだんは口を閉じた顔。台本に joy とある行だけ、笑った顔
// 1行の文。男の子の主人公の言い方（m）、まだ自分の歌を歌っていないときの言い方（ns）
export const textOf = ([, raw, act = {}], { name, hero, song }) => ((!song && act.ns) || (hero === "hero_m" && act.m) || raw).replaceAll("{name}", name).replaceAll("{song}", song || "あの歌");
// 立ち絵: 同じ場所のなかで、最後に話した人（show は、語りの途中で見せる人）
export function actorAt(lines, i, end) {
  const from = lines.slice(0, i + 1).findLastIndex((l) => l[2]?.bg), bg = lines[from]?.[2].bg;
  let who = null;
  for (const [sp, , act = {}] of lines.slice(Math.max(0, from), i + 1)) {
    if (act.mem) { who = null; continue; }
    const next = act.show || (sp && !NOBODY.includes(sp) ? sp : null);
    if (!next || (next === "noise" && who?.startsWith("foe-"))) continue; // 敵の声は、いま見えている敵の絵のまま
    who = next;
  }
  if (INSIDE[bg]?.includes(who)) return null;
  return who === "mio" && end && bg === "roof" ? "mio2" : who;
}
const toEnd = (e) => { if (e) e.scrollTop = e.scrollHeight; }; // 読んだ文は、いちばん新しいところから見せる
export function Story({ step, name, named = true, hero, song, clues, rain, tune, onName, onClue, onDone, onExit }) {
  const [i, setI] = useState(() => lineOf(step)), [calling, setCalling] = useState(named ? name : ""), [sure, setSure] = useState(""), /* 名乗った名前。もう一度たしかめている間だけ入る */ [typed, setTyped] = useState({ n: 0 }), [reply, setReply] = useState(null), [fresh, setFresh] = useState(null), [log, setLog] = useState(false), [sound, setSound] = useState(amb.on);
  const lines = step.lines, line = lines[i], [who, , act = {}] = line, info = { name, hero, song }, text = sure ? act.name.replaceAll("{name}", sure) : reply ? reply.replaceAll("{name}", name) : textOf(line, info), gone = useRef(false);
  // 選択肢の返事は、次の行の話し手が答える
  const speaker = reply ? lines[i + 1]?.[0] ?? who : who, bg = lines.slice(0, i + 1).findLast((l) => l[2]?.bg)?.[2].bg || "street";
  const wet = rain && !lines.slice(0, i + 1).some((l) => l[2]?.dry), quiet = still() || !conf().text, shown = typed.text === text ? typed.n : 0, /* 前のセリフの文字数を持ち越さない */ full = quiet || shown >= text.length, ask = full && !reply && act.ask, naming = full && act.name && onName && !sure, checking = full && !!sure, actor = actorAt(lines, i, step.id === "end");
  useEffect(() => {
    setTyped({ text, n: 0 });
    if (quiet) return;
    const id = setInterval(() => setTyped((t) => { if (t.n >= text.length) { clearInterval(id); return t; } return { text, n: t.n + 1 }; }), 38 / (conf().text || 1));
    return () => clearInterval(id);
  }, [i, reply, sure]);
  useEffect(() => {
    setFresh(act.clue && !clues.includes(act.clue) ? act.clue : null);
    onClue(act.clue);
    act.se && amb.se(act.se);
  }, [i]);
  const music = tuneAt(step, i, tune);
  useEffect(() => { amb.scene(bg, wet, music); }, [bg, wet, music]);
  useEffect(() => { const id = setTimeout(() => amb.warm(tunesOf(step, tune)), 1200); return () => clearTimeout(id); }, []);
  // 次に出てくる絵を、先に読んでおく
  useEffect(() => { if (QUIET[hero]) new Image().src = art(QUIET[hero]); ahead(step, hero); return () => amb.leave(); }, []);
  const done = () => { if (gone.current) return; gone.current = true; dropLine(); onDone(); };
  useEffect(() => keepLine(step, i), [i]);
  // 話の終わり: 文が出きったら、余韻を残さずに切る
  useEffect(() => {
    if (!act.cut || !full || log) return;
    const id = setTimeout(done, quiet ? 6000 : act.cg ? 4200 : 1500);
    return () => clearTimeout(id);
  }, [i, full, log]);
  function tap() {
    if (log) return setLog(false);
    if (!full) return setTyped({ text, n: text.length });
    if (ask || naming || checking) return;
    setReply(null);
    i + 1 < lines.length ? setI(i + 1) : done();
  }
  useEffect(() => {
    const k = (e) => { if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button, input")) { e.preventDefault(); tap(); } };
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  });
  // 名前を聞かれる行（name）。まだ名乗っていない人が場面を飛ばしたら、そこまで進んで止まる。もう一度飛ばせば、はじめの名前のまま進む
  // 名乗ったあと、聞き返される。「はい」で決まり、「書き直す」で、書いた名前のまま戻る
  const answer = (e) => { e.preventDefault(); setSure(calling.trim() || HERO_NAME[hero]); }, settle = () => { onName(sure); setSure(""); setI(i + 1); };
  function skip() {
    if (sure) onName(sure);
    const k = named || !onName ? -1 : lines.findIndex((l, j) => j > i && l[2]?.name);
    lines.slice(0, k < 0 ? undefined : k).forEach((l) => onClue(l[2]?.clue));
    if (k < 0) return done();
    setReply(null); setI(k);
  }
  const label = speaker === "me" ? name : WHO[speaker], pan = act.pan ?? (INSIDE[bg]?.includes(speaker) ? 74 : INSIDE[bg] && actor ? 20 : undefined);
  if (act.cg) return <div className="rpg story cg" onClick={tap}><Backdrop name={act.cg + (hero === "hero_m" ? "_m" : "_f")} /></div>;
  return (
    <div className={"rpg story " + (reply ? "" : act.fx || "") + (act.mem ? " mem" : "")}>
      <Backdrop name={bg} pan={pan} />
      <button className="scene" aria-label="次へ" onClick={tap} />
      {actor && <img key={actor} className={"actor a-" + actor + (actor.startsWith("foe-") ? " a-foe" : "") + (speaker && speaker !== "me" ? "" : " rest")} src={art(actor + (LOOKS.includes(act.look + actor) ? "_" + act.look : ""))} alt="" />}
      {speaker === "me" && <img className={"actor me a-" + hero + (act.look && !reply ? " turned" : "")} src={art(act.look && !reply ? hero + "_" + act.look : (!act.joy && QUIET[hero]) || hero)} alt="" />}
      {act.mem && <div className="film" aria-hidden="true"><i /><i /></div>}
      <div className="top">
        <button aria-label={sound ? "音を消す" : "音を出す"} aria-pressed={sound} onClick={() => { setSound(amb.toggle()); amb.on && amb.scene(bg, wet, music); }}>{sound ? <Volume2 size={19} /> : <VolumeX size={19} />}</button>
        <button aria-label="読んだ文を見る" onClick={() => setLog(!log)}><ScrollText size={19} /></button>
        <button aria-label="場面を飛ばす" onClick={skip}><FastForward size={18} /><span>場面を飛ばす</span></button>
        <button aria-label="メニューへ戻る" onClick={onExit}><X size={20} /></button>
      </div>
      {fresh && <p className="found" role="status"><NotebookPen size={17} />手帳に書きとめた「{CLUES[fresh][0]}」</p>}
      {ask && <div className="asks">{act.ask.map(([a, b, m]) => <button key={a} onClick={() => setReply(b)}>{(hero === "hero_m" && m) || a}</button>)}</div>}
      {naming && <form className="asks naming" onSubmit={answer}>
        <label><span>名前</span><input value={calling} maxLength={8} placeholder={HERO_NAME[hero]} autoComplete="off" enterKeyHint="done" onChange={(e) => setCalling(e.target.value)} /></label>
        <button>「{calling.trim() || HERO_NAME[hero]}です」</button>
      </form>}
      {checking && <div className="asks sure"><button onClick={settle}>「はい」</button><button onClick={() => setSure("")}>書き直す</button></div>}
      <output className="sr">{label ? label + "。" : ""}{text}</output>{/* 画面の読み上げ用。1文字ずつ出る字は、とぎれて読まれるので、文をまとめて渡す */}
      <div className={"talkbox" + (speaker ? " by-" + speaker : " narr")} onClick={tap}>
        {label && <b className={"nm " + speaker}>{label}</b>}
        <p aria-label={text}>{quiet ? text : <><span>{text.slice(0, shown)}</span><span className="rest" aria-hidden="true">{text.slice(shown)}</span></>}</p>
        {full && !ask && !naming && !checking && !act.cut && <ChevronDown className="more" size={22} />}
      </div>
      {log && <div className="veil" onClick={tap}><section className="slip backlog" role="dialog" aria-label="読んだ文" ref={toEnd}>{lines.slice(0, i + 1).filter((l) => l[1]).map((l, k) => <p key={k}><b>{l[0] === "me" ? name : WHO[l[0]] || ""}</b><span>{textOf(l, info)}</span></p>)}</section><small className="tapclose">押すと閉じます</small></div>}
    </div>
  );
}
