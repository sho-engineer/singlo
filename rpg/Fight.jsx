// 自分の歌で戦う。伴奏は、公式プレーヤーのYouTubeか、ほかの音（カラオケアプリ・楽器など）。
// 戦いは、マイクに入った歌声だけで進む。正解のメロディがないので「原曲どおりか」は測らない（画面にもそう書く）
import { noMic } from "./tally";
import { micWhy } from "./mic";
import { Adjust, AskPhones, usePhones } from "./Phones";
import { Oops } from "./Oops";
import { Rest, onCut, useAway } from "./Rest";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, Mic, Square, Check, Pause, Video, Speaker, AudioLines, MicVocal } from "lucide-react";
import { Ear } from "./ear";
import { STEP } from "../freescore";
import { gradeOf } from "../phrase";
import { NAMES } from "../technique";
import { TECH_COLOR } from "../fx";
import { pitchBoard } from "../pitch";
import { microphone } from "../Player";
import { UNIT, loadGuide, saveGuide, guideFromVoice, GuideMatch, VideoClock } from "../ytguide";
import { strike, SPECIAL } from "./core";
import { statsOf, levelOf, reward, nameOf } from "./hero";
import { calibrate, CALIBRATE, Phraser, LEVELS, WAVES, waveAt, openReward } from "./open";
import { PRAISE, summary } from "./feel";
import { HUSH, HEAVY, LONG, KEEP_ROW, Span, hushResult, hushPower } from "./duel";
import { putSong, clock } from "./songbook";
import { askCard } from "./cards";
import { feelOf, tintOf, HUES, WILD } from "./hue";
import { spotOf, fair, Rise, sharedSpot, shareSpot } from "./spot";
import { Bout, FINISH, TRICKS, forceOf, paceOf } from "./foe";
import { keepSize, sizeOf } from "./size";
import { Clash, Band, Vital, FinishCut, Danger, Versus, Fell, useFire, Say } from "./Clash";
import { Talk, afterword } from "./words";
import { palOf } from "./pals";
import { BATON, JOIN, Relay, goodOf, label, pairOf } from "./duo";
import { DuoTip, Turn } from "./Duo";
import { askTalk } from "./aitalk";
import { Se, loadSe } from "./se";
import { amb } from "./amb";
import { Hue, Truth, reach } from "./Hue";
import { lit, clear as dry } from "./scene";
import { moodOf } from "./mood";
import { Stage, still, foeLook } from "./Stage";
import { YtPane, Finder } from "./Yt";
import { Result } from "./Finale";
import { paint } from "./lane";
import { Roll, art, named, widthOf, heldOf } from "./ui";

const MUTE = true; // 伴奏が消える時間に、公式プレーヤーの消音（mute / unMute）を使う。false にすると、動画には触れず「声を切らさない」戦いだけになる
const LAG = 0.12; // マイクの遅れの見当（秒）
const RANK = { easy: 1, normal: 2, hard: 3 };
const WEAK = { noise: "plain", "foe-thirty": "plain", "foe-pair": "wide", "foe-horn": "guard", "foe-rope": "swift", "foe-cymbal": "guard", "foe-eight": "swift", "foe-jelly": "plain", "foe-hand": "wide", "foe-lips": "plain" };
const total = (notes) => notes.reduce((s, n) => s + n.len, 0), avg = (a) => (a.length ? a.reduce((t, x) => t + x, 0) / a.length : 0.5);

