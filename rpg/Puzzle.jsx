// 謎解き: 数字の錠・声の錠・手の錠・隠れたことば・しおり・口の形・客席。まわりを調べて考え、困ったらヒントを順に開ける
import { cut, loadFoley } from "./foley";
import React, { useId, useEffect, useRef, useState } from "react";
import { X, Search, Lightbulb, ChevronUp, ChevronDown, Mic, Square, Hand } from "lucide-react";
import { Ear } from "./ear";
import { microphone } from "../Player";
import { voiceLock, sameWord } from "./core";
import { beat } from "./Echo";
import { Backdrop, art, tallScreen, told } from "./ui";
import { LEFT, useAway } from "./Rest";

// しばらく手が止まるか、二度まちがえると、ロロのほうから声をかける（ミリ秒）。IDLE = 何もさわっていない、LONG = さわっていても解けていない
const IDLE = 20000, LONG = 75000, WRONG = 2;
const DONE = { word: "読めた", program: "わかった", lips: "読めた", crowd: "見つけた" };
export function Puzzle({ step, onSolve, onExit }) {
  const [seen, setSeen] = useState(null), [hint, setHint] = useState(0), [miss, setMiss] = useState(""), [open, setOpen] = useState(false);
  const Kind = { code: Code, voice: Voice, word: Word, knock: Knock, program: Program, lips: Lips, crowd: Crowd }[step.kind];
  // 手がかりやヒントを開いたとき、その文が画面の外に出ていたら、見える所まで動かす
  const side = useRef(), show = (q) => requestAnimationFrame(() => { const e = side.current?.querySelector(q); e?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }); // 折り目（breaks.js）が入って、行の数が決まってから
  // いまのヒントを見てから、どれだけ考えているか。次のヒントを開けたら、また数えなおす
  const [stuck, setStuck] = useState(false), t = useRef({}), touch = () => { t.current.hand = performance.now(); }, wrong = (m) => { if (m) t.current.bad++; setMiss(m); };
  useEffect(() => {
    if (open) return; t.current = { from: performance.now(), hand: performance.now(), bad: 0 }; setStuck(false);
    const id = setInterval(() => {
      const c = t.current, now = performance.now(); if (document.hidden) { c.from += 500; c.hand = now; return; }
      if (now - c.hand < IDLE && now - c.from < LONG && c.bad < WRONG) return;
      clearInterval(id); setStuck(true); if (document.activeElement?.tagName !== "INPUT") show(".hint");
    }, 500);
    return () => clearInterval(id);
  }, [hint, open]);
  useEffect(() => { if (seen != null || hint) show(".hint"); }, [seen, hint]); useEffect(() => { if (miss) show(".miss"); }, [miss]);
  return (
    <div className={"rpg puzzle k-" + step.kind}>
      <Backdrop name={step.bg} />
      <button className="close" aria-label="メニューへ戻る" onClick={onExit}><X /></button>
      <div className={"sheet" + (open ? " solved" : "")} onPointerDown={touch} onKeyDown={touch}>
        <div className="pz-main">
          <h1>{step.name}</h1>
          <p className="aim">{told(step.ask)}</p>
          {open ? (
            <div className="opened" role="status">
              <h2>{DONE[step.kind] || "開いた"}</h2>
              <button className="go" onClick={onSolve}>先へ進む</button>
            </div>
          ) : <Kind step={step} onRight={() => setOpen(true)} onWrong={wrong} />}
        </div>
        {!open && (
          <div className="pz-side" ref={side}>
            {miss && <p className="miss" role="status" key={miss + Math.random()}>{miss}</p>}
            <div className="looks">
              {step.look.map(([t], k) => <button key={t} aria-pressed={seen === k} onClick={() => setSeen(k)}><Search size={16} />{t}</button>)}
            </div>
            {seen != null && <p className="seen" role="status">{told(step.look[seen][1])}</p>}
            <div className={"hint" + (stuck ? " stuck" : "")}>
              <img src={art("lolo")} alt="" />
              <div>
                {step.hints.slice(0, hint).map((h) => <p key={h}>{h}</p>)}
                {stuck && <p className="ask" role="status">{hint >= step.hints.length ? "ぼくが解こうか？" : hint === step.hints.length - 1 ? "答え、言おうか？" : hint ? "もうひとつ、ヒントがあるよ。" : "迷ってる？　ヒントなら出せるよ。"}</p>}
                {hint < step.hints.length ? <button onClick={() => setHint(hint + 1)}><Lightbulb size={17} />{hint === step.hints.length - 1 ? "ロロに答えを聞く" : hint ? "もうひとつヒント" : "ロロにヒントを聞く"}</button> : <button onClick={() => setOpen(true)}>ロロに解いてもらう</button>}
              </div>
            </div>
          </div>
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
  const stop = useRef(() => {}), live = useRef(false);
  useEffect(() => () => stop.current(), []);
  useAway(() => { if (!live.current) return; stop.current(); onWrong(LEFT); });
  async function start() {
    let ctx, stream, timer, dead = false;
    const end = () => { dead = true; live.current = false; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); if (ctx && ctx.state !== "closed") ctx.close(); setOn(false); stop.current = () => {}; };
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
    if (document.hidden) { end(); return onWrong(LEFT); }
    live.current = true;
    const ear = new Ear(ctx, stream, { hop: 0.045 }), takes = [], t0 = ctx.currentTime;
    let run = [], quiet = 1;
    timer = setInterval(() => {
      for (const { pitch } of ear.read()) {
      const ok = Number.isFinite(pitch), last = takes.at(-1), mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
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
      }
      if (takes.length < 3 && ctx.currentTime - t0 < 15) return;
      end();
      const r = voiceLock(takes.length < 3 ? [...takes, ...Array(3 - takes.length).fill([])] : takes, step.answer);
      r.open ? onRight() : onWrong(r.measured ? "扉は聞いている。でも、形がちがう。" : `${takes.length}つしか聞こえなかった。1音ずつ区切ってのばそう。`);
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
// 手の錠: 八つの拍に合わせて叩く。叩かない所（休み）も、合図のうち
function Knock({ step, onRight, onWrong }) {
  const [state, setState] = useState("idle"), [at, setAt] = useState(-9), [hits, setHits] = useState([]);
  const run = useRef(null), sec = 60 / step.bpm;
  const stop = () => { const r = run.current; run.current = null; if (r) { clearInterval(r.timer); r.ctx.close(); } };
  useEffect(() => stop, []);
  useAway(() => { if (!run.current) return; stop(); setState("idle"); setAt(-9); setHits([]); onWrong(LEFT); });
  async function start() {
    stop();
    onWrong("");
    setHits([]);
    const r = (run.current = { ctx: new AudioContext(), list: new Set() });
    loadFoley(r.ctx);
    await r.ctx.resume();
    if (run.current !== r) return;
    r.t0 = r.ctx.currentTime + 0.35 + 4 * sec;
    for (let i = -4; i < 8; i++) beat(r.ctx, r.t0 + i * sec, false, i === -4 || i === 0);
    setState("run");
    r.timer = setInterval(() => {
      const u = (r.ctx.currentTime - r.t0) / sec;
      setAt(Math.floor(u + 0.12));
      if (u < 7.7) return;
      const got = step.answer.map((_, i) => r.list.has(i));
      stop();
      setState("idle");
      setAt(-9);
      got.every((x, i) => x === !!step.answer[i]) ? onRight() : onWrong(got.some(Boolean) ? "戸は動かない。叩かない丸もあるのかもしれない。" : "光る丸に合わせて、戸を叩こう。");
    }, 25);
  }
  function knock() {
    const r = run.current;
    if (!r?.t0) return;
    const u = (r.ctx.currentTime - r.t0) / sec, i = Math.round(u);
    cut(r.ctx, "tap", r.ctx.destination);
    if (i < 0 || i > 7 || Math.abs(u - i) > 0.42) return;
    r.list.add(i);
    setHits([...r.list]);
  }
  useEffect(() => {
    const f = (e) => { if (e.key === " " && run.current) { e.preventDefault(); if (!e.repeat) knock(); } };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, []);
  return (
    <div className="knock">
      <div className="plank" role="img" aria-label={`八つの丸。叩いた丸 ${hits.length}`}>{step.answer.map((v, i) => <i key={i} className={(v ? "dent " : "") + (at === i ? "now " : "") + (hits.includes(i) ? "hit" : "")} />)}</div>
      {state === "run" && at < 0 && at > -5 && <p className="lead" role="status">{-at}</p>}
      {state === "run" ? <button className="go" onPointerDown={knock}><Hand size={20} />叩く</button> : <button className="go" onClick={start}><Hand size={20} />{hits.length ? "もう一度" : "拍を鳴らす"}</button>}
    </div>
  );
}
function Program({ step, onRight, onWrong }) {
  const [pick, setPick] = useState(null);
  return (
    <div className="program">
      <h2>{step.board.title}</h2>
      <ol>{step.board.rows.map(([t, name], i) => <li key={i}><button aria-pressed={pick === i} onClick={() => setPick(i)}><span>{t}</span>{name ? <b>{name}</b> : <b className="blot" aria-label="黒くぬられた名前" />}</button></li>)}</ol>
      <button className="go" disabled={pick == null} onClick={() => (pick === step.answer ? onRight() : onWrong("時間が合わない。"))}>この人だ</button>
    </div>
  );
}
// 口の形 [横, 縦]。あいうえおの5つ
const LIP = { あ: [27, 23], い: [36, 6], う: [11, 11], え: [31, 13], お: [18, 19] };
const Mouth = ({ v }) => {
  const id = useId(), [w, h] = LIP[v] || [22, 0.8], W = w + 9, k = h * 1.33, inner = `M${51 - W} 35C${50 - w * 0.62} ${35 - k} ${50 + w * 0.62} ${35 - k} ${49 + W} 35C${50 + w * 0.62} ${35 + k} ${50 - w * 0.62} ${35 + k} ${51 - W} 35Z`;
  return (
    <svg viewBox="0 0 100 70" aria-hidden="true">
      <defs>
        <linearGradient id={id + "u"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#c9736a" /><stop offset="1" stopColor="#8f3b41" /></linearGradient>
        <linearGradient id={id + "l"} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#a84a4c" /><stop offset=".55" stopColor="#d98279" /><stop offset="1" stopColor="#b55d58" /></linearGradient>
        <radialGradient id={id + "s"}><stop offset="0" stopColor="#8c4c37" stopOpacity=".5" /><stop offset="1" stopColor="#8c4c37" stopOpacity="0" /></radialGradient>
        <clipPath id={id + "c"}><path d={inner} /></clipPath>
      </defs>
      <ellipse cx="50" cy={35 + h + 17} rx={W * 0.62} ry="5.5" fill={`url(#${id}s)`} />
      <path d={`M46.5 ${22 - h}Q45.5 ${17 - h} 46 ${11 - h}M53.5 ${22 - h}Q54.5 ${17 - h} 54 ${11 - h}`} stroke="#b87a5c" strokeWidth="1" fill="none" opacity=".55" />
      <path d={`M${50 - W} 35C${50 - W * 0.62} ${31 - h} ${38} ${25 - h} 44.6 ${25.4 - h}Q50 ${28.4 - h} 55.4 ${25.4 - h}C62 ${25 - h} ${50 + W * 0.62} ${31 - h} ${50 + W} 35C${50 + w * 0.6} ${35 - k} ${50 - w * 0.6} ${35 - k} ${50 - W} 35Z`} fill={`url(#${id}u)`} />
      <path d={`M${50 - W} 35C${50 - w * 0.62} ${35 + k} ${50 + w * 0.62} ${35 + k} ${50 + W} 35C${50 + W * 0.58} ${35 + h * 1.25 + 14} ${50 - W * 0.58} ${35 + h * 1.25 + 14} ${50 - W} 35Z`} fill={`url(#${id}l)`} />
      <path d={inner} fill="#2b0a14" />
      {h > 3 && <g clipPath={`url(#${id}c)`}>
        <rect x={50 - w} y="0" width={w * 2} height={35 - h * 0.34} rx="2.5" fill="#f7efe4" /><rect x={50 - w} y={33 - h * 0.34} width={w * 2} height="2" fill="#c9b7ad" />
        {h > 9 && <ellipse cx="50" cy={35 + h * 0.95} rx={w * 0.66} ry={h * 0.5} fill="#b9525a" />}
      </g>}
      <path d={`M${50 - W * 0.34} ${35 + h + 6}Q50 ${35 + h + 8.6} ${50 + W * 0.34} ${35 + h + 6}`} stroke="#ffd9c9" strokeWidth="1.7" strokeLinecap="round" fill="none" opacity=".8" />
    </svg>
  );
};
function Lips({ step, onRight, onWrong }) {
  const [k, setK] = useState(0), n = step.mouths.length;
  useEffect(() => { const id = setInterval(() => setK((x) => (x + 1) % (n + 2)), 620); return () => clearInterval(id); }, []);
  return (
    <div className="lips">
      <div className="bigmouth" role="img" aria-label={"口の動き　" + step.mouths.map((v) => ({ あ: "大きく開く", い: "横に引く", う: "小さく丸く", え: "横に広く", お: "丸く開く" })[v]).join("、")}>{k < n ? <Mouth key={k} v={step.mouths[k]} /> : <Mouth />}</div>
      <ol aria-hidden="true">{step.mouths.map((v, i) => <li key={i} className={k === i ? "now" : ""}><Mouth v={v} /></li>)}</ol>
      <div className="picks">{step.words.map((w, i) => <button key={w} onClick={() => (i === step.answer ? onRight() : onWrong("口の形が合わない。"))}>{w}</button>)}</div>
    </div>
  );
}
// 満員の客席。笑っている口は光り、ひとりだけ、光っていない
const ROWS = 6, QUIET = [1, 3]; // うしろから2列目、左から4番目
function Crowd({ onRight, onWrong }) {
  const [cols] = useState(() => (tallScreen() || innerHeight < 421 ? 7 : 9)); // 小さい画面では、指で押せる大きさにする
  return (
    <div className="crowd" style={{ "--n": cols }} role="group" aria-label="客席">
      {Array.from({ length: ROWS }, (_, r) => <div key={r} style={{ "--r": r }}>{Array.from({ length: cols }, (_, c) => { const odd = r === QUIET[0] && c === QUIET[1], v = (r * 7 + c * 5) % 4; return (
        <button key={c} className={"seat h" + v + (odd ? " odd" : "")} style={{ "--d": ((r * 13 + c * 29) % 17) * 0.05 + "s" }} aria-label={`うしろから${r + 1}列目、左から${c + 1}番目${odd ? "　口が光っていない" : ""}`} onClick={() => (odd ? onRight() : onWrong("この人は、笑っている。"))}>
          <svg viewBox="0 0 60 60" aria-hidden="true"><path className="body" d="M4 60Q6 43 22 40V34H38V40Q54 43 56 60Z" /><ellipse className="head" cx="30" cy="21" rx="14.5" ry="17" /><path className="hair" d={["M14 22Q12 3 30 3Q48 3 46 22Q43 11 30 11Q17 11 14 22Z", "M13 34Q9 3 30 3Q51 3 47 34L43 20Q38 11 30 11Q21 11 17 20Z", "M15 18Q16 4 30 4Q45 4 45 18Q38 9 30 12Q22 9 15 18Z", "M14 21Q13 3 31 3Q47 4 46 19Q54 20 53 37Q46 31 46 21Q40 10 30 11Q18 11 14 21Z"][v]} />
            {odd ? <path className="shut" d="M24.5 29H35.5" /> : <path className="laugh" d="M21 25H39Q38 36 30 36Q22 36 21 25Z" />}</svg>
        </button>); })}</div>)}
    </div>
  );
}
