// 八つ数えて、入る: 陸の太鼓が八つ鳴り、八つ消える。つぎの「いち」で、声か手で叩く
import React, { useEffect, useRef, useState } from "react";
import { X, Mic, Hand } from "lucide-react";
import { Ear } from "./ear";
import { microphone } from "../Player";
import { entryOf } from "./duel";
import { beat } from "./Echo";
import { Backdrop, art, told } from "./ui";
import { LEFT, useAway } from "./Rest";

export function Count({ step, onDone, onExit }) {
  const [state, setState] = useState("ready"), [n, setN] = useState(null), [marks, setMarks] = useState([]), [error, setError] = useState(""), [flash, setFlash] = useState(null);
  const run = useRef(null), sec = 60 / step.bpm, good = marks.filter((m) => m.ok).length;
  const stop = () => { const r = run.current; run.current = null; if (!r) return; clearInterval(r.timer); r.stream?.getTracks().forEach((t) => t.stop()); r.ctx?.close(); };
  useEffect(() => stop, []);
  const halt = () => { stop(); setState("ready"); setN(null); setFlash(null); setMarks([]); setError(LEFT); }; useAway(() => run.current?.hit && halt());
  // 数えられたら、そこからバンドが入る（入れた手ごたえ）
  function fill(ctx, t) {
    for (const k of [0, 1, 2, 3]) beat(ctx, t + k * sec, true, k % 2 === 0);
    for (const [k, list] of [[0, [45, 57, 60, 64]], [2, [41, 53, 57, 60]]]) for (const p of list) { const o = ctx.createOscillator(), g = ctx.createGain(), a = t + k * sec; o.type = "triangle"; o.frequency.value = 440 * 2 ** ((p - 69) / 12); g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(0.13, a + 0.02); g.gain.exponentialRampToValueAtTime(0.0008, a + sec * 2); o.connect(g).connect(ctx.destination); o.start(a); o.stop(a + sec * 2 + 0.05); }
  }
  async function start(voice) {
    stop();
    const r = (run.current = { voice });
    setError(""); setFlash(null); setMarks([]);
    try { r.ctx = new AudioContext(); await r.ctx.resume(); if (voice) r.stream = await microphone(); } catch { stop(); setState("ready"); return setError("マイクを使えません。「手で叩く」なら、マイクなしで続けられます。"); }
    if (run.current !== r) return r.stream?.getTracks().forEach((t) => t.stop());
    if (document.hidden) return halt();
    const ctx = r.ctx, ear = r.stream && new Ear(ctx, r.stream, { gate: 0.007 });
    let round = 0, t0, got, near = 0;
    const begin = (at) => { t0 = at; got = null; near = 0; for (let i = 0; i < 8; i++) beat(ctx, t0 + i * sec, true, i % 4 === 0); };
    r.hit = () => { const d = ctx.currentTime - (t0 + 16 * sec); if (got == null && d > -2.2 * sec && d < 1.4) got = d; };
    begin(ctx.currentTime + 0.5);
    setState("run");
    r.timer = setInterval(() => {
      const now = ctx.currentTime, k = Math.floor((now - t0) / sec), d = now - (t0 + 16 * sec);
      setN(k < 0 || k > 16 ? null : { k, round });
      if (r.stream && d > -2 * sec && got == null) {
        for (const s of ear.read()) { near = Number.isFinite(s.pitch) ? near + 1 : 0; if (near >= 3 && got == null) got = d - s.back - 0.11; } // 3回続けて声になった、その始まり
      } else ear?.skip();
      if (got == null && d < 1.3) return;
      if (r.shown === round) { if (d > 4.2 * sec) { round++; if (round >= step.rounds) { stop(); setState("done"); setN(null); return; } setFlash(null); begin(now + 0.4); } return; }
      r.shown = round;
      const e = got == null ? { ok: false, word: voice ? "声が聞こえなかった" : "間に合わなかった", tag: voice ? "声なし" : "遅れた" } : entryOf(got);
      setMarks((m) => [...m, e]);
      setFlash(e);
      if (e.ok) fill(ctx, t0 + 17 * sec);
    }, 30);
  }
  useEffect(() => {
    const f = (e) => { if ((e.key === " " || e.key === "Enter") && run.current?.hit && !e.target.closest("button")) { e.preventDefault(); run.current.hit(); } };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, []);
  // 消えている八つのうち、数字を見せる数。回を追うごとに減る
  const silent = n && n.k >= 8 && n.k < 16, show = n && (n.k < 8 ? n.k + 1 : n.k < 16 ? (n.k - 8 < [8, 4, 0][n.round] ? n.k - 7 : "") : "いち");
  return (
    <div className="rpg counting" onPointerDown={() => run.current?.hit?.()}>
      <Backdrop name={step.bg} />
      <img className="actor a-riku" src={art("riku")} alt="" />
      <button className="close" aria-label="メニューへ戻る" onClick={() => { stop(); onExit(); }}><X /></button>
      <section className="slip">
        <h2>{step.name}</h2>
        {state === "ready" && <p className="aim">{told(step.lead)}</p>}
        {state !== "ready" && <div className={"beats" + (silent ? " silent" : "")} aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} className={n && n.k % 8 >= i && n.k < 16 ? "on" : ""} />)}</div>}
        {state === "run" && <p className={"bignum" + (n?.k >= 16 ? " now" : "")} aria-live="off">{flash ? <span className={flash.ok ? "ok" : ""} role="status">{flash.word}</span> : <b key={n?.k}>{show}</b>}</p>}
        {state === "done" && <p className="aim" role="status">{good === step.rounds ? "三回とも、うまく合った。" : good ? `${step.rounds}回のうち、${good}回うまく合った。` : "きょうは合わなかった。……それでも、最後まで数えた。"}</p>}
        <ol className="rounds" aria-label="結果">{Array.from({ length: step.rounds }, (_, i) => <li key={i} className={marks[i] ? (marks[i].ok ? "ok" : "no") : ""}>{marks[i]?.tag || marks[i]?.word || i + 1}</li>)}</ol>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="acts">
          {state === "ready" && <><button className="go" onClick={() => start(true)}><Mic size={20} />声を出す</button><button onClick={() => start(false)}><Hand size={19} />手で叩く</button></>}
          {state === "run" && !run.current?.stream && <button className="go" onPointerDown={(e) => { e.stopPropagation(); run.current?.hit?.(); }}><Hand size={20} />ここで叩く</button>}
          {state === "done" && <><button className="go" onClick={onDone}>先へ進む</button><button onClick={() => setState("ready")}>もう一度</button></>}
        </div>
      </section>
    </div>
  );
}