export function Fight({ step, duo, level = "normal", save, song: given, onEnd, onWon, onExit, onBack, onSkip }) {
  const [song, setSong] = useState(given), [size, setSize] = useState(() => sizeOf(step, save.won)), whole = size !== "sabi", all = size === "all" && !!step, yt = song.src === "yt" && !!song.video; // whole = サビだけではない（1番か、1曲まるごと）。all = 物語の戦いで、1曲まるごと
  const long = (x) => { setSize(x); keepSize(step, x); };
  const story = !!step, rank = step?.rank || RANK[level], full = story ? Math.round(step.hp * HEAVY * (whole ? LONG : 1)) : 0, startHp = story ? Math.max(1, Math.round(full * (save.damage?.[step.id] ?? 1))) : 0;
  const foeOf = (i) => { if (story) return { ...WAVES.find((w) => w.id === (WEAK[step.foeArt] || "plain")), name: step.enemy, from: step.from, hp: full, attack: step.foe, art: step.foeArt, feel: step.feel }; const w = waveAt(i, level); return { ...w, art: foeLook(w.id, save), feel: WILD[w.id] }; };
  const [phase, setPhase] = useState("ready"), // ready → tune → loud? → sing → result
    [find, setFind] = useState(given.src === "yt" && !given.video), [own, setOwn] = useState(false), [ui, setUi] = useState({}), [cut, setCut] = useState(null), [result, setResult] = useState(null), [error, setError] = useState(""), [vErr, setVErr] = useState(""),
    [shared, setShared] = useState(null), [length, setLength] = useState(given.length || 0), [drag, setDrag] = useState(null), [live, setLive] = useState(false), [versus, setVersus] = useState(false), [rest, setRest] = useState(null); // rest = ひと休み（hold = 止めた、cut = マイクが切れた）、shared = みんなの印、length = 動画の長さ、live = 動画が鳴っているか
  const st = statsOf(save.xp, save.equip), hero = levelOf(save.xp).level, bg = step?.stage || "rain", mood = useMemo(() => moodOf(song), [song.title, song.by, song.hue]); // mood = 歌の景色。サビで舞台に広がる
  const ears = usePhones();
  const team = useMemo(() => (duo ? pairOf(save) : null), [duo]); // ふたりで歌うときの、ふたり
  const scene = useRef(), lane = useRef(), view = useRef({}), player = useRef(), run = useRef(null), playing = useRef(false), spent = useRef(false), tick = useRef(null), seen = useRef(null), guide = useRef(null), book = useRef(given), common = useRef(null), moved = useRef(false), air = useRef(mood);
  tick.current ||= new VideoClock();
  air.current = mood;
  const change = (patch) => { book.current = { ...book.current, ...patch }; setSong(book.current); putSong(book.current); };
  // 動画のいまの秒。届く間隔が粗いので、間は端末の時計で補う
  const time = () => { const t = player.current?.getCurrentTime?.(); if (!Number.isFinite(t)) return null; if (t !== seen.current) { seen.current = t; tick.current.info({ currentTime: t, playerState: playing.current ? 1 : 2 }); } return tick.current.time(); };
  const sound = (on) => { if (MUTE) player.current?.[on ? "unMute" : "mute"]?.(); };
  const quit = () => { const r = run.current; run.current = null; if (!r) return; if (r.muted) sound(true); clearInterval(r.timer); cancelAnimationFrame(r.raf); clearTimeout(r.cutTimer); clearTimeout(r.wait); setVersus(false); try { r.rec?.state !== "inactive" && r.rec?.stop(); } catch { /* 停止済み */ } r.stream?.getTracks().forEach((t) => t.stop()); r.ctx?.close(); };
  useEffect(() => { loadSe(); return quit; }, []);
  // 歌う前は、低い太鼓が鳴っている。動画が鳴っている間は止める
  useEffect(() => { if (phase === "ready" && !live && (yt || song.src === "out")) return amb.tension(); }, [phase, live, yt, song.src]);
  // サビの場所: みんなの印があれば使う
  useEffect(() => { common.current = null; setShared(null); setDrag(null); if (!yt) return; let on = true; sharedSpot(song.video).then((x) => { if (on && !run.current) { common.current = x; setShared(x); } }); return () => { on = false; }; }, [song.video, yt]);
  useEffect(() => { if (!book.current.hue) askCard(book.current).then((c) => c && !book.current.hue && change({ hue: c.hue, mood: c.mood })); }, []); // いま書いたばかりの、一覧にない歌
  useEffect(() => { guide.current = null; if (yt) loadGuide(song.video).then((g) => { guide.current = g || null; setOwn(!!g); }); }, [song.video, yt]);
  // 画面を離れたら、動画も測定も止める（裏での再生はしない）。戻ったら、「続ける」を押してから
  const stopAll = (why) => { quit(); player.current?.pauseVideo?.(); setRest(null); setCut(null); setPhase("ready"); if (why) setError(why); }, halt = (why = "hold") => run.current?.hold?.(why);
  useAway(() => { player.current?.pauseVideo?.(); const r = run.current; if (r?.stream && !r.hold) return stopAll(); halt(); }); // マイクの許可を聞いている間は、そのまま待つ
  const read = () => (phase === "sing" ? view.current : { hp: story ? startHp / full : 1, boss: step?.boss, foe: step?.foeArt || "noise", hero: save.hero, stage: bg, pale: 1 });

  // どこから流すか。サビだけなら、サビの少し前から
  const lengthOf = () => { const n = player.current?.getDuration?.() || book.current.length || 0; if (n > 0 && Math.abs(n - (book.current.length || 0)) > 1) { change({ length: Math.round(n) }); setLength(Math.round(n)); } return n; },
    place = () => spotOf(book.current, common.current, lengthOf()), head = () => { const p = place(); return whole ? 0 : Math.max(0, p.at - p.lead); }, cue = () => player.current?.seekTo?.(head(), true);
  async function start() {
    if (run.current) return;
    const r = (run.current = { voice: [] });
    setError(""); setResult(null);
    if (yt && moved.current) { moved.current = false; shareSpot(song.video, book.current.hook); } // つまみで直した場所も、みんなの印になる
    if (yt) { if (!whole || spent.current) cue(); player.current?.playVideo?.(); } // 押した直後でないと再生が始まらない
    try {
      r.ctx = new AudioContext();
      await r.ctx.resume();
      r.stream = await microphone();
    } catch (e) {
      quit();
      player.current?.pauseVideo?.();
      setPhase("ready");
      noMic(); return setError(micWhy(e));
    }
    if (run.current !== r) return r.stream.getTracks().forEach((t) => t.stop());
    if (document.hidden) return stopAll();
    if (yt && !playing.current) player.current?.playVideo?.();
    onCut(r.stream, () => { if (run.current === r) r.hold ? r.hold("cut") : stopAll("マイクが切れました。つなぎ直して、もう一度お試しください。"); });
    r.se = new Se(r.ctx, 0.62);
    r.ear = new Ear(r.ctx, r.stream, { gate: 0.004, hop: STEP });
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
      if (yt && !playing.current) return r.ear.skip(); // 伴奏が鳴ってから測る
      if (yt && !r.cued) { r.cued = true; if (Math.abs((time() ?? 0) - head()) > 2.5) return cue(); } // 動画の長さは、鳴りはじめてから分かることがある。許可を待つ間に進んだ分も、ここで戻す
      for (const s of r.ear.read()) room.push({ pitch: s.pitch, rms: s.loud });
      const left = CALIBRATE - room.length * STEP;
      setUi((u) => (Math.ceil(left) === u.left ? u : { left: Math.ceil(left) }));
      if (left > 0) return;
      clearInterval(r.timer);
      const c = calibrate(room);
      r.gate = c.gate;
      r.alone = c.alone;
      if (!c.clear) return setPhase("loud");
      // 拍子木のあと、太鼓の一打で始まる
      r.se.play("go"); setVersus(true);
      r.wait = setTimeout(() => { if (run.current !== r) return; setVersus(false); r.se.set(yt ? 0.36 : 0.42); if (yt && whole) cue(); fight(); }, 1150); // 頭から歌うときは、もう一度はじめに戻す
    }, STEP * 1000);
  }
  function fight() {
    const r = run.current, se = r.se, pal = team ? "lolo" : palOf(step?.id, save), relay = team ? new Relay({ long: whole }) : null, quiet = still(), ph = new Phraser(r.gate), trace = [], mark = yt ? place() : null, asks = !!mark && !mark.sure && !whole, match = yt && guide.current ? new GuideMatch(guide.current) : null, queue = all ? [...HUSH[rank], ...HUSH[rank]] : [...HUSH[rank]], total = all ? lengthOf() : 0, rise = new Rise(STEP),
      go = new Span({ long: whole, all, total, hook: mark?.sure ? mark.at : null, end: book.current.end ?? null, video: yt }), hue = () => book.current.hue; // asks = サビの場所がはっきりしないので、サビで押してもらう
    if (!whole) go.before = true;
    let wave = 0, foe = foeOf(0), hp = story ? startHp : foe.hp, note = null, next = 0, id = 0, last = 0, begun = false, fell = 0,
      chorus = false, rose = -1e5, charge = 0, hush = null, soon = 0, sung = 0, rest = 0, hushes = 0, kept = 0, held = false, clear = false, near = null, nearAt = 0, count = null, dumb = 0, telop = performance.now(), heart = feelOf(foe, hp / foe.hp), truth = null, seenAt = 0, cutEnd = 0;
    if (pal !== "lolo") new Image().src = art(pal + "_aid"); // かけつける絵を、先に読む
    const bout = new Bout({ st, attack: foe.attack, moves: step?.moves || TRICKS[foe.id], big: step?.big, rank, boss: !!step?.boss, help: save.help?.[step?.id], endless: !story, gentle: step?.gentle, loose: true, pal, pace: paceOf({ long: whole, all, free: !story }), force: forceOf({ all, sung: total }) }),
      clash = new Clash({ bout, se, scene: () => scene.current, foe: foe.name }), shown = {};
    clash.hint = () => !(asks && !chorus);
    const talk = new Talk({ id: step?.id, save: team ? { ...save, pal: "lolo" } : save, again: book.current.n > 0, match: !!hue() && reach(hue(), heart.hue).power > 1, boss: !!step?.boss });
    askTalk("fight", book.current, { id: (!step?.wild && step?.id) || "free" }).then((x) => run.current === r && talk.learn(x));
    Object.assign(r, { scores: [], phrases: [], techs: {}, beaten: 0, foes: [], ph, match, relay }); let gap = 0; // gap = 声の切れている秒
    if (r.alone && window.MediaRecorder) try { r.chunks = []; r.rec = new MediaRecorder(r.stream); r.rec.ondataavailable = (e) => e.data.size && r.chunks.push(e.data); r.rec.start(); r.recAt = r.ctx.currentTime; } catch { r.rec = null; }
    // ひと休み。戻るときは、押した直後に動画を流す（押さないと流れない端末がある）
    r.hold = (why) => {
      if (run.current !== r || r.done || fell || r.held === "cut" || r.held === why) return;
      r.held = why || null; setRest(r.held);
      if (why) { if (r.muted) { r.muted = false; sound(true); } r.ctx.suspend(); player.current?.pauseVideo?.(); } else { r.ctx.resume(); if (hush && yt && MUTE) { r.muted = true; sound(false); } player.current?.playVideo?.(); }
      try { r.rec?.[why ? "pause" : "resume"](); } catch { /* 録音していない */ }
    };
    r.ctx.onstatechange = () => { if (!r.held && !["running", "closed"].includes(r.ctx.state)) r.hold("hold"); }; // 電話などで、端末が音を止めたとき
    setPhase("sing"); setRest(null);
    const later = (f, ms) => setTimeout(() => run.current === r && !r.done && f(), ms), flash = (x, ms) => { if (truth && seenAt && !x.tech && performance.now() - seenAt < 2000) seenAt = 0; /* 読んでいる途中の気持ちの文は、演出のあとで、もう一度見せる */ setCut(x); cutEnd = performance.now() + ms; clearTimeout(r.cutTimer); r.cutTimer = setTimeout(() => setCut(null), ms); }, telling = () => truth && (!seenAt || performance.now() - seenAt < 3000); // 本音が出ているあいだは、ほかの演出を重ねない
    const take = (r.take = (p) => { r.scores.push(p.score); r.phrases.push({ ...p, who: relay?.who, end: r.ctx.currentTime - r.recAt }); });
    r.sum = () => ({ hp, kept, hushes, clear, lost: !!fell });
    // サビに入った。町に色が戻り、歌の力が満ちる。started = サビから歌いはじめたとき（力は、これからためる）、pressed = 必殺技で入ったとき（題の一枚を先に見せる）
    const sabi = ({ started, pressed } = {}) => { if (chorus) return; chorus = true; if (!whole || (mark?.sure && !all)) go.sabi(); if (!started) bout.chorus(sung >= 1.5); telop = performance.now() + 1500; if (relay?.join() === JOIN) { gap = 0; later(() => { if (hp && !bout.kneel) clash.tell("サビは", "ふたりで", 1500, "best"); }, pressed ? 2500 : 1400); } if (pressed) return; flash({ sabi: true }, 1300); se.play("sabi", { vol: started ? 0.7 : 1 }); }; // 曲の題字は、「サビだ」が消えてから
    // 歌いきるまで、敵は倒れない。サビの途中で終わらせない。戻り値 = 実際に減った分（減らしきれない分は、さいごの一声にたまる）
    function hit(d, deep = 0) {
      const was = hp;
      hp = story ? go.cut(hp, d, full, hushes > 0, deep) : Math.max(0, hp - d);
      scene.current?.hit(d);
      bout.left(hp / foe.hp);
      if (story && !go.over && near == null && hp <= go.least(full)) near = performance.now();
      if (hp / foe.hp < 0.55) talk.hear("half", performance.now());
      const now = feelOf(foe, hp / foe.hp); // 見せかけの気持ちがはがれて、本音が見える
      if (now.hue !== heart.hue) { heart = now; if (now.say) { truth = now; seenAt = 0; } }
      if (hp) return was - hp;
      if (story) { clear = true; hush = null; soon = 0; if (r.muted) { r.muted = false; sound(true); } se.mute = false; se.play("stand"); return d; }
      r.beaten++; r.foes.push(foe.id); next = performance.now() + 1700;
      return d;
    }
    // 結果の数字。大きな数字は、しばらく残してから次に替える
    let big = 0;
    function show(n) { const now = performance.now(); if (n.keep) { big = Math.max(now, cutEnd); note = n; } else if (now - big > 950) note = n; else later(() => { if (performance.now() - big > 900) note = n; }, big + 1000 - now); }
    const color = () => (FINISH[hue()] || FINISH.none)[1];
    function attack(p) {
      take(p);
      p.techs.forEach((t) => (r.techs[t] = (r.techs[t] || 0) + 1));
      if (!hue()) { const c = tintOf(r.phrases); if (c) { change({ hue: c }); clash.mention("この歌は", HUES[c].song + "だ", 2200, "best"); } } // 一覧にない歌の色は、歌っている声で決まる
      if (!hp) return;
      const baton = relay?.land(p.score >= 0.45), weak = foe.hit(p), before = !chorus, tie = reach(hue(), heart.hue);
      const s = strike({ acc: p.score, grade: gradeOf(p.score), techs: p.techs, stars: save.stars, charge: before ? 0 : charge, hero: { level: hero, rec: story ? step.rec : 1 + wave, equip: save.equip, friends: team || pal !== "lolo" ? 1 : 0 }, boost: (baton ? BATON : 1) * (weak ? 1.25 : 1) * (p.steady ? 1.15 : 1) * (before ? 0.5 : 1.15) * tie.power }),
        b = bout.phrase({ score: p.score, long: p.long, techs: p.techs.length, damage: s.damage, calm: !!hush || soon > 0 });
      if (baton) { bout.gain(10); se.play("good", { pan: -0.35 }); }
      if (before) charge = Math.min(1, charge + p.score * 0.6); else charge = 0;
      if (p.score >= 0.45) talk.praiseFor({ ...p, land: p.axes.land >= 0.75 }, performance.now());
      if (p.techs.includes("shakuri")) bout.heal(bout.max * 0.05); // なめらかな持ち上げで回復
      if (b.dodge) return;
      if (s.special && !telling() && performance.now() - (shown[s.special] || -1e5) > 12000) { shown[s.special] = performance.now(); flash({ tech: s.special }, 850); }
      scene.current?.play(s.special ? "magic" : "attack");
      se.play(b.crit ? "crit" : b.damage >= 95 ? "hit3" : b.damage >= 50 ? "hit2" : "hit1", { pan: 0.35 });
      const cut = hit(b.damage), saved = hp > 0 && cut < b.damage * 0.4; if (hp && cut > 0 && !saved) clash.landed();
      show(saved ? { id: ++id, grade: "yellow", power: b.damage, text: "とどめの力をためた" } : { id: ++id, grade: gradeOf(p.score), power: cut, crit: b.crit, text: baton ? "バトンがつながった" : before ? "声がたまった" : tie.power > 1 && p.score >= 0.45 ? "よく届いた" : weak ? "弱点に響いた" : p.move < 1 ? "メロディをつけて" : p.score >= 0.45 ? PRAISE[p.best] : "まだ遠い" });
    }
    // 必殺技: 歌の力が満ちたら、いつでも。サビの場所がまだはっきりしない歌では、サビに入った合図にもなる
    r.fire = () => {
      if (fell || !hp || go.over || bout.lost || bout.kneel) return;
      if (hush || soon > 0) return void (held = bout.ready); // 伴奏の消えている間に押したら、つないだあとで出す
      if (asks && !chorus) {
        if (sung < 1.5) return clash.tell("歌いながら", "サビで押す", 1500);
        const t = time(); if (t != null && fair(t, lengthOf())) { const at = Math.max(0, Math.round((t - 0.4) * 10) / 10); go.hook = at; go.end = null; change({ hook: at, end: null }); shareSpot(song.video, at); }
        sabi({ pressed: true });
      }
      if (!bout.ready) return;
      const power = bout.finish(avg(r.scores), foe.hp, reach(hue(), heart.hue).power);
      clash.fired();
      flash({ finish: true }, 950); scene.current?.finish(color(), 0.2); later(() => se.play("finish"), 200);
      later(() => { if (!hp) return; hit(power, 0.14); show({ id: ++id, grade: "rainbow", power, text: "必殺技", keep: true }); scene.current?.hit(200); }, 960);
    };
    // サビを（または1番を）歌いきった、その瞬間の一声。使わなかった必殺技は、ここでいっしょに出る
    function blow() {
      const last = bout.ready ? bout.finish(avg(r.scores), full, reach(hue(), heart.hue).power) : 0, power = go.blow(r.scores, full) + last;
      if (!power || !hp) return;
      if (last) { flash({ finish: true }, 950); scene.current?.finish(color(), 0.2); setTimeout(() => se.play("finish"), 200); } else { scene.current?.play("magic"); se.play("hit3", { pan: 0.35 }); }
      show({ id: ++id, grade: "rainbow", power, text: "歌いきった！", keep: true });
      hit(power);
      if (hp) { near = performance.now(); nearAt = 0; }
    }
    // 自分で「歌いきった」と決めたとき。サビの始まりがはっきりしている動画なら、サビの終わりとして覚えて、次からは自動で決着がつく
    r.whole = () => { if (!story || !hp || fell || go.over || !go.enough) return false; const t = yt && go.marked && book.current.hook != null ? time() : null; if (t != null) change({ end: Math.round(t * 10) / 10 }); go.done(); blow(); return !hp; };
    function endHush() {
      const res = hushResult(hush.frames, STEP), power = Math.round(hushPower(res, hush.sec) * reach(hue(), heart.hue).power);
      if (r.muted) { r.muted = false; sound(true); }
      hushes++; if (res.grade === "keep") kept++;
      show({ id: ++id, grade: { keep: "rainbow", cut: "red", gone: "blue" }[res.grade], power: power || null, text: KEEP_ROW[res.grade], keep: res.grade === "keep" });
      hush = null; rest = 0; se.mute = false;
      if (power) { scene.current?.play("magic"); se.play(res.grade === "keep" ? "hit3" : "hit1", { pan: 0.35 }); hit(power); }
      if (hp) { bout.hush(res.grade); talk.hear(res.grade === "keep" ? "kept" : "broke", performance.now()); }
      if (held) { held = false; later(() => r.fire(), 700); }
    }
    // 力つきた。歌が止まり、しばらくして結果へ
    function fall() {
      fell = performance.now(); clearInterval(r.timer);
      if (r.muted) { r.muted = false; sound(true); }
      player.current?.pauseVideo?.(); se.mute = false; se.set(0.6); clearTimeout(r.cutTimer); setCut(null);
      r.wait = setTimeout(() => run.current === r && finish(), 2700);
    }
    r.ear.skip();
    r.timer = setInterval(() => {
      if (r.ctx.state !== "running") return;
      const clock = yt && playing.current ? time() : null;
      for (const s of r.ear.read()) { if (run.current !== r || r.done || fell) return; listen(s, clock); }
    }, STEP * 1000);
    function listen(s, clock) {
      const p = ph.add({ pitch: s.pitch, rms: s.loud }), g = ph.all.at(-1), on = Number.isFinite(g.pitch), at = clock == null ? null : clock - s.back;
      trace.push(g.pitch);
      if (on) dumb = 0; else if (!sung && (!yt || playing.current) && !(mark?.sure && at != null && at < mark.at)) dumb += STEP; // まだ一度も声が入っていない、歌うはずの秒
      if (trace.length > 130) trace.shift();
      r.meter = Math.min(1, g.rms / (r.gate * 4));
      if (at != null) { if (on) r.voice.push({ t: at - LAG, p: g.pitch }); match?.add(at - LAG, g.pitch, STEP); }
      if (on) { sung += STEP; rest += STEP; } // rest = 前の大技のあと、歌った秒
      // サビの入り: 印のある動画は、その秒で。ない歌は、声が高まった所か、見当の秒で。サビから歌いはじめる歌は、最初の一声で
      if (rise.add(g.pitch)) rose = performance.now(); const up = performance.now() - rose < 2500;
      if (!chorus && !hush && !(soon > 0)) {
        if (!mark) { if (!whole ? sung >= 0.5 : (up && ph.all.length * STEP > 14) || sung > 45) sabi({ started: !whole }); }
        else if (at != null && mark.sure) { if (at >= mark.at - 0.1) sabi(); }
        else if (at != null) { if (up && at >= mark.at - 10) { change({ near: Math.round(at - 1.5) }); sabi(); } else if (at >= mark.at + mark.late) sabi(); }
      }
      if (p) attack(p);
      // ふたりで歌うとき: 十分に歌ったら、つぎの息つぎで交代。伴奏の消える間と、サビまで数えている間は、かわらない
      if (relay) { if (on) { relay.sing(STEP); gap = 0; } else gap += STEP; if (relay.due && gap >= 0.4 && hp && !next && !go.over && !hush && !(soon > 0) && count == null && !bout.kneel) { const q = ph.close(); if (q) attack(q); relay.pass(); gap = 0; if (hp) clash.tell(relay.who === JOIN ? "ここからは" : "バトンを渡した", relay.who === JOIN ? "ふたりで" : label(team, relay.who) + "の番", 1500, "best"); } }
      if (story && hp && go.tick(STEP, { on, at, run: !yt || playing.current, wait: !!hush || soon > 0, ended: r.ended })) blow();
      // 敵の番。伴奏の消える間・場面の演出の間・長くだまっている間は、動かない
      if (!begun && sung > 0.3) { begun = true; bout.begin(); }
      if (hp && !next && !go.over) bout.tick(STEP, { on, can: !hush && !(soon > 0) && count == null && bout.quiet < 3.5 && !telling() && performance.now() - nearAt > 2600 && performance.now() > cutEnd });
      if (bout.lost && !fell) return fall();
      if (hush) { hush.frames.push(on); if ((hush.left -= STEP) <= 0) endHush(); }
      else if (soon > 0) { if ((soon -= STEP) <= 0) { const sec = queue.length > 1 || story ? queue.shift() : queue[0]; hush = { sec, left: sec, frames: [] }; se.mute = true; if (yt && MUTE && playing.current && !player.current?.isMuted?.()) { r.muted = true; sound(false); } } }
      else if (queue.length && on && hp && !next && !go.over && (chorus || (whole && sung > 16 && !(mark && at != null && mark.at - at < 9))) && !bout.warn && !bout.kneel && rest >= (hushes ? (all ? 24 : 10) : 7) && !telling() && !(relay && (relay.fresh || relay.soon))) { soon = 1.3; scene.current?.play("guard"); }
    }
    const draw = (now) => {
      if (run.current !== r) return;
      r.raf = requestAnimationFrame(draw);
      if (now - last < 33 || r.held) return;
      last = now;
      clash.busy = soon > 0 || !!hush || !!truth || performance.now() < cutEnd; clash.react(now).forEach((e) => e.kind === "stand" && talk.hear("stand", now));
      if (fell) { view.current = { hp: hp / foe.hp, boss: step?.boss, foe: foe.art, hero: relay ? team[relay.who === JOIN ? relay.last : relay.who].hero : save.hero, down: 2, stage: bg, pale: 1, eat: 0.75, rage: true }; return setUi((u) => ({ ...u, fell: true, clash: null, note: null, soon: false, hush: null, until: null, telop: false, truth: null, near: null })); }
      if (next && now > next) { next = 0; wave++; foe = foeOf(wave); hp = foe.hp; heart = feelOf(foe); Object.assign(bout, { attack: foe.attack, moves: TRICKS[foe.id], rage: false, warn: null }); bout.heal(bout.max * 0.35); clash.foe = foe.name; if (scene.current) scene.current.gone = 0; }
      const on = Number.isFinite(trace.at(-1)), at = yt ? time() : null, mood = air.current;
      // 町の色: サビの前はうすく、サビで一気に戻る。1番まるごとは、敵がほどけるほど戻る
      const pale = clear || chorus ? 0 : story && whole ? 0.35 + 0.6 * (hp / foe.hp) : 1, fine = !pale && mood && mood !== "shower";
      view.current = { hp: hp / foe.hp, dead: !hp && !story, boss: step?.boss, foe: foe.art, hero: relay ? team[relay.who === JOIN ? relay.last : relay.who].hero : save.hero, mate: relay?.who === JOIN ? team[1 - relay.last].hero : null, down: bout.kneel ? 2 : bout.peril, menace: hp ? clash.menace : 0, rage: bout.rage && hp > 0, voice: on ? 0.35 + r.meter * 0.6 : 0, stage: clear ? lit(bg) : fine ? dry(bg) : bg, rain: !fine, eat: hush ? 1 : soon > 0 ? 0.45 : 0, chorus: 1 - pale, pale, mood };
      if (match && at != null && lane.current) pitchBoard(lane.current, match.song, (at - LAG) / UNIT, match.hits, quiet); else paint(lane.current, trace, { off: ph.off, hush: !!hush });
      if (truth && !seenAt && !hush && !(soon > 0) && now > cutEnd && now - big > 1750) { seenAt = now; scene.current?.play("guard"); }
      const cv = hp ? clash.view(now) : null;
      if (note?.keep && now - big > 1900) note = null; // 消えた数字を残しておくと、下の文まで引っこんだままになる
      if (near && !nearAt && !note?.keep && !hush && !(soon > 0) && now > cutEnd && !telling() && !(cv?.kneel || cv?.warn || cv?.say)) nearAt = now; // ほかの文が空いてから見せる
      if (bout.peril && !bout.kneel) talk.hear("peril", now);
      const titled = now >= telop && now - telop < 5200, said = talk.view(now, hp > 0 && !hush && !(soon > 0) && count == null && now > cutEnd && !telling() && !(nearAt && now - nearAt < 3000) && !(cv?.kneel || cv?.warn || cv?.say) && !(titled && !talk.now));
      const until = !chorus && mark?.sure && at != null ? mark.at - at : null;
      count = until > 0 && until < 9 ? Math.ceil(until) : null; // 数えている間は、新しい攻撃もひとことも始めない
      setUi({ hp, held: story ? go.held : 0, deaf: dumb >= (mark?.sure ? 6 : whole ? 40 : 20), foe, note, meter: r.meter, on, chorus, clear, charge, clash: cv, mark: asks && !chorus, soon: soon > 0, hush: hush ? hush.left / hush.sec : null, until: said || cv?.kneel || cv?.warn || cv?.say ? null : count, telop: titled && !said, said, heart, truth: truth && seenAt && now - seenAt < 2800 ? truth : null, near: nearAt && now - nearAt < 3200 ? (go.over ? "more" : "loose") : null, whole: story && !go.over && go.enough, turn: relay && { who: relay.who, next: relay.need < 1e3 ? relay.next : null, soon: relay.soon } });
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
    const s = r.sum(), won = story && s.hp === 0 && !s.lost, list = r.phrases, heard = !!list.length, mood = summary(list), sec = list.reduce((a, x) => a + x.seconds, 0), was = book.current, first = !was.n && !team, words = team && list.map((x) => ({ who: x.who, score: x.score, word: PRAISE[x.best] })),
      gain = story ? reward({ base: Math.round(step.xp * Math.min(1, sec / 12)), won, phrases: list.map((x) => ({ acc: x.score })), first: !save.won?.[step.id] }) : openReward(r.scores, r.beaten);
    if (first) gain.xp = Math.round(gain.xp * 1.1); // はじめての歌は、少し多い
    // 歌った自分の声を、次に歌うときのバーにする（この端末の中だけ）
    let bars = false;
    if (yt && r.voice.length && !team) { const notes = guideFromVoice(r.voice); if (notes.length >= 8 && total(notes) >= 6 && (!guide.current || total(notes) >= total(guide.current.notes) * 0.7)) { bars = !guide.current; guide.current = { source: "self", offset: 0, notes }; setOwn(true); saveGuide(song.video, guide.current).catch(() => {}); } }
    player.current?.pauseVideo?.();
    spent.current = true;
    const same = team ? null : r.match?.result(STEP) ?? null; // ふたりの声は、本人の記録（聴き心地・声の高さ・バー）には混ぜない
    quit();
    setCut(null);
    if (heard && !team) change({ axes: mood?.axes ?? was.axes, n: was.n + 1, best: mood ? Math.max(was.best ?? 0, mood.level) : was.best, keep: was.keep + s.kept, to: won && !was.to.includes(step.enemy) ? [...was.to, step.enemy] : was.to });
    const say = team ? heard && !s.lost && { who: "ロロ", face: "lolo", fact: "duo", text: r.relay.made ? "ふたりの声、つながってた。" : "となりに、だれかいるって、いいね。" } : heard && !s.lost ? afterword({ id: step?.id, save, count: book.current.n, axes: mood?.axes, was: was.axes, kept: [s.kept, s.hushes] }) : null;
    const out = { voice: won && r.alone && blob?.size ? { blob, end: mood?.best.end ?? list.at(-1)?.end, title: song.title } : null, word: say && { ...say, ask: team ? null : askTalk("after", song, { id: (!step?.wild && step?.id) || "free", fact: say.fact }) }, kind: "own", title: song.title, by: song.by, won, heard, mood, blob, alone: r.alone, techs: r.techs, gain, from: hero, after: levelOf(save.xp + gain.xp), kept: [s.kept, s.hushes], same, bars, first, count: team ? 0 : book.current.n, duo: team && { team, good: goodOf(words), made: r.relay.made, passes: r.relay.passes }, beaten: r.beaten, free: !story, left: s.hp, full, hue: book.current.hue, lost: s.lost, gate: r.gate };
    onEnd({ stay: true, size, duo: !!team, won, lost: s.lost, left: story && !won ? s.hp / full : 1, gain, foes: r.foes, last: heard ? { title: song.title, kind: "own" } : null, open: heard && !team ? { at: Date.now(), name: song.title, feel: mood?.level ?? null, beaten: story ? +won : r.beaten, v: 3 } : null });
    if (won) return onWon(out);
    setResult(out);
    setPhase("result");
  }
  // サビの場所を直す。動かすと、そこから流れる
  const move = (v) => { moved.current = v >= 5; setDrag(null); change({ hook: v, end: null }); spent.current = true; player.current?.seekTo?.(v, true); player.current?.playVideo?.(); };
  const leave = (f) => { quit(); player.current?.pauseVideo?.(); f(); };
  useFire(phase === "sing", () => run.current?.fire?.());
  const n = ui.note, foe = ui.foe || foeOf(0), me = nameOf(save), name = team ? team.map((x) => x.name).join(" と ") : me, now = team && phase === "sing" && ui.turn ? ui.turn.who : 0, lead = team ? team[now === JOIN ? 0 : now] : null, arena = phase === "sing" && !rest, down = !!ui.clash?.kneel, banded = down || !!(ui.clash?.warn || ui.clash?.say), spot = yt ? spotOf(song, shared, length) : null, most = Math.max(30, Math.round((length || 300) * 0.8));
  return (
    <div className={"rpg openb fighting in-" + (rest ? "halt" : phase) + (yt ? " with-yt" : "") + (ui.hush != null && arena ? " hush" : "")}>
      {/* プレーヤーは歌う前も戦いの間も同じ場所に置き、何も重ねない */}
      {yt && <YtPane key={song.video} id={song.video} player={player} onState={(s) => { playing.current = s === 1; setLive(s === 1); if (s === 1) { lengthOf(); if (run.current?.held === "hold") run.current.hold(null); /* 動画のほうの再生ボタンで戻ったとき */ } tick.current.info({ playerState: s }); if (s === 0 && run.current) run.current.ended = true; }} error={vErr} onError={setVErr} onClose={phase === "ready" ? () => { playing.current = false; setLive(false); setVErr(""); setLength(0); change({ video: null, length: null, hook: null, end: null, near: null, src: "yt" }); setFind(true); } : null} />}
      <div className="arena battle">
        <div className="enemy">
          <Stage read={read} api={scene} names={[...(team || [save]).map((x) => "sing_" + x.hero.slice(-1)), foe.art]} />
          {arena && <>
            <div className="foe"><b><AudioLines aria-hidden="true" />{foe.name}<Hue k={(ui.heart || feelOf(foe)).hue} foe /></b><small>弱点　{foe.weak}</small><div className="hp" role="meter" aria-label="敵の残り" aria-valuemin="0" aria-valuemax={foe.hp} aria-valuenow={ui.hp ?? foe.hp}><i style={{ width: ((ui.hp ?? foe.hp) / foe.hp) * 100 + "%", "--held": heldOf(ui.held, ui.hp) }} /></div></div>
            {ui.until != null && <p className="until" key={"until" + ui.until}>サビまで<b>{ui.until}</b></p>}
            <Danger v={ui.clash} />
            <Band v={ui.clash} hide={!down && (ui.soon || ui.hush != null || !!ui.truth || !!cut)} />
            {!down && (ui.soon || ui.hush != null) && <div className="keepon" role="status"><b>{ui.hush == null ? (yt && MUTE ? "伴奏が消える" : "声をのみこみに来る") : "歌いつづけて"}</b>{ui.hush != null && <i><u style={{ width: ui.hush * 100 + "%" }} /></i>}</div>}
            {ui.truth && !down && !cut?.finish && !cut?.sabi && !ui.soon && ui.hush == null && <Truth feel={ui.truth} />}
            {!ui.near && <Say x={ui.said} foe={foe.name} />}
            {ui.near && !banded && !cut && !ui.truth && !ui.soon && ui.hush == null && !ui.clear && <div className="keepon loose" role="status"><b>{ui.near === "loose" ? "ほどけはじめた" : "あと少し"}</b><small>{ui.near === "loose" ? "最後まで歌いきれ" : "続きも歌おう"}</small></div>}
            {n && !cut?.sabi && <p key={"note" + n.id} className={"strike " + n.grade + (n.keep ? " big" : "")} role="status">{n.crit ? "クリティカル" : n.text}{n.power != null && <b>{n.power}</b>}</p>}
            {ui.deaf && !cut && !banded && ui.until == null && <div className="keepon deafband" role="status"><b>声が届いていません</b><small>口元をマイクに近づけて</small></div>}
            {ui.telop && !ui.deaf && !banded && ui.until == null && !ui.soon && ui.hush == null && !ui.truth && !ui.near && <p className="telop" key={"telop" + ui.chorus}><b>{song.title}</b>{song.by && <small>{song.by}</small>}<small>うた　{team ? "ふたり" : name}</small><small><Hue k={song.hue} />{reach(song.hue, (ui.heart || {}).hue).word}</small></p>}
            <Vital hero={lead?.hero || save.hero} name={team ? "ふたり" : me} lv={hero} st={st} v={ui.clash} hue={song.hue} mark={ui.mark} onFire={() => run.current?.fire?.()} />
          </>}
          {cut && (cut.finish ? <FinishCut hero={lead?.hero || save.hero} title={song.title} hue={song.hue} /> : cut.sabi ? <div className="sabicut" role="status"><b>サビだ</b></div> : <div className="cutin" style={{ "--c": TECH_COLOR[cut.tech] }} role="status"><img src={art(lead?.hero || save.hero)} alt="" className={lead?.hero || save.hero} /><div><small>{NAMES[cut.tech]}</small><b>{SPECIAL[cut.tech]}</b></div></div>)}
        </div>
        {versus && <Versus hero={save.hero} name={name} foe={foe.name} art={foe.art} />}
        {ui.fell && arena && <Fell />}
        {arena && <div className={"singing" + (team ? " two" : "")}>
          {team && ui.turn && <Turn team={team} {...ui.turn} />}
          <canvas ref={lane} className="voicelane" role="img" aria-label="自分の声の高さ" />
          <div className="lanefoot"><span className={ui.on ? "on" : ""}><i style={{ width: (ui.meter || 0) * 100 + "%" }} />{ui.on ? "声が届いています" : "声を待っています"}</span>
            {ui.clear ? <button className="go" onClick={finish}><MicVocal size={20} />最後のまねっこへ</button> : <button className={ui.whole ? "" : "early"} onClick={finish}>{ui.whole ? <Check size={18} /> : <Square size={16} />}{ui.whole ? (whole ? "歌いきった" : "サビを歌いきった") : "歌い終わった"}</button>}
          </div>
        </div>}
        {phase === "ready" && ears.ask && <AskPhones ask={ears.ask} />}
        {phase === "ready" && !ears.ask && <section className="slip split">
          <div className="hd"><small>{story ? step.enemy + "との戦い" : "好きな曲で戦う"}</small><h2 className={widthOf(song.title) > 10 ? "songname long" : "songname"} style={{ "--n": widthOf(song.title) }}>{named(song.title)}</h2>{song.by && <p className="singer">{song.by}</p>}</div>
          <Roll fit>
          {startHp < full && <p className="carry">前回与えたダメージは残っています（敵の残り {Math.round((startHp / full) * 100)}%）</p>}
          {!yt && <div className="levels" role="group" aria-label="伴奏">
            <button aria-pressed={song.src === "yt"} onClick={() => { change({ src: "yt" }); setFind(!song.video); }}><Video size={20} />YouTube<small>この画面で流す</small></button>
            <button aria-pressed={song.src === "out"} onClick={() => { change({ src: "out" }); setFind(false); }}><Speaker size={20} />ほかの音<small>アプリ・楽器など</small></button>
          </div>}
          {song.src === "yt" && !song.video && find && <Finder first={[song.title, song.by].filter(Boolean).join(" ")} onPick={(id, sec) => { setVErr(""); setFind(false); setLength(sec || 0); change({ video: id, length: sec || null, src: "yt", hook: null, end: null, near: null }); }} />}
          {(yt || song.src === "out") && <div className={"levels span" + (story ? " three" : "")} role="group" aria-label="歌う長さ">
            <button aria-pressed={!whole} onClick={() => long("sabi")}>サビだけ<small>{yt ? (length || spot.sure || shared || song.near ? clock(Math.max(0, spot.at - spot.lead)) + "から流れる" : "サビの少し前から") : "サビから歌う"}</small></button>
            {story && <button aria-pressed={size === "one"} onClick={() => long("one")}>1番だけ<small>はじめから</small></button>}
            <button aria-pressed={size === "all"} onClick={() => long("all")}><span className="long1">1曲<wbr />まるごと</span><small>{length > 60 && yt ? `約${Math.round(length / 60)}分` : "はじめから"}</small></button>
          </div>}
          {story && (yt || song.src === "out") && <p className="till">{all ? "1曲を歌いきると、敵を倒せます。" : whole ? "1番を歌いきると、敵を倒せます。" : "サビを歌いきると、敵を倒せます。"}</p>}
          {song.src === "out" && <p className="till bring">伴奏と歌詞は、カラオケアプリなどで<wbr />ご用意ください。なくても歌えます。</p>}
          {(yt || song.src === "out") && <>
            {team && <DuoTip long={whole} />}
            {yt && !team && own && <p className="till">前に歌った自分の歌声が、お手本のバーになります。</p>}
            <Adjust phones={ears} note={ears.on ? "" : "使わない場合は、伴奏の音を小さめにしてください"} line={yt && !whole ? <>サビは <b>{clock(drag ?? spot.at)}</b>{spot.sure ? "" : " ごろ"}</> : ""}>
              {yt && !whole && <><label className="spotbar">サビの始まり<input type="range" min="0" max={most} step="1" value={Math.min(most, Math.round(drag ?? spot.at))} aria-valuetext={clock(drag ?? spot.at)} onChange={(e) => setDrag(+e.target.value)} onPointerUp={() => drag != null && move(drag)} onKeyUp={() => drag != null && move(drag)} /></label>
                <small>動かした位置から再生します。サビの位置は、ほかの利用者にも共有されます。<span className="nb">送信するのは、動画のIDと秒数だけです。</span></small></>}
            </Adjust>
          </>}
          </Roll>
          {(yt || song.src === "out") && error && <Oops text={error} onSkip={onSkip} />}
          <div className="acts">
            {(yt || song.src === "out") && (vErr ? <button className="go" onClick={() => { setVErr(""); change({ src: "out" }); }}><Speaker size={20} />ほかの音で歌う</button> : <button className="go" onClick={() => ears.before(start)}><Mic size={20} />歌う</button>)}
            {yt && !vErr && <button className="quietbtn" onClick={() => change({ src: "out" })}>動画なしで歌う</button>}
            <button className="quietbtn" onClick={() => leave(onBack)}>曲を選び直す</button>
          </div>
        </section>}
        {phase === "tune" && <section className="slip tuning" role="status"><h2>まだ歌わないでください</h2><p>{yt ? "動画が流れたら、伴奏の聞こえ方を測ります。" : "伴奏だけを流してください。まわりの音を測ります。"}</p><strong>{ui.left}</strong></section>}
        {phase === "loud" && <section className="slip loud" role="alert"><h2>声を測れませんでした</h2><p>まわりの音が大きく、声と区別できません。イヤホンを使うか、伴奏の音を下げて、<span className="nb">もう一度お試しください。</span></p><div className="acts"><button className="go" onClick={() => { if (yt) { cue(); player.current?.playVideo?.(); run.current.cued = false; } tune(); }}>もう一度測る</button><button onClick={() => { quit(); player.current?.pauseVideo?.(); setPhase("ready"); }}>やめる</button></div></section>}
        {result && <section className="slip split result"><Result r={result} save={save}>
          <button className="go" onClick={() => { setResult(null); setPhase("ready"); }}>もう一度歌う</button>
          <button data-back="" onClick={() => leave(onBack)}>曲を選び直す</button>
          {!story && <button onClick={() => leave(onExit)}>終わる</button>}
        </Result></section>}
        {rest && <Rest cut={rest === "cut"} onGo={() => run.current?.hold?.(null)} onAgain={() => stopAll()} onQuit={() => leave(onExit)} />}
        {arena ? !ui.fell && <button className="close" aria-label="一時停止" onClick={() => halt()}><Pause /></button> : !result && !rest && <button className="close" aria-label="戦いをやめる" onClick={() => leave(onExit)}><X /></button>}
      </div>
    </div>
  );
}
