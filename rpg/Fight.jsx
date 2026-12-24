// 自分の歌で戦う。伴奏は、公式プレーヤーのYouTubeか、ほかの音（カラオケアプリ・楽器・伴奏なし）。
// 戦いは、マイクに入った歌声だけで進む。正解のメロディがないので「原曲どおりか」は測らない（画面にもそう書く）
import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, Mic, Headphones, Square, Check, Flag, Minus, Plus, Rewind, FastForward, Video, Speaker, AudioLines, MicVocal } from "lucide-react";
import { yin } from "../sound";
import { STEP } from "../freescore";
import { gradeOf } from "../phrase";
import { NAMES } from "../technique";
import { TECH_COLOR } from "../fx";
import { pitchBoard } from "../pitch";
import { microphone } from "../Player";
import { UNIT, loadGuide, saveGuide, guideFromVoice, GuideMatch, VideoClock } from "../ytguide";
import { strike, SPECIAL } from "./core";
import { statsOf, levelOf, damageTaken, reward, nameOf } from "./hero";
import { calibrate, CALIBRATE, Phraser, LEVELS, WAVES, waveAt, openReward } from "./open";
import { PRAISE, summary } from "./feel";
import { HUSH, HEAVY, LONG, KEEP_ROW, Span, hushResult, hushPower } from "./duel";
import { putSong, clock } from "./songbook";
import { feelOf, WILD } from "./hue";
import { Hue, Truth, reach } from "./Hue";
import { lit, clear as dry } from "./scene";
import { moodOf } from "./mood";
import { Stage, still, foeLook } from "./Stage";
import { YtPane, Finder } from "./Yt";
import { Result } from "./Finale";
import { paint } from "./lane";
import { Face, Roll, art, named, widthOf } from "./ui";

const MUTE = true; // 伴奏が消える時間に、公式プレーヤーの消音（mute / unMute）を使う。false にすると、動画には触れず「声を切らさない」戦いだけになる
const LEAD = 12; // サビの何秒前から流すか
const LAG = 0.12; // マイクの遅れの見当（秒）
const RANK = { easy: 1, normal: 2, hard: 3 };
const WEAK = { noise: "plain", "foe-pair": "wide", "foe-horn": "guard", "foe-rope": "swift", "foe-cymbal": "guard", "foe-eight": "swift", "foe-jelly": "plain", "foe-hand": "wide", "foe-lips": "plain" };
const total = (notes) => notes.reduce((s, n) => s + n.len, 0);

