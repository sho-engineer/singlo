// アンコール: 勝ったあと、1曲まるごと歌う。敵も、点数も、ごほうびもない。
// 声が届いた長さだけ、出会った人がひとりずつ聴きに来る
import { noMic } from "./tally";
import { micWhy } from "./mic";
import { Oops } from "./Oops";
import { Rest, onCut, useAway } from "./Rest";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, Mic, Pause, Square, RotateCcw, Compass, Headphones } from "lucide-react";
import { arrange } from "../sound";
import { Ear } from "./ear";
import { STEP } from "../freescore";
import { microphone } from "../Player";
import { band } from "./band";
import { SONGS, lyric, wholeOf } from "./songs";
import { songOf, putSong } from "./songbook";
import { moodOf } from "./mood";
import { paint } from "./lane";
import { lit } from "./scene";
import { Stage } from "./Stage";
import { YtPane } from "./Yt";
import { guestsOf, comers } from "./people";
import { nameOf } from "./hero";
import { keyOf } from "./range";
import { Roll, named, told, widthOf } from "./ui";

export function Encore({ step, save, pick, gate, onNext, onBack }) {
  const own = pick.kind === "own", song = useMemo(() => (own ? songOf(pick.song.id) || pick.song : wholeOf(pick.song || SONGS[pick.key])), []), yt = own && song.src === "yt" && !!song.video, by = own ? song.by : song.artist,
    guests = useMemo(() => guestsOf(save.flags || [], step.ep), []), mood = useMemo(() => moodOf(song), []), you = nameOf(save), place = step.stage === "deep" ? "school" : lit(step.stage);
  const [phase, setPhase] = useState("ready"), [ui, setUi] = useState({}), [end, setEnd] = useState(null), [error, setError] = useState(""), [vErr, setVErr] = useState("");
  const lane = useRef(), player = useRef(), run = useRef(null), view = useRef({}), playing = useRef(false);
  const quit = () => { const r = run.current; run.current = null; if (!r) return; clearInterval(r.timer); r.eng?.stop(); r.stream?.getTracks().forEach((t) => t.stop()); r.ctx?.close(); };
  useEffect(() => quit, []);
  const [rest, setRest] = useState(null), stopAll = (why) => { quit(); player.current?.pauseVideo?.(); setRest(null); setPhase("ready"); if (why) setError(why); }, halt = () => run.current?.hold?.("hold"); // rest = ひと休み（Fight と同じ）
  useAway(() => { player.current?.pauseVideo?.(); if (run.current?.stream && !run.current.hold) return stopAll(); halt(); });
  view.current = { dead: true, hero: save.hero, stage: place, rain: mood === "shower", chorus: 1, mood, crowd: guests.map((g) => g[0]), come: end ? end.come : ui.come || 0, voice: phase === "sing" && ui.on ? 0.35 + (ui.meter || 0) * 0.6 : 0, joy: false };

  async function start() {
    if (run.current) return;
    const r = (run.current = { voice: 0, trace: [] });
    setError(""); setEnd(null);
    if (yt) { player.current?.seekTo?.(0, true); player.current?.playVideo?.(); }
    try {
      r.ctx = new AudioContext();
      await r.ctx.resume();
      r.stream = await microphone();
    } catch (e) {
      quit(); player.current?.pauseVideo?.(); setPhase("ready");
      noMic(); return setError(micWhy(e));
    }
    if (run.current !== r) return r.stream.getTracks().forEach((t) => t.stop());
    if (document.hidden) return stopAll();
    r.hold = (why) => { if (run.current !== r || r.held === "cut" || r.held === why) return; r.held = why || null; setRest(r.held); if (why) { r.ctx.suspend(); player.current?.pauseVideo?.(); } else { r.ctx.resume(); player.current?.playVideo?.(); } };
    onCut(r.stream, () => r.hold("cut")); r.ctx.onstatechange = () => { if (!r.held && !["running", "closed"].includes(r.ctx.state)) r.hold("hold"); };
    const ear = new Ear(r.ctx, r.stream, { gate: 0.004, hop: STEP }), phones = localStorage.rpgPhones === "1", key = own ? 0 : keyOf(song, save.voice).key, floor = gate || 0.012, from = own ? [] : song.lines.map((_, i) => song.notes.find((n) => n.i === i).t);
    if (!own) r.eng = song.bars ? band(r.ctx, song, { key, back: phones ? 0.6 : 0.42, guide: phones ? 0.3 : 0 }) : arrange(r.ctx, song, 0, key, 1, phones ? 1.1 : 0.8, phones ? 0.3 : 0);
    r.at = performance.now();
    setPhase("sing");
    r.timer = setInterval(() => {
      if (r.ctx.state !== "running") return;
      const pos = r.eng ? r.eng.beat() : null;
      for (const s of ear.read()) { r.rms = s.loud; r.on = Number.isFinite(s.pitch) && s.loud >= floor; r.trace.push(r.on ? s.pitch : NaN); if (r.trace.length > 130) r.trace.shift(); if (r.on) r.voice += STEP; }
      const rms = r.rms || 0, on = !!r.on;
      const come = comers(r.voice, guests.length), k = Math.floor(come);
      if (k !== r.k) { if (k > (r.k || 0)) r.seen = performance.now(); r.k = k; }
      paint(lane.current, r.trace);
      let i = pos == null ? -1 : from.findLastIndex((t) => t <= pos + 1); if (pos != null && i < 0) i = 0;
      setUi({ on, meter: Math.min(1, rms / (floor * 4)), come, line: i, pos, telop: performance.now() - r.at < 5200, news: k && performance.now() - r.seen < 2600 ? guests[k - 1][3] : null });
      if (pos != null && pos >= song.end + 0.5) finish();
    }, STEP * 1000);
  }
  function finish() {
    const r = run.current;
    if (!r) return;
    player.current?.pauseVideo?.();
    quit();
    const id = own ? song.id : pick.own, was = id && songOf(id), n = (was?.n || 0) + 1, come = Math.floor(comers(r.voice, guests.length));
    if (was && r.voice >= 10) putSong({ ...was, n });
    setEnd({ come, n: was && r.voice >= 10 ? n : 0, who: come ? guests[(n - 1) % come] : null });
    setPhase("result");
  }
  const leave = (f) => { quit(); player.current?.pauseVideo?.(); f(); };
  const row = ui.line >= 0 && !own ? lyric(song, ui.line) : null, soon = row && song.lines[ui.line + 1] ? lyric(song, ui.line + 1).map((q) => q.x).join("") : "";
  return (
    <div className={"rpg openb fighting encore in-" + (rest ? "halt" : phase) + (yt ? " with-yt" : "")}>
      {yt && <YtPane id={song.video} player={player} onState={(s) => { playing.current = s === 1; if (s === 1 && run.current?.held === "hold") run.current.hold(null); if (s === 0 && run.current) finish(); }} error={vErr} onError={setVErr} />}
      <div className="arena battle">
        <div className="enemy">
          <Stage read={() => view.current} names={["sing_" + save.hero.slice(-1), ...guests.map((g) => g[0])]} />
          {phase === "sing" && !rest && <>
            {ui.telop && <p className="telop"><b>{named(song.title)}</b>{by && <small>{by}</small>}<small>うた　{you}</small></p>}
            {ui.news && !ui.telop && <p className="came" key={ui.news} role="status">{ui.news}</p>}
          </>}
        </div>
        {phase === "sing" && !rest && <div className="singing">
          {row && <><p className="songline" style={{ "--n": widthOf(row.map((q) => q.x).join("")) }}>{row.map((q, k) => <span key={k} className={ui.pos >= q.t ? "sung" : ""}>{q.x}</span>)}</p><p className="nextline" style={{ "--n": widthOf(soon) }}>{soon || "　"}</p></>}
          <canvas ref={lane} className="voicelane" role="img" aria-label="自分の声の高さ" />
          <div className="lanefoot"><span className={ui.on ? "on" : ""}><i style={{ width: (ui.meter || 0) * 100 + "%" }} />{ui.on ? "声が届いています" : "声を待っています"}</span><button className="early" onClick={finish}><Square size={16} />歌い終わった</button></div>
        </div>}
        {phase === "ready" && <section className="slip split">
          <div className="hd"><small>アンコール</small><h2 className={widthOf(song.title) > 10 ? "songname long" : "songname"} style={{ "--n": widthOf(song.title) }}>{named(song.title)}</h2>{by && <p className="singer">{by}</p>}</div>
          <Roll fit>
            <p className="lead"><span className="nb">1曲を最初から最後まで歌えます。</span><span className="nb">敵も点数もありません。</span></p>
            <p className="tip"><Headphones size={20} /><span>{own && !yt ? "伴奏と歌詞は、カラオケアプリなどでご用意ください。なくても歌えます。" : "伴奏はイヤホンで聴くのがおすすめです。"}</span></p>
          </Roll>
          {error && <Oops text={error} />}
          <div className="acts"><button className="go" onClick={start}><Mic size={20} />歌う</button><button className="quietbtn" onClick={() => leave(onBack)}>戻る</button></div>
        </section>}
        {phase === "result" && end && <section className="slip split result">
          <Roll>
            <div className="sungcard"><small>うた　{you}</small><b>{named(song.title)}</b>{by && <small>{by}</small>}{end.n > 0 && <span className="stamp">{end.n}回目</span>}</div>
            <blockquote className="thanks"><small>{end.who ? end.who[2] : "ロロ"}</small>{told(end.who ? end.who[4] : "聴いてるだけの夜もいいね。")}</blockquote>
          </Roll>
          <div className="acts"><button className="go" onClick={() => leave(onNext)}><Compass size={24} />冒険を続ける</button><button className="quietbtn" onClick={() => { setUi({}); setEnd(null); setPhase("ready"); }}><RotateCcw size={17} />もう一度歌う</button></div>
        </section>}
        {rest && <Rest cut={rest === "cut"} onGo={() => run.current?.hold?.(null)} onAgain={() => stopAll()} onQuit={() => leave(onBack)} quit="アンコールをやめる" />}
        {phase === "sing" && !rest && <button className="close" aria-label="一時停止" onClick={halt}><Pause /></button>}
        {phase === "ready" && <button className="close" aria-label="アンコールをやめる" onClick={() => leave(onBack)}><X /></button>}
      </div>
    </div>
  );
}
