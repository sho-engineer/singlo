// ロロのまねっこ: 戦いの最後の一撃。笛の音のひとふしを、自分の高さで返す。自分の番は、何も鳴らさない
// その前に、短い山場がある: 敵が最後の力をふりしぼる（cry）→ 歌がかき消される（mute）→ ロロが前に出る（call）。押すと、すぐ次へ進む
import { noMic } from "./tally";
import { micWhy } from "./mic";
import { Oops } from "./Oops";
import { LEFT, onCut, useAway } from "./Rest";
import React, { useEffect, useRef, useState } from "react";
import { X, Mic, Flame, Drum, Ear as EarMark } from "lucide-react";
import { Ear } from "./ear";
import { microphone } from "../Player";
import { SONGS, lyric } from "./songs";
import { matchEcho, entryOf, lampOf } from "./duel";
import { flute } from "./flute";
import { lit } from "./scene";
import { Stage } from "./Stage";
import { art, widthOf } from "./ui";
import { amb } from "./amb";

const LEAD = { cry: ["mute", 2700], mute: ["call", 2300], call: ["ready", 3000] }; // 山場の、次の場面と長さ（ミリ秒）
const mid = (a) => [...a].sort((x, y) => x - y)[a.length >> 1], TAIL = 0.75, LAG = 0.05;
// 拍の音: 木（まねっこの合図）と太鼓（八つ数える）
export function beat(ctx, at, drum, strong) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = drum ? "sine" : "triangle";
  o.frequency.setValueAtTime(drum ? 170 : strong ? 1250 : 940, at);
  o.frequency.exponentialRampToValueAtTime(drum ? 56 : 700, at + (drum ? 0.24 : 0.05));
  g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(drum ? (strong ? 0.75 : 0.5) : 0.24, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0006, at + (drum ? 0.3 : 0.07));
  o.connect(g).connect(ctx.destination); o.start(at); o.stop(at + 0.34);
}
// 声の立ち上がり: 3つ続けて声になった、最初の時刻
export const onset = (samples, from = -1.2) => { for (let i = 0; i + 2 < samples.length; i++) if (samples[i].t >= from && [0, 1, 2].every((k) => Number.isFinite(samples[i + k].p))) return samples[i].t; return null; };
const SAY = {
  plain: ["さいごは、ぼくのまねっこ。きみの声の高さでだいじょうぶ。", EarMark, "お手本のあとに、同じ形で歌う"],
  count: ["お手本が終わったら、太鼓が八つ。そのあとの八つは、心の中で。つぎの「いち」から歌って。", Drum, "八つ数えて、頭から入る"],
  lamp: ["一度目は、ふつうの声で。二度目は、灯を消さない小さな声で。", Flame, "小さな声でもう一度"],
};
export function Echo({ step, save, onDone, onExit }) {
  const song = SONGS[step.echo], last = song.lines.length - 1, first = step.boss ? last - 1 : last, base = song.notes.find((n) => n.i === first).t, sec = 60 / song.bpm,
    notes = song.notes.filter((n) => n.i >= first).map((n) => ({ ...n, t: n.t - base })), span = notes.at(-1).t + notes.at(-1).len, trick = step.trick || "plain", rows = [...new Set(notes.map((n) => n.i))].map((i) => lyric(song, i).map((q) => ({ ...q, t: q.t - base })));
  const [phase, setPhase] = useState(step.last ? "cry" : "ready"), [ui, setUi] = useState({}), [say, setSay] = useState(SAY[trick][0]), [error, setError] = useState(""), [tries, setTries] = useState(0), [turn, setTurn] = useState(0);
  const run = useRef(null), scene = useRef(), canvas = useRef(), usual = useRef(null), view = useRef({}), seen = useRef({ samples: [], off: 0 });
  const stop = () => { const r = run.current; run.current = null; if (!r) return; clearInterval(r.timer); r.hush?.(); r.stream?.getTracks().forEach((t) => t.stop()); r.ctx?.close(); };
  useEffect(() => stop, []);
  useEffect(() => { if (!run.current) paint(canvas.current, notes, span, {}); }, [!!LEAD[phase]]); // 山場が終わると、枠の大きさが変わる
  // 山場。敵の一撃で歌が途切れ、しんとしたところへ、ロロが出てくる
  const lead = LEAD[phase], go = () => lead && setPhase(lead[0]);
  useEffect(() => {
    if (!lead) return; const ids = [setTimeout(go, lead[1])], at = (ms, f) => ids.push(setTimeout(f, ms)); let calm = () => {};
    if (phase === "cry") { calm = amb.tension(); at(60, () => { scene.current?.foe("rage"); amb.se("rage"); }); at(1450, () => { scene.current?.foe("strike"); amb.se("heavy"); }); at(1690, () => scene.current?.hurt(1)); }
    if (phase === "call") { scene.current?.lend(); scene.current?.play("guard"); amb.se("stand"); }
    return () => { ids.forEach(clearTimeout); calm(); };
  }, [phase]);
  const halt = (why) => { stop(); setUi({}); setSay(why); setPhase(tries || turn ? (turn ? "next" : "again") : "ready"); };
  useAway(() => run.current?.stream && halt(LEFT));
  view.current = { hp: lead ? 0.2 : 0, foe: step.foeArt, boss: step.boss, hero: save.hero, stage: phase === "hit" ? lit(step.stage) : step.stage, chorus: lead && phase !== "call" ? 0 : 1, pale: phase === "mute" ? 1 : phase === "cry" ? 0.5 : 0, eat: phase === "mute" ? 1 : 0, menace: phase === "cry" ? 0.7 : 0, rage: phase === "cry", down: phase === "mute" ? 2 : 0, dead: phase === "hit" && !!ui.hit, voice: ui.on ? 0.5 : 0 };

  async function start(k = turn) {
    if (run.current) return;
    const r = (run.current = {});
    setError(""); setSay(""); seen.current = { samples: [], off: 0 };
    try {
      r.ctx = new AudioContext();
      await r.ctx.resume();
      r.stream = await microphone();
    } catch (e) {
      stop();
      setPhase("ready");
      noMic(); return setError(micWhy(e));
    }
    if (run.current !== r) return r.stream.getTracks().forEach((t) => t.stop());
    if (document.hidden) return halt(LEFT);
    onCut(r.stream, () => run.current === r && halt("マイクが切れちゃった。つなぎ直してみて。"));
    const ctx = r.ctx, long = Math.ceil(span / 4) * 4, demo = ctx.currentTime + 0.35, small = trick === "lamp" && k > 0, ear = new Ear(ctx, r.stream, { gate: small ? 0.004 : 0.007 });
    // 二度目（小さな声）は、お手本なしで合図から
    const call = small ? demo : demo + long * sec, lead = trick === "count" ? 16 : 4, mine = call + lead * sec, end = mine + span * sec + TAIL;
    if (!small) r.hush = flute(ctx, ctx.destination, notes, { at: demo, sec, gain: 0.5 });
    for (let i = 0; i < (trick === "count" ? 8 : 4); i++) beat(ctx, call + i * sec, trick === "count", i % 4 === 0);
    setPhase("run");
    const samples = seen.current.samples;
    r.timer = setInterval(() => {
      const now = ctx.currentTime, t = now - mine;
      if (t > -1.6) {
        for (const s of ear.read()) samples.push({ t: t - s.back - LAG, p: s.pitch, rms: s.rms });
        // 出だしの高さは自由なので、いままでの声とのずれの真ん中に合わせて、線を描く
        const d = samples.map((s) => { const n = notes.find((x) => s.t - 0.1 >= x.t * sec && s.t - 0.1 < (x.t + x.len) * sec); return n && Number.isFinite(s.p) ? s.p - n.p : NaN; }).filter(Number.isFinite);
        if (d.length) seen.current.off = mid(d);
      }
      const part = now < demo + long * sec && !small ? "demo" : t < 0 ? "call" : "mine", c = Math.floor((now - call) / sec);
      paint(canvas.current, notes, span, { pos: part === "demo" ? (now - demo) / sec : part === "mine" ? t / sec : null, demo: part === "demo", samples, off: seen.current.off, sec, small, usual: usual.current });
      setUi({ part, pos: part === "demo" ? (now - demo) / sec : part === "mine" ? t / sec : -1, n: part === "call" && c >= 0 ? (trick === "count" ? (c % 8) + 1 : 4 - c) : null, silent: trick === "count" && c >= 8, on: Number.isFinite(samples.at(-1)?.p) });
      if (now < end) return;
      stop();
      judge(samples, small, k);
    }, 40);
  }
  function judge(samples, small, k) {
    const voiced = samples.filter((s) => s.t >= 0 && Number.isFinite(s.p)), res = matchEcho(samples, notes, sec), heard = voiced.length / (samples.filter((s) => s.t >= 0 && s.t < span * sec).length || 1);
    let ok = res.pass, word = "";
    if (trick === "count") { const e = entryOf(onset(samples)); ok = res.pass && e.ok; word = e.ok ? "" : e.word; }
    if (small) { const l = lampOf(voiced.map((s) => s.rms), usual.current, heard); ok = l.ok && (res.pass || (res.score >= 0.4 && res.dir >= 0.5)); word = l.ok ? "" : l.word; }
    // 灯の一度目: ふつうの声の大きさを覚えて、二度目へ
    if (trick === "lamp" && !small && ok) { usual.current = mid(voiced.map((s) => s.rms)); setTurn(1); setPhase("next"); amb.se("good"); return setSay("いいね。こんどは、ささやくくらいの声で。灯がともるよ。"); }
    const n = tries + 1;
    if (ok || n >= 3) {
      setPhase("hit");
      setSay(ok ? "" : "ぼくもいっしょに歌うよ。");
      // ふたりの声が光になって飛び、当たったところで、敵がほどける
      setUi({}); scene.current?.finish("#ffd98c"); scene.current?.lend(); amb.se("finish");
      const land = setTimeout(() => { scene.current?.hit(220); amb.se("hit3"); setUi({ hit: ok ? (small ? "灯がともった" : trick === "count" ? "頭から歌えた" : "響きあった") : "ふたりの声が重なった" }); }, 900);
      return void (run.current = { hush: () => clearTimeout(land), timer: setTimeout(() => { run.current = null; onDone({ ok, tries: n }); }, 3000) });
    }
    setTries(n);
    setPhase("again"); amb.se("bad");
    setSay(word ? word + "。もう一回。" : heard < 0.35 ? "声が聞こえなかったよ。もう一回。" : res.dir < 0.5 ? "上がるところと下がるところ。形をまねしてみて。" : "おしい！　もう一回。");
  }
  const Icon = SAY[trick][1], text = ui.part === "demo" ? "お手本" : ui.part === "mine" ? (turn ? "小さな声で" : "きみの番") : ui.n ? ui.n : "";
  return (
    <div className={"rpg battle echoing is-" + phase + (lead ? " leading" : "") + (ui.part ? " p-" + ui.part : "")}>
      <div className="enemy" onClick={lead ? go : undefined}>
        <Stage read={() => view.current} api={scene} names={["sing_" + save.hero.slice(-1), step.foeArt]} />
        {!lead && <h2 className="echohead"><Icon size={22} aria-hidden="true" />まねっこ<small>{SAY[trick][2]}</small></h2>}
        {phase === "cry" && <div className="keepon truth lastcry" role="status"><small>{step.enemy}</small><b>{step.last[0]}</b></div>}
        {phase === "call" && <div className="cutin lolocut" role="status"><img src={art("lolo_lend")} alt="" /><div><small>ロロと</small><b>まねっこ</b></div></div>}
        {phase === "hit" && ui.hit && <p className="strike rainbow big" role="status">{ui.hit}</p>}
      </div>
      <div className="singing">
        {lead && <button className="leadin" onClick={go} aria-label="次へ">{phase === "call" ? <span className="lolosay"><img src="/rpg/lolo.webp" alt="ロロ" /><span>{step.last[1]}</span></span> : <span className="narrate">{phase === "cry" ? <>{step.enemy}が、<span className="nb">最後の力をふりしぼる。</span></> : <>歌が、かき消された。<span className="nb">あとひと声が、届かない。</span></>}</span>}</button>}
        {say ? <p className="lolosay" role="status"><img src="/rpg/lolo.webp" alt="" /><span>{say}</span></p> : <p className="whose" aria-live="polite">{text === ui.n && ui.n ? <b key={ui.n} className={"beatno" + (ui.silent ? " silent" : "")}>{ui.silent && ui.n > 4 && tries === 0 ? "・" : ui.n}</b> : text}</p>}
        <canvas ref={canvas} className="board" role="img" aria-label="お手本のひとふしと、自分の声" />
        {rows.map((r, i) => <p key={i} className="songline" style={{ "--n": widthOf(r.map((q) => q.x).join("")) }}>{r.map((q, k) => <span key={k} className={ui.pos >= q.t ? "sung" : ""}>{q.x}</span>)}</p>)}
        {error && <Oops text={error} />}
        <div className="acts">
          {(lead || ["ready", "next", "again"].includes(phase)) && <button className="go" onClick={() => start()}><Mic size={20} />{lead || phase === "ready" ? "まねっこをはじめる" : phase === "next" ? "小さな声で歌う" : "もう一回"}</button>}
          {phase !== "hit" && <button className="quietbtn" onClick={() => { stop(); onDone({ ok: false, tries, skipped: true }); }}>まねっこを飛ばす</button>}
        </div>
      </div>
      <button className="close" aria-label="戦いをやめる" onClick={() => { stop(); onExit(); }}><X /></button>
    </div>
  );
}
// 音の形。お手本は金色、合っている声はミント色。小さな声のときは、灯か泡になる。二行の歌がせまい所に入らないときは、一行ずつ大きく出す
function paint(c, notes, span, { pos = null, demo, samples = [], off = 0, sec = 0.5, small, usual }) {
  if (!c) return;
  const s = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, g = c.getContext("2d");
  if (c.width !== Math.round(w * s)) c.width = Math.round(w * s);
  if (c.height !== Math.round(h * s)) c.height = Math.round(h * s);
  g.setTransform(s, 0, 0, s, 0, 0);
  g.clearRect(0, 0, w, h);
  const short = Math.min(...notes.map((n) => n.len)), pages = [...new Set(notes.map((n) => n.i))].map((i) => { const l = notes.filter((n) => n.i === i); return [l[0].t, l.at(-1).t + l.at(-1).len]; }), one = pages.length < 2 || (short / span) * (w - 28) >= 22;
  let k = 0;
  if (!one && pos != null) while (k + 1 < pages.length && pos >= pages[k][1]) k++;
  const [from, to] = one ? [0, span] : pages[k], step = (short / (to - from)) * (w - 28), size = Math.max(12, Math.min(17, step * 0.72));
  const ps = notes.map((n) => n.p), lo = Math.min(...ps) - 2.6, hi = Math.max(...ps) + 2.2, x = (b) => 14 + ((b - from) / (to - from)) * (w - 28), y = (p) => h - 24 - ((Math.max(lo, Math.min(hi, p)) - lo) / (hi - lo)) * (h - 44), T = Math.max(9, Math.min(17, h * 0.085));
  for (const n of notes) {
    if (n.t < from || n.t >= to) continue;
    const mine = samples.filter((q) => q.t - 0.1 >= n.t * sec && q.t - 0.1 < (n.t + n.len) * sec && Number.isFinite(q.p)), good = mine.filter((q) => Math.abs(q.p - off - n.p) <= 1), l = x(n.t) + 1.5, r = x(n.t + n.len) - 2.5, done = pos != null && pos >= n.t;
    g.fillStyle = demo && done ? "#f3cf86" : "rgba(182,168,255,.34)";
    if (demo && done && pos < n.t + n.len) { g.shadowColor = "#ffd98c"; g.shadowBlur = 16; }
    g.beginPath(); g.roundRect(l, y(n.p) - T / 2, Math.max(T, r - l), T, T / 2); g.fill();
    g.shadowBlur = 0;
    if (good.length && !demo) { g.fillStyle = "#85f7dc"; const k = Math.min(1, (good.length * 0.04) / (n.len * sec * 0.7)); g.beginPath(); g.roundRect(l, y(n.p) - T / 2, Math.max(T, (r - l) * k), T, T / 2); g.fill(); }
    if (small && mine.length > 2) {
      const loud = usual && mid(mine.map((q) => q.rms)) / usual > 0.8, cx = (l + r) / 2, cy = y(n.p) - T - 7;
      if (loud) { g.strokeStyle = "rgba(196,234,255,.8)"; g.lineWidth = 1.5; g.beginPath(); g.arc(cx, cy - 2, 7, 0, 7); g.stroke(); }
      else { const q = g.createRadialGradient(cx, cy, 0, cx, cy, 18); q.addColorStop(0, "rgba(255,240,196,.95)"); q.addColorStop(0.35, "rgba(255,190,92,.6)"); q.addColorStop(1, "rgba(255,160,60,0)"); g.fillStyle = q; g.fillRect(cx - 18, cy - 18, 36, 36); g.fillStyle = "#fff2c8"; g.beginPath(); g.moveTo(cx, cy - 10); g.quadraticCurveTo(cx + 6, cy, cx, cy + 6); g.quadraticCurveTo(cx - 6, cy, cx, cy - 10); g.fill(); }
    }
    g.font = `800 ${size}px "Noto First", "Noto Sans JP Variable", sans-serif`; g.textAlign = "center"; g.textBaseline = "top"; g.lineWidth = 4; g.lineJoin = "round"; g.strokeStyle = "rgba(8,14,34,.9)"; g.fillStyle = done ? "#fff" : "#c9cfe6";
    g.strokeText(n.x, (l + r) / 2, y(n.p) + T / 2 + 3); g.fillText(n.x, (l + r) / 2, y(n.p) + T / 2 + 3);
  }
  // 自分の声の線
  g.strokeStyle = "#e9fff8"; g.lineWidth = 2.6; g.lineCap = "round"; g.beginPath();
  for (let i = 1; i < samples.length; i++) { const a = samples[i - 1], b = samples[i]; if (a.t < from * sec || b.t > to * sec || !Number.isFinite(a.p) || !Number.isFinite(b.p) || Math.abs(a.p - b.p) > 4) continue; g.moveTo(x(a.t / sec), y(a.p - off)); g.lineTo(x(b.t / sec), y(b.p - off)); }
  g.stroke();
  if (pos != null && pos >= from - 0.01 && pos <= to) { g.fillStyle = "#fff6df"; g.fillRect(x(pos) - 1, 6, 2, h - 12); }
}