export function Fight({ step, level = "normal", save, song: given, onEnd, onWon, onExit, onBack }) {
  const [song, setSong] = useState(given), [whole, setWhole] = useState(!!step?.boss), yt = song.src === "yt" && !!song.video; // whole = 1番まるごと。話のさいごの戦いは、はじめからこちら
  // サビに印のない動画は、頭から流すしかないので、1番まるごとになる
  const story = !!step, rank = step?.rank || RANK[level], long = whole || (yt && song.hook == null), full = story ? Math.round(step.hp * HEAVY * (long ? LONG : 1)) : 0, startHp = story ? Math.max(1, Math.round(full * (save.damage?.[step.id] ?? 1))) : 0;
  const foeOf = (i) => { if (story) return { ...WAVES.find((w) => w.id === (WEAK[step.foeArt] || "plain")), name: step.enemy, from: step.from, hp: full, attack: step.foe, art: step.foeArt, feel: step.feel }; const w = waveAt(i, level); return { ...w, art: foeLook(w.id, save), feel: WILD[w.id] }; };
  const [phase, setPhase] = useState("ready"), // ready → tune → loud? → sing → result
    [find, setFind] = useState(given.src === "yt" && !given.video), [own, setOwn] = useState(false), [ui, setUi] = useState({}), [cut, setCut] = useState(null), [result, setResult] = useState(null), [error, setError] = useState(""), [vErr, setVErr] = useState("");
  const st = statsOf(save.xp, save.equip), hero = levelOf(save.xp).level, bg = step?.stage || "rain", mood = useMemo(() => moodOf(song), [song.title, song.by, song.hue]); // mood = 歌の景色。サビで舞台に広がる
  const scene = useRef(), lane = useRef(), view = useRef({}), player = useRef(), run = useRef(null), playing = useRef(false), spent = useRef(false), tick = useRef(null), seen = useRef(null), guide = useRef(null), book = useRef(given);
  tick.current ||= new VideoClock();
  const change = (patch) => { book.current = { ...book.current, ...patch }; setSong(book.current); putSong(book.current); };
  // 動画のいまの秒。届く間隔が粗いので、間は端末の時計で補う
  const time = () => { const t = player.current?.getCurrentTime?.(); if (!Number.isFinite(t)) return null; if (t !== seen.current) { seen.current = t; tick.current.info({ currentTime: t, playerState: playing.current ? 1 : 2 }); } return tick.current.time(); };
  const sound = (on) => { if (MUTE) player.current?.[on ? "unMute" : "mute"]?.(); };
  const quit = () => { const r = run.current; run.current = null; if (!r) return; if (r.muted) sound(true); clearInterval(r.timer); cancelAnimationFrame(r.raf); clearTimeout(r.cutTimer); try { r.rec?.state !== "inactive" && r.rec?.stop(); } catch { /* 停止済み */ } r.stream?.getTracks().forEach((t) => t.stop()); r.ctx?.close(); };
  useEffect(() => quit, []);
  useEffect(() => { guide.current = null; if (yt) loadGuide(song.video).then((g) => { guide.current = g || null; setOwn(!!g); }); }, [song.video, yt]);
  // 画面を離れたら、動画も測定も止める（裏での再生はしない）
  useEffect(() => {
    const f = () => { if (document.hidden) { player.current?.pauseVideo?.(); run.current?.ctx?.suspend(); } else run.current?.ctx?.resume(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
  const read = () => (phase === "sing" ? view.current : { hp: story ? startHp / full : 1, boss: step?.boss, foe: step?.foeArt || "noise", hero: save.hero, stage: bg, pale: 1 });

  const head = song.hook != null && !whole ? Math.max(0, song.hook - LEAD) : 0, cue = () => player.current?.seekTo?.(head, true); // どこから流すか
  async function start() {
    if (run.current) return;
    const r = (run.current = { voice: [] });
    setError(""); setResult(null);
    if (yt) { if (song.hook != null || spent.current) cue(); player.current?.playVideo?.(); } // 押した直後でないと再生が始まらない
    try {
      r.ctx = new AudioContext();
      await r.ctx.resume();
      r.stream = await microphone();
    } catch {
      quit();
      player.current?.pauseVideo?.();
      setPhase("ready");
      return setError("マイクを使えません。ブラウザのマイク許可を確認してください。");
    }
    if (run.current !== r) return r.stream.getTracks().forEach((t) => t.stop());
    if (yt && (song.hook != null || spent.current) && time() > head + 2) cue(); // 許可を待つ間に進んだ分を戻す
    const an = r.ctx.createAnalyser(), buf = new Float32Array(2048);
    an.fftSize = 2048;
    r.ctx.createMediaStreamSource(r.stream).connect(an);
    r.read = () => { an.getFloatTimeDomainData(buf); const x = yin(buf, r.ctx.sampleRate, 0.004); return { pitch: Number.isFinite(x.pitch) ? x.pitch : NaN, rms: Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length) }; };
    tune();
  }
  // 歌う前の数秒で、伴奏の回り込みの大きさを測る
  function tune() {
    const r = run.current, room = [];
    setPhase("tune");
    setUi({ left: CALIBRATE });
    clearInterval(r.timer);
    r.timer = setInterval(() => {
      if (r.ctx.state !== "running") return;
      if (yt && !playing.current) return; // 伴奏が鳴ってから測る
      room.push(r.read());
      const left = CALIBRATE - room.length * STEP;
      setUi((u) => (Math.ceil(left) === u.left ? u : { left: Math.ceil(left) }));
      if (left > 0) return;
      clearInterval(r.timer);
      const c = calibrate(room);
      r.gate = c.gate;
      r.alone = c.alone;
      if (!c.clear) return setPhase("loud");
      if (yt && !head) cue(); // 頭から歌うときは、測り終えてから、もう一度はじめに戻す
      fight();
    }, STEP * 1000);
  }
  function fight() {
    const r = run.current, quiet = still(), ph = new Phraser(r.gate), trace = [], hook = yt ? book.current.hook : null, match = yt && guide.current ? new GuideMatch(guide.current) : null, queue = [...HUSH[rank]], go = new Span({ long, hook, end: book.current.end ?? null, video: yt });
    let wave = 0, foe = foeOf(0), hp = story ? startHp : foe.hp, me = st.hp, mp = st.mp, down = false, note = null, next = 0, id = 0, last = 0,
      chorus = hook != null ? false : null, charge = 0, hush = null, soon = 0, sung = 0, hushes = 0, kept = 0, clear = false, near = null, telop = performance.now(), heart = feelOf(foe, hp / foe.hp), truth = null, seenAt = 0, cutEnd = 0;
    Object.assign(r, { scores: [], phrases: [], techs: {}, beaten: 0, foes: [], ph, match });
    if (r.alone && window.MediaRecorder) try { r.chunks = []; r.rec = new MediaRecorder(r.stream); r.rec.ondataavailable = (e) => e.data.size && r.chunks.push(e.data); r.rec.start(); r.recAt = r.ctx.currentTime; } catch { r.rec = null; }
    setPhase("sing");
    const later = (f, ms) => setTimeout(() => run.current === r && f(), ms), flash = (x, ms) => { setCut(x); cutEnd = performance.now() + ms; clearTimeout(r.cutTimer); r.cutTimer = setTimeout(() => setCut(null), ms); }, telling = () => truth && (!seenAt || performance.now() - seenAt < 3000); // 本音が出ているあいだは、ほかの演出を重ねない
    const take = (r.take = (p) => { r.scores.push(p.score); r.phrases.push({ ...p, end: r.ctx.currentTime - r.recAt }); });
    r.sum = () => ({ hp, kept, hushes, clear });
    r.enter = () => { if (chorus) return; if (yt) { const t = time(); if (t != null) { go.hook = Math.max(0, Math.round((t - 0.4) * 10) / 10); go.end = null; change({ hook: go.hook, end: null }); } } sabi(); };
    const sabi = () => { chorus = true; go.sabi(); telop = performance.now() + 1500; flash({ sabi: true }, 1300); }; // 曲の題字は、「サビだ」が消えてから
    // 歌いきるまで、敵は倒れない。サビの途中で終わらせない
    function hit(d) {
      hp = story ? go.cut(hp, d, full, hushes > 0) : Math.max(0, hp - d);
      scene.current?.hit(d);
      if (story && !go.over && near == null && hp <= go.least(full)) near = performance.now();
      const now = feelOf(foe, hp / foe.hp); // 見せかけの気持ちがはがれて、本音が見える
      if (now.hue !== heart.hue) { heart = now; if (now.say) { truth = now; seenAt = 0; } }
      if (hp) return;
      if (story) { clear = true; hush = null; soon = 0; return; }
      r.beaten++; r.foes.push(foe.id); next = performance.now() + 1700;
    }
    const hurt = (n, guard) => { if (n) later(() => { me = Math.max(0, me - n); scene.current?.play(guard ? "guard" : "hit"); if (!me) down = true; }, 600); };
    function attack(p) {
      take(p);
      p.techs.forEach((t) => (r.techs[t] = (r.techs[t] || 0) + 1));
      if (!hp) return;
      const cast = mp >= 4 ? p.techs : [], weak = foe.hit(p), before = chorus === false, tie = reach(song.hue, heart.hue);
      const s = strike({ acc: p.score, grade: gradeOf(p.score), techs: cast, stars: save.stars, charge: before ? 0 : charge, hero: { level: hero, rec: story ? step.rec : 1 + wave, equip: save.equip }, boost: (weak ? 1.25 : 1) * (p.steady ? 1.15 : 1) * (before ? 0.5 : chorus ? 1.15 : 1) * (down ? 0.6 : 1) * tie.power });
      if (before) charge = Math.min(1, charge + p.score * 0.6); else charge = 0;
      if (s.special) { mp -= 4; if (!telling()) flash({ tech: s.special }, 850); }
      if (p.score >= 0.6) { down = false; mp = Math.min(st.mp, mp + 2); }
      if (p.techs.includes("shakuri")) me = Math.min(st.hp, me + 6); // なめらかな持ち上げで回復
      scene.current?.play(s.special ? "magic" : "attack");
      note = { id: ++id, grade: gradeOf(p.score), power: s.damage, text: before ? "声がたまる" : tie.power > 1 && p.score >= 0.45 ? "よく届いた" : weak ? "弱点に響いた" : p.move < 1 ? "もっとメロディを" : p.score >= 0.45 ? PRAISE[p.best] : "まだ遠い" };
      hit(s.damage);
      if (hp) { const n = damageTaken(p.score, foe.attack, st.def + st.spd / 2); hurt(n && p.long ? Math.ceil(n / 2) : n, p.long); } // のばす音の盾
    }
    // サビを（または1番を）歌いきった、その瞬間の一声
    function blow() {
      const power = go.blow(r.scores, full);
      if (!power || !hp) return;
      note = { id: ++id, grade: "rainbow", power, text: "歌いきった！", keep: true };
      scene.current?.play("magic");
      hit(power);
      if (hp) near = performance.now();
    }
    // 自分で「歌いきった」と決めたとき。動画なら、サビの終わりとして覚えて、次からは自動で決着がつく
    r.whole = () => { if (!story || !hp || go.over || !go.enough) return false; const t = yt && go.marked ? time() : null; if (t != null) change({ end: Math.round(t * 10) / 10 }); go.done(); blow(); return !hp; };
    function endHush() {
      const res = hushResult(hush.frames, STEP), power = Math.round(hushPower(res, hush.sec) * reach(song.hue, heart.hue).power);
      if (r.muted) { r.muted = false; sound(true); }
      hushes++; if (res.grade === "keep") kept++;
      note = { id: ++id, grade: { keep: "rainbow", cut: "red", gone: "blue" }[res.grade], power: power || null, text: KEEP_ROW[res.grade], keep: res.grade === "keep" };
      hush = null; sung = 0;
      if (power) { scene.current?.play("magic"); hit(power); } else hurt(Math.round(foe.attack * 1.3), false);
    }
    r.timer = setInterval(() => {
      if (r.ctx.state !== "running") return;
      const p = ph.add(r.read()), g = ph.all.at(-1), on = Number.isFinite(g.pitch), at = yt && playing.current ? time() : null;
      trace.push(g.pitch);
      if (trace.length > 130) trace.shift();
      r.meter = Math.min(1, g.rms / (r.gate * 4));
      if (at != null) { if (on) r.voice.push({ t: at - LAG, p: g.pitch }); match?.add(at - LAG, g.pitch, STEP); if (chorus === false && at >= hook - 0.1) sabi(); }
      if (on) sung += STEP;
      if (p) attack(p);
      if (story && hp && go.tick(STEP, { on, at, run: !yt || playing.current, wait: !!hush || soon > 0, ended: r.ended })) blow();
      if (hush) { hush.frames.push(on); if ((hush.left -= STEP) <= 0) endHush(); }
      else if (soon > 0) { if ((soon -= STEP) <= 0) { const sec = queue.length > 1 || story ? queue.shift() : queue[0]; hush = { sec, left: sec, frames: [] }; if (yt && MUTE && playing.current && !player.current?.isMuted?.()) { r.muted = true; sound(false); } } }
      else if (queue.length && on && hp && !next && !go.over && chorus !== false && sung >= (hushes ? 10 : 7) && !telling()) { soon = 1.3; scene.current?.play("guard"); }
    }, STEP * 1000);
    const draw = (now) => {
      if (run.current !== r) return;
      r.raf = requestAnimationFrame(draw);
      if (now - last < 33) return;
      last = now;
      if (next && now > next) { next = 0; wave++; foe = foeOf(wave); hp = foe.hp; heart = feelOf(foe); if (scene.current) scene.current.gone = 0; }
      const on = Number.isFinite(trace.at(-1)), at = yt ? time() : null;
      // 町の色: サビの前はうすく、サビで一気に戻る。印のない1番まるごとは、敵がほどけるほど戻る
      const pale = clear || chorus ? 0 : chorus === false ? 1 : story && long ? 0.35 + 0.6 * (hp / foe.hp) : sung || hushes ? 0 : 1, fine = !pale && mood && mood !== "shower";
      view.current = { hp: hp / foe.hp, dead: !hp && !story, boss: step?.boss, foe: foe.art, hero: save.hero, down, voice: on ? 0.35 + r.meter * 0.6 : 0, stage: clear ? lit(bg) : fine ? dry(bg) : bg, rain: !fine, eat: hush ? 1 : soon > 0 ? 0.45 : 0, chorus: 1 - pale, pale, mood };
      if (match && at != null) pitchBoard(lane.current, match.song, (at - LAG) / UNIT, match.hits, quiet); else paint(lane.current, trace, { off: ph.off, hush: !!hush });
      if (truth && !seenAt && !hush && !(soon > 0) && now > cutEnd) { seenAt = now; scene.current?.play("guard"); }
      const until = chorus === false && at != null ? hook - at : null;
      setUi({ hp, foe, me, mp, down, note, meter: r.meter, on, chorus, clear, charge, soon: soon > 0, hush: hush ? hush.left / hush.sec : null, until: until > 0 && until < 9 ? Math.ceil(until) : null, telop: now >= telop && now - telop < 5200, heart, truth: truth && seenAt && now - seenAt < 2800 ? truth : null, near: near && now - near < 3200 ? (go.over ? "more" : "loose") : null, whole: story && !go.over && go.enough });
    };
    r.raf = requestAnimationFrame(draw);
  }
  async function finish() {
    const r = run.current;
    if (!r || r.done || r.whole?.()) return; // 歌いきって勝ったときは、まねっこへ進むボタンに変わる
    r.done = true;
    const p = r.ph.close();
    if (p) r.take(p);
    clearInterval(r.timer);
    const blob = r.rec && r.rec.state !== "inactive" ? await Promise.race([new Promise((ok) => { r.rec.onstop = () => ok(new Blob(r.chunks, { type: r.rec.mimeType })); r.rec.stop(); }), new Promise((ok) => setTimeout(ok, 3000, null))]) : null;
    if (run.current !== r) return;
    // 歌っていない間に音が続いていたら、途中から伴奏が混ざったとみなす
    const gaps = r.ph.all.filter((f) => !Number.isFinite(f.pitch)).map((f) => f.rms).sort((a, b) => a - b);
    if ((gaps[gaps.length >> 1] || 0) > 0.012) r.alone = false;
    const s = r.sum(), won = story && s.hp === 0, list = r.phrases, heard = !!list.length, mood = summary(list), sec = list.reduce((a, x) => a + x.seconds, 0), was = book.current, first = !was.n,
      gain = story ? reward({ base: Math.round(step.xp * Math.min(1, sec / 12)), won, phrases: list.map((x) => ({ acc: x.score })), first: !save.won?.[step.id] }) : openReward(r.scores, r.beaten);
    if (first) gain.xp = Math.round(gain.xp * 1.1); // はじめての歌は、少し多い
    // 歌った自分の声を、次に歌うときのバーにする（この端末の中だけ）
    let bars = false;
    if (yt && r.voice.length) { const notes = guideFromVoice(r.voice); if (notes.length >= 8 && total(notes) >= 6 && (!guide.current || total(notes) >= total(guide.current.notes) * 0.7)) { bars = !guide.current; guide.current = { source: "self", offset: 0, notes }; saveGuide(song.video, guide.current).catch(() => {}); setOwn(true); } }
    player.current?.pauseVideo?.();
    spent.current = true;
    const same = r.match?.result(STEP) ?? null;
    quit();
    setCut(null);
    if (heard) change({ n: was.n + 1, best: mood ? Math.max(was.best ?? 0, mood.level) : was.best, keep: was.keep + s.kept, to: won && !was.to.includes(step.enemy) ? [...was.to, step.enemy] : was.to });
    const out = { kind: "own", title: song.title, by: song.by, won, heard, mood, blob, alone: r.alone, techs: r.techs, gain, from: hero, after: levelOf(save.xp + gain.xp), kept: [s.kept, s.hushes], same, bars, first, count: book.current.n, beaten: r.beaten, free: !story, left: s.hp, full, hue: song.hue, gate: r.gate };
    onEnd({ stay: true, won, left: story && !won ? s.hp / full : 1, gain, foes: r.foes, last: heard ? { title: song.title, kind: "own" } : null, open: heard ? { at: Date.now(), name: song.title, feel: mood?.level ?? null, beaten: story ? +won : r.beaten, v: 3 } : null });
    if (won) return onWon(out);
    setResult(out);
    setPhase("result");
  }
  const mark = () => { const t = time(); if (t == null) return setError("動画を流してから、押してください。"); setError(""); change({ hook: Math.max(0, Math.round(t * 10) / 10), end: null }); player.current?.pauseVideo?.(); };
  const jump = (d) => { const t = player.current?.getCurrentTime?.(); if (!Number.isFinite(t)) return; spent.current = true; player.current.seekTo(Math.max(0, t + d), true); player.current.playVideo?.(); };
  const leave = (f) => { quit(); player.current?.pauseVideo?.(); f(); };
  const n = ui.note, foe = ui.foe || foeOf(0), name = nameOf(save), arena = phase === "sing";
  return (
    <div className={"rpg openb fighting in-" + phase + (yt ? " with-yt" : "") + (ui.hush != null && arena ? " hush" : "")}>
      {/* プレーヤーは歌う前も戦いの間も同じ場所に置き、何も重ねない */}
      {yt && <YtPane key={song.video} id={song.video} player={player} onState={(s) => { playing.current = s === 1; tick.current.info({ playerState: s }); if (s === 0 && run.current) run.current.ended = true; }} error={vErr} onError={setVErr} onClose={phase === "ready" ? () => { playing.current = false; setVErr(""); change({ video: null, hook: null, end: null, src: "yt" }); setFind(true); } : null} />}
      <div className="arena battle">
        <div className="enemy">
          <Stage read={read} api={scene} names={["sing_" + save.hero.slice(-1), foe.art]} />
          {arena && <>
            <div className="foe"><b><AudioLines aria-hidden="true" />{foe.name}<Hue k={(ui.heart || feelOf(foe)).hue} foe /></b><small>弱点　{foe.weak}</small><div className="hp" role="meter" aria-label="敵の残り" aria-valuemin="0" aria-valuemax={foe.hp} aria-valuenow={ui.hp ?? foe.hp}><i style={{ width: ((ui.hp ?? foe.hp) / foe.hp) * 100 + "%" }} /></div></div>
            {ui.until != null && <p className="until" key={"until" + ui.until}>サビまで<b>{ui.until}</b></p>}
            {(ui.soon || ui.hush != null) && <div className="keepon" role="status"><b>{ui.hush == null ? (yt && MUTE ? "伴奏が、消える" : "声を、のみこみに来る") : "歌いつづけて"}</b>{ui.hush != null && <i><u style={{ width: ui.hush * 100 + "%" }} /></i>}</div>}
            {ui.truth && !ui.soon && ui.hush == null && <Truth feel={ui.truth} />}
            {ui.near && !ui.truth && !ui.soon && ui.hush == null && !ui.clear && <div className="keepon loose" role="status"><b>{ui.near === "loose" ? "ほどけはじめた" : "あと少し"}</b><small>{ui.near === "loose" ? "さいごまで、歌いきれ" : "つづきも、歌おう"}</small></div>}
            {n && <p key={"note" + n.id} className={"strike " + n.grade + (n.keep ? " big" : "")} role="status">{n.text}{n.power != null && <b>{n.power}</b>}</p>}
            {ui.telop && ui.until == null && !ui.soon && ui.hush == null && !ui.truth && !ui.near && <p className="telop" key={"telop" + ui.chorus}><b>{song.title}</b>{song.by && <small>{song.by}</small>}<small>うた　{name}</small><small><Hue k={song.hue} />{reach(song.hue, (ui.heart || {}).hue).word}</small></p>}
            <div className={"vital" + (ui.down ? " down" : "")}><Face hero={save.hero} /><b>{name}<small>Lv.{hero}</small></b>
              <span><small>HP<em>{ui.me ?? st.hp}/{st.hp}</em></small><i role="meter" aria-label="自分のHP" aria-valuemin="0" aria-valuemax={st.hp} aria-valuenow={ui.me ?? st.hp}><u style={{ width: ((ui.me ?? st.hp) / st.hp) * 100 + "%" }} /></i></span>
              <span className="mp"><small>MP<em>{ui.mp ?? st.mp}/{st.mp}</em></small><i role="meter" aria-label="自分のMP" aria-valuemin="0" aria-valuemax={st.mp} aria-valuenow={ui.mp ?? st.mp}><u style={{ width: ((ui.mp ?? st.mp) / st.mp) * 100 + "%" }} /></i></span></div>
          </>}
          {cut && (cut.sabi ? <div className="sabicut" role="status"><b>サビだ</b></div> : <div className="cutin" style={{ "--c": TECH_COLOR[cut.tech] }} role="status"><img src={art(save.hero)} alt="" className={save.hero} /><div><small>{NAMES[cut.tech]}</small><b>{SPECIAL[cut.tech]}</b></div></div>)}
        </div>
        {arena && <div className="singing">
          <canvas ref={lane} className="voicelane" role="img" aria-label="自分の声の高さ" />
          <div className="lanefoot"><span className={ui.on ? "on" : ""}><i style={{ width: (ui.meter || 0) * 100 + "%" }} />{ui.on ? "声が届いています" : "声を待っています"}</span>
            {ui.clear ? <button className="go" onClick={finish}><MicVocal size={20} />さいごの、まねっこへ</button> : <>{!ui.chorus && <button className="flag" onClick={() => run.current?.enter()}><Flag size={16} />ここからサビ</button>}<button className={story && !ui.whole ? "early" : ""} onClick={finish}>{ui.whole ? <Check size={18} /> : <Square size={16} />}{ui.whole ? (ui.chorus ? "サビを歌いきった" : "歌いきった") : "歌い終わった"}</button></>}
          </div>
        </div>}
        {phase === "ready" && <section className="slip split">
          <div className="hd"><small>{story ? step.enemy + "との戦い" : "好きな曲で戦う"}</small><h2 className="songname" style={{ "--n": widthOf(song.title) }}>{named(song.title)}</h2>{song.by && <p className="singer">{song.by}</p>}</div>
          <Roll>
          {startHp < full && <p className="carry">前に歌った分は残っています（敵の残り {Math.round((startHp / full) * 100)}%）</p>}
          {!yt && <div className="levels" role="group" aria-label="伴奏">
            <button aria-pressed={song.src === "yt"} onClick={() => { change({ src: "yt" }); setFind(!song.video); }}><Video size={20} />YouTube<small>この画面で流す</small></button>
            <button aria-pressed={song.src === "out"} onClick={() => { change({ src: "out" }); setFind(false); }}><Speaker size={20} />ほかの音<small>アプリ・楽器・伴奏なし</small></button>
          </div>}
          {song.src === "yt" && !song.video && find && <Finder first={[song.title, song.by].filter(Boolean).join(" ")} onPick={(id) => { setVErr(""); setFind(false); change({ video: id, src: "yt", hook: null, end: null }); }} />}
          {yt && <div className="hook">
            <span>サビの始まり<b>{song.hook != null ? clock(song.hook) : "まだ"}</b></span>
            {song.hook != null ? <><button aria-label="サビを1秒早くする" onClick={() => change({ hook: Math.max(0, song.hook - 1) })}><Minus size={16} /></button><button aria-label="サビを1秒遅くする" onClick={() => change({ hook: song.hook + 1 })}><Plus size={16} /></button></>
              : <><button aria-label="動画を10秒戻す" onClick={() => jump(-10)}><Rewind size={16} />10秒</button><button aria-label="動画を10秒進める" onClick={() => jump(10)}>10秒<FastForward size={16} /></button></>}
            <button className="mark" onClick={mark}><Flag size={16} />ここがサビ</button>
            {song.hook == null ? <small>動画を流して、サビに入ったら押す。決めなくても歌えます。</small> : song.end != null && <><span>サビの終わり<b>{clock(song.end)}</b></span><button aria-label="サビの終わりを1秒早くする" onClick={() => change({ end: Math.max(song.hook + 8, song.end - 1) })}><Minus size={16} /></button><button aria-label="サビの終わりを1秒遅くする" onClick={() => change({ end: song.end + 1 })}><Plus size={16} /></button></>}
          </div>}
          {(yt ? song.hook != null : story && song.src === "out") && <div className="levels span" role="group" aria-label="歌う長さ">
            <button aria-pressed={!whole} onClick={() => setWhole(false)}>サビだけ<small>{yt ? "サビの12秒前から" : "サビから歌う"}</small></button>
            <button aria-pressed={whole} onClick={() => setWhole(true)}>1番まるごと<small>はじめから</small></button>
          </div>}
          {story && (yt || song.src === "out") && <p className="till">{long ? "1番を歌いきると、ほどける。" : "サビを歌いきると、ほどける。"}</p>}
          {song.src === "out" && <p>伴奏と歌詞は、カラオケアプリの画面で。<wbr />覚えている歌なら、なしでも歌えます。</p>}
          {(yt || song.src === "out") && <>
            <p className="tip"><Headphones size={20} /><span>伴奏は、イヤホンで聴くのがいちばん。<wbr />スピーカーなら小さめに。</span></p>
            {yt && <p className="tip barsay"><AudioLines size={20} aria-hidden="true" /><span>{own ? "前に歌った声から作ったバーが出ます。" : "一度歌うと、次からは自分の歌がバーになって出ます。"}</span></p>}
          </>}
          </Roll>
          {(yt || song.src === "out") && error && <p className="error" role="alert">{error}</p>}
          <div className="acts">
            {(yt || song.src === "out") && (vErr ? <button className="go" onClick={() => { setVErr(""); change({ src: "out" }); }}><Speaker size={20} />ほかの音で歌う</button> : <button className="go" onClick={start}><Mic size={20} />歌う</button>)}
            {yt && !vErr && <button className="quietbtn" onClick={() => change({ src: "out" })}>YouTubeを使わずに歌う</button>}
            <button className="quietbtn" onClick={() => leave(onBack)}>曲をえらび直す</button>
          </div>
        </section>}
        {phase === "tune" && <section className="slip tuning" role="status"><h2>まだ歌わないで</h2><p>{yt ? "動画が流れたら、伴奏の聞こえ方を測ります。" : <>伴奏だけを流して。<wbr />まわりの音を測っています。</>}</p><strong>{ui.left}</strong></section>}
        {phase === "loud" && <section className="slip" role="alert"><h2>測定不能</h2><p>まわりの音が大きく、声と区別できません。イヤホンにするか、伴奏の音を下げて、<span className="nb">もう一度測ってください。</span></p><div className="acts"><button className="go" onClick={() => { if (yt) { cue(); player.current?.playVideo?.(); } tune(); }}>もう一度測る</button><button onClick={() => { quit(); player.current?.pauseVideo?.(); setPhase("ready"); }}>やめる</button></div></section>}
        {result && <section className="slip split result"><Result r={result} save={save}>
          <button className="go" onClick={() => { setResult(null); setPhase("ready"); }}>もう一度歌う</button>
          <button onClick={() => leave(onBack)}>曲をえらび直す</button>
          {!story && <button onClick={() => leave(onExit)}>おわる</button>}
        </Result></section>}
        {!result && <button className="close" aria-label="戦いをやめる" onClick={() => leave(onExit)}><X /></button>}
      </div>
    </div>
  );
}
