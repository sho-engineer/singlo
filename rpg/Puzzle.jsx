// 謎解き: 数字の錠・声の錠・隠れたことば。まわりを調べて考え、困ったらヒントを順に開ける
import React, { useEffect, useRef, useState } from "react";
import { X, Search, Lightbulb, ChevronUp, ChevronDown, Mic, Square } from "lucide-react";
import { yin } from "../sound";
import { microphone } from "../Player";
import { voiceLock, sameWord } from "./core";
import { Backdrop, art } from "./ui";

export function Puzzle({ step, onSolve, onExit }) {
  const [seen, setSeen] = useState(null), [hint, setHint] = useState(0), [miss, setMiss] = useState(""), [open, setOpen] = useState(false);
  const Kind = { code: Code, voice: Voice, word: Word }[step.kind];
  return (
    <div className="rpg puzzle">
      <Backdrop name={step.bg} />
      <button className="close" aria-label="表紙へもどる" onClick={onExit}><X /></button>
      <div className="sheet">
        <h1>{step.name}</h1>
        <p className="aim">{step.ask}</p>
        {open ? (
          <div className="opened" role="status">
            <h2>{step.kind === "word" ? "読めた" : "開いた"}</h2>
            <button className="go" onClick={onSolve}>先へ進む</button>
          </div>
        ) : (
          <>
            <Kind step={step} onRight={() => setOpen(true)} onWrong={setMiss} />
            {miss && <p className="miss" role="status" key={miss + Math.random()}>{miss}</p>}
            <div className="looks">
              {step.look.map(([t], k) => <button key={t} aria-pressed={seen === k} onClick={() => setSeen(k)}><Search size={16} />{t}</button>)}
            </div>
            {seen != null && <p className="seen" role="status">{step.look[seen][1]}</p>}
            <div className="hint">
              <img src={art("lolo")} alt="" />
              <div>
                {step.hints.slice(0, hint).map((h) => <p key={h}>{h}</p>)}
                {hint < step.hints.length ? <button onClick={() => setHint(hint + 1)}><Lightbulb size={17} />{hint === step.hints.length - 1 ? "ロロに答えを聞く" : hint ? "もうひとつヒント" : "ロロにヒントを聞く"}</button> : <button onClick={() => setOpen(true)}>ロロに解いてもらう</button>}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
function Code({ step, onRight, onWrong }) {
  const [d, setD] = useState([0, 0, 0]);
  const turn = (k, by) => setD(d.map((v, i) => (i === k ? (v + by + 10) % 10 : v)));
  return (
    <div className="lock">
      {d.map((v, k) => (
        <div key={k} className="dial">
          <button aria-label={`${k + 1}つ目の数字を増やす`} onClick={() => turn(k, 1)}><ChevronUp /></button>
          <b>{v}</b>
          <button aria-label={`${k + 1}つ目の数字を減らす`} onClick={() => turn(k, -1)}><ChevronDown /></button>
        </div>
      ))}
      <button className="go" onClick={() => (d.join("") === step.answer ? onRight() : onWrong("錠は動かない。"))}>まわす</button>
    </div>
  );
}
function Word({ step, onRight, onWrong }) {
  const [v, setV] = useState("");
  return (
    <form className="word" onSubmit={(e) => { e.preventDefault(); sameWord(v, step.answer) ? onRight() : onWrong(v.trim() ? "ちがうみたい。" : "気づいたことばを書いてみよう。"); }}>
      <ol className="paper">{step.paper.map((l) => <li key={l}>{l}</li>)}</ol>
      <label>隠れたことば<input value={v} onChange={(e) => setV(e.target.value)} maxLength={20} autoComplete="off" /></label>
      <button className="go">これだ</button>
    </form>
  );
}
// 1音ずつ、声が安定するまで聞きとる（約0.7秒の声が集まったら次へ）
function Voice({ step, onRight, onWrong }) {
  const [on, setOn] = useState(false), [mids, setMids] = useState([]);
  const stop = useRef(() => {});
  useEffect(() => () => stop.current(), []);
  async function start() {
    let ctx, stream, timer, dead = false;
    const end = () => { dead = true; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); if (ctx && ctx.state !== "closed") ctx.close(); setOn(false); stop.current = () => {}; };
    stop.current = end;
    onWrong("");
    setMids([]);
    setOn(true);
    try {
      ctx = new AudioContext();
      await ctx.resume();
      stream = await microphone();
    } catch {
      end();
      return onWrong("マイクを使えません。ブラウザのマイク許可を確認してください。");
    }
    if (dead) return stream.getTracks().forEach((t) => t.stop());
    const an = ctx.createAnalyser(), buf = new Float32Array(2048), takes = [], t0 = ctx.currentTime;
    an.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(an);
    let run = [], quiet = 1;
    timer = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      const { pitch } = yin(buf, ctx.sampleRate), ok = Number.isFinite(pitch), last = takes.at(-1), mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
      if (!ok) { quiet++; if (quiet > 4) run = []; }
      else {
        // 高さが動いたら、次の音として数えなおす
        if (run.length && Math.abs(pitch - mid(run)) > 1.2) run = [];
        run.push(pitch);
        const moved = !last || quiet > 4 || Math.abs(mid(run) - mid(last)) > 1;
        if (run.length >= 14 && moved) { takes.push(run); run = []; quiet = 0; setMids(takes.map(mid)); }
        else if (run.length >= 14) run = run.slice(-6);
        if (moved === false) quiet = 0;
      }
      if (takes.length < 3 && ctx.currentTime - t0 < 15) return;
      end();
      const r = voiceLock(takes.length < 3 ? [...takes, ...Array(3 - takes.length).fill([])] : takes, step.answer);
      r.open ? onRight() : onWrong(r.measured ? "扉は聞いている。でも、形がちがう。" : `${takes.length}つしか聞こえなかった。1音ずつ、区切ってのばそう。`);
    }, 45);
  }
  const lo = Math.min(...mids), hi = Math.max(...mids, lo + 4);
  return (
    <div className="ear">
      <div className="tones" role="img" aria-label={`聞こえた音 ${mids.length} / 3`}>{[0, 1, 2].map((k) => <i key={k} className={mids[k] != null ? "on" : on && k === mids.length ? "now" : ""} style={mids[k] != null ? { bottom: 14 + ((mids[k] - lo) / (hi - lo)) * 66 + "%" } : undefined} />)}</div>
      <button className="go" onClick={() => (on ? stop.current() : start())}>{on ? <><Square size={17} />止める</> : <><Mic size={20} />三つの音を歌う</>}</button>
    </div>
  );
}
