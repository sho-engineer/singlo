// サビバトル: 1フレーズ歌うごとに、実測した正確さで攻撃が決まる
import { noMic } from "./tally";
import { micWhy } from "./mic";
import { Adjust, AskPhones, usePhones } from "./Phones";
import { Oops } from "./Oops";
import { onCut } from "./Rest";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, Volume2, Mic, Minus, Plus, Pause, AudioLines, RotateCcw } from "lucide-react";
import { Ear } from "./ear";
import { Lag } from "./lag";
import { pageBoard, pageLayout, rectsOf } from "../pitch";
import { pagesOf, phraseAccuracy, gradeOf, TechCounter } from "../phrase";
import { Fx, TECH_COLOR } from "../fx";
import { NAMES } from "../technique";
import { microphone } from "../Player";
import { SONGS, lyric } from "./songs";
import { classicBy } from "./songbook";
import { arrange } from "../sound";
import { boostOf } from "../engine/songbattle";
import { statsOf, levelOf, reward, nameOf } from "./hero";
import { measure, better } from "./voice";
import { keepTake } from "./takes";
import { band } from "./band";
import { strike, noteHit, COMBO, battleAdvice, SPECIAL } from "./core";
import { hushPages, barHp, KEEP_ROW, Reserve } from "./duel";
import { Bout, FINISH, TRICKS, paceOf, forceOf, easeOf } from "./foe";
import { Clash, Band, Vital, FinishCut, Danger, Versus, Fell, useFire, Say } from "./Clash";
import { Talk, afterword } from "./words";
import { palOf } from "./pals";
import { BATON, JOIN, goodOf, pairOf, partsOf, passesOf } from "./duo";
import { DuoTip, Turn } from "./Duo";
import { askTalk } from "./aitalk";
import { Se, loadSe } from "./se";
import { amb } from "./amb";
import { feelOf, WILD } from "./hue";
import { Hue, Truth, reach } from "./Hue";
import { keyOf, setKey, KEYS } from "./range";
import { sing as lolo, openVoice } from "./lolo";
import { Scene, lit, clear as dry } from "./scene";
import { moodOf } from "./mood";
import { still, foeLook } from "./Stage";
import { Result } from "./Finale";
import { Brush, Roll, Ruby, art, named, widthOf, heldOf } from "./ui";

const SKIN = { bar: "#b6a8ff", hit: "#85f7dc", missed: "#625f86", line: "#fff6e0" };
const RANK = { easy: 1, normal: 2, hard: 3 };
function words(canvas, geo, page, pos) {
  if (!geo) return;
  const g = canvas.getContext("2d"), px = Math.max(12, Math.min(17, geo.w * 0.03));
  g.font = `800 ${px}px "Noto First", "Noto Sans JP Variable", sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "top";
  g.lineJoin = "round";
  for (const n of page.notes) {
    const x = (geo.x(n.t) + geo.x(n.t + n.len)) / 2, y = Math.min(canvas.clientHeight - px - 2, geo.y(n.p) + geo.size / 2 + 4);
    g.lineWidth = 4;
    g.strokeStyle = "rgba(8,5,30,.9)";
    g.strokeText(n.x, x, y);
    g.fillStyle = pos >= n.t ? "#8ef6d6" : "#fff";
    g.fillText(n.x, x, y);
  }
}

// track = 曲えらびで選んだ、バーのある歌（なければ、その場面の歌）。onWon = 勝ったあとを物語にまかせるとき
export function Battle({ step, duo, save, track, onEnd, onExit, onBack, onWon, onSkip }) {
  const [whole, setWhole] = useState(true), free = step.free, base = track || (free ? classicBy(step.song) : SONGS[step.song]), short = step.boss && base.sabi && SONGS[base.sabi], // short = 話のさいごの戦いで、サビだけを選んだときの版
    song = short && !whole ? short : base, pages = pagesOf(song), lineOf = (p) => song.lines[p.notes[0].i],
    first = song.notes[0].t, tick = song.meter === 6 ? 3 : 1, // 歌い出しの拍と、数える間隔
    chorusAt = song.chorusAt ?? (free ? pages[free.plan.findIndex((p) => p.kind === "chorus")].a : pages[0].a), st = statsOf(save.xp, save.equip), { level } = levelOf(save.xp),
    full = free ? step.hp : barHp(step.hp, pages.filter((p) => p.notes[0].part !== "verse").length), startHp = free ? full : Math.max(1, Math.round(full * (save.damage?.[step.id] ?? 1))),
    team = useMemo(() => (duo ? pairOf(save) : null), [duo]), parts = team && partsOf(pages.map((p) => ((p.b - p.a) * 60) / song.bpm)), // ふたりで歌うときの、ふたりと、フレーズごとの歌う人
    quiets = hushPages(pages, step.rank || RANK[free?.difficulty] || 1), foe = step.foeArt || foeLook(free?.foe.id, save), mind = free ? { feel: WILD[free.foe.id] } : step;
  const [phase, setPhase] = useState("ready"), // ready → sing → result
    [error, setError] = useState(""),
    ears = usePhones(),
    [pitch, setPitch] = useState(() => keyOf(song, save.voice)), key = pitch.key,
    [demo, setDemo] = useState(false),
    [ui, setUi] = useState({ hp: startHp, pos: 0 }),
    [cut, setCut] = useState(null),
    [consent, setConsent] = useState(false),
    [result, setResult] = useState(null), [paused, setPaused] = useState(false), [deaf, setDeaf] = useState(null), [versus, setVersus] = useState(false);
  const mood = useMemo(() => moodOf(song), [song.id, song.hue]), stage = step.stage || (step.boss || (free && step.bg === "street") ? "shop" : "rain"); // 歌いはじめの舞台
  const board = useRef(), fxc = useRef(), scenec = useRef(), root = useRef(), live = useRef({});
  const quit = useRef(() => {});
  useEffect(() => () => { live.current.demo?.close(); quit.current(); }, []);
  // 歌う前は、低い太鼓が鳴っている。お手本を聴く間は止める
  useEffect(() => { loadSe(); if (phase === "ready" && !demo && !versus) return amb.tension(); }, [phase, demo, versus]);

  // 歌う前の画面でも敵を動かす
  useEffect(() => {
    if (phase === "sing") return;
    let raf, last = 0;
    const scene = new Scene(scenec.current, ["sing_" + save.hero.slice(-1), foe]), quiet = still();
    const loop = (now) => {
      if (now - last > 33) { last = now; scene.draw(now, { hp: ui.hp / full, boss: step.boss, foe, dead: result?.won, still: quiet, hero: save.hero, stage: result?.won ? lit(stage) : stage, joy: !!result?.won, pale: result?.won ? 0 : 1 }); }
      if (!quiet || !result?.won || now < last + 1) raf = requestAnimationFrame(loop);
    };
    scene.gone = result?.won ? 1 : 0;
    if (result?.won) scene.play("joy");
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  const hush = () => { live.current.demo?.close(); live.current.demo = null; setDemo(false); }, tune = (k) => { hush(); setKey(song.id, k); setPitch(keyOf(song, save.voice)); };
  async function listen() {
    if (live.current.demo) { live.current.demo.close(); live.current.demo = null; return setDemo(false); }
    const ctx = new AudioContext(), sec = 60 / song.bpm, known = !song.rpg, from = known ? first : song.notes.find((n) => n.t >= chorusAt).t; // みんなの歌は歌い出し、この作品の歌はサビ
    live.current.demo = ctx;
    setDemo(true);
    const voice = await Promise.race([ctx.resume().then(() => openVoice(ctx, song.id)), new Promise((r) => setTimeout(r, 3500, null))]);
    if (live.current.demo !== ctx) return;
    const list = song.notes.filter((n) => n.t >= from && (!known || n.t < from + 15 / sec)).map((n) => ({ ...n, t: n.t - from }));
    lolo(ctx, ctx.destination, list, { at: ctx.currentTime + 0.12, sec, key, gain: 0.5, voice, from: from - song.notes[0].t });
    setTimeout(() => { if (live.current.demo === ctx) { ctx.close(); live.current.demo = null; setDemo(false); } }, (list.at(-1).t + list.at(-1).len) * sec * 1000 + 400);
  }

  async function sing(phones) {
    if (live.current.busy) return;
    live.current.busy = true;
    live.current.demo?.close();
    live.current.demo = null;
    setDemo(false);
    let ctx, stream;
    try {
      ctx = new AudioContext();
      await ctx.resume();
      stream = await microphone();
    } catch (e) {
      ctx?.close();
      live.current.busy = false;
      noMic(); return setError(micWhy(e));
    }
    setError("");
    // 拍子木のあと、太鼓の一打で始まる
    const se = new Se(ctx, 0.62), left = () => { stream.getTracks().forEach((t) => t.stop()); ctx.close(); live.current.busy = false; };
    se.play("go"); setVersus(true); quit.current = () => { clearTimeout(wait); left(); };
    const wait = setTimeout(() => { setVersus(false); setPhase("sing"); se.set(phones ? 0.5 : 0.4); setTimeout(() => run(ctx, stream, se, phones), 30); }, 1150);
  }

  function run(ctx, stream, se, phones) {
    let rec, chunks = [];
    let recAt = 0;
    if (window.MediaRecorder) try { recAt = ctx.currentTime; rec = new MediaRecorder(stream); rec.ondataavailable = (e) => e.data.size && chunks.push(e.data); rec.start(); } catch { rec = null; }
    const pal = team ? "lolo" : palOf(step.id, save), quiet = still(), scene = new Scene(scenec.current, [...(team || [save]).map((x) => "sing_" + x.hero.slice(-1)), foe]), fx = new Fx(fxc.current),
      ear = new Ear(ctx, stream, { hop: 0.05 }),
      eng = song.bars ? band(ctx, song, { key, back: phones ? 0.6 : 0.42, guide: phones ? 0.4 : 0 }) : arrange(ctx, song, 0, key, 1, phones ? 1.1 : 0.8, phones ? 0.4 : 0), bps = song.bpm / 60,
      sung = song.notes.reduce((a, n) => a + n.len, 0) / bps, hits = new Map(), counter = new TechCounter(), done = [], errors = [], timers = [], frames = [], events = [],
      hero = { level, rec: step.rec || 1, better: better(save.log, song.id, key, "quest"), equip: save.equip, friends: team || pal !== "lolo" ? 1 : 0 },
      bout = new Bout({ st, attack: free ? Math.round(free.plan.reduce((a, p) => a + p.attack, 0) / free.plan.length) : step.foe, moves: step.moves || TRICKS[free.foe.id], big: step.big, rank: step.rank || RANK[free?.difficulty] || 1, boss: !!step.boss, help: save.help?.[step.id], endless: !!free, gentle: step.gentle, pal, pace: paceOf({ bar: true, boss: step.boss, sung }), ease: easeOf(pages.filter((p) => p.notes[0].part !== "verse").length), force: forceOf({ bar: true, boss: step.boss, gentle: step.gentle, sung }) }),
      clash = new Clash({ bout, se, scene: () => scene, foe: step.enemy }),
      talk = new Talk({ id: step.id, save: team ? { ...save, pal: "lolo" } : save, again: save.log.some((x) => x.sid === song.id), match: !!song.hue && reach(song.hue, feelOf(mind, startHp / full).hue).power > 1, boss: !!step.boss });
    if (!song.rpg) askTalk("fight", { title: song.title, by: song.artist }, { id: free || step.wild ? "free" : step.id }).then((x) => !over && talk.learn(x));
    // 伴奏が消えるフレーズ。バーは残し、音だけを消す
    const sound = [eng.master, eng.mel].map((g) => [g.gain, g.gain.value]), hear = (on) => sound.forEach(([g, v]) => g.setTargetAtTime(on ? v : 0, ctx.currentTime, 0.03));
    let eaten = null, kept = 0, made = 0; const who = (k) => (parts ? parts[k] : 0), solo = (k) => (who(k) === JOIN ? parts.findLast((x, i) => i <= k && x !== JOIN) ?? 0 : who(k)), face = (k) => (team ? { hero: team[solo(k)].hero, mate: who(k) === JOIN ? team[1 - solo(k)].hero : null } : { hero: save.hero }); // made = つながったバトン
    // 物語の敵は、歌の終わりまで倒れない。早く届いた分は、さいごのフレーズにためる
    const pool = free ? null : new Reserve(full, startHp), lastAt = pages.at(-1).a, went = () => (eng.beat() - first) / Math.max(1, lastAt - first),
      wound = (d, deep) => { const was = hp; hp = pool ? pool.cut(hp, d, went(), deep) : Math.max(0, hp - d); return was - hp; }, real = () => (pool ? pool.real(hp) : hp);
    let saidHeld = false, dumb = 0, peak = 0, told = false; // 声がまだ一度も入っていない秒、いちばん大きかった音、知らせたか
    // 音符がつまっている所（拍の4分の1ごと）。敵が攻めてよいのは、これから3拍のほとんどで声を出せて、伴奏の消える所にかからないところだけ
    const busy = Array.from({ length: Math.ceil(song.end * 4) + 1 }, (_, i) => { const a = i / 4, b = a + 2.4 * bps; return !pages.some((p) => quiets.includes(p.k) && b + 0.8 * bps > p.a - 2 && a < p.b) && song.notes.reduce((t, x) => t + Math.max(0, Math.min(b, x.t + x.len) - Math.max(a, x.t)), 0) >= (b - a) * 0.62; }), shown = {};
    let onNote = false, near = false, samples = [], techs = [], marks = [], next = 0, voiced = -999, hp = startHp, charge = 0, raf, over = false, lastMic = -1, lastDraw = 0, lastTech = 0, dropped = false, note = null, meter = 0,
      combo = 0, best = 0, burst = null, crit = false, nextNote = 0, loose = 0, begun = false, fell = 0, hold = 0, heart = feelOf(mind, startHp / full), truth = null, seenAt = 0, cutEnd = 0, lastNote = null, noteAt = 0;
    // 見せかけの気持ちがはがれて、本音が見える
    const look = () => { if (hp > 0 && hp / full < 0.55) talk.hear("half", performance.now()); const now = feelOf(mind, hp / full); if (now.hue === heart.hue) return; heart = now; if (now.say) { truth = now; seenAt = 0; } }, telling = () => truth && (!seenAt || performance.now() - seenAt < 3000);
    // 音符が1つ終わるごとに、続けて合っているかを数える。効果も表示も節目だけ
    function noteEnd(n) {
      const ok = noteHit(hits.get(n));
      combo = ok ? combo + 1 : 0;
      best = Math.max(best, combo);
      if (ok && n.len >= 2) bout.cover(); // のばした音は、盾になる
      const c = COMBO[combo];
      if (!ok || !c) return;
      burst = { n: combo, text: c[0], at: performance.now() };
      if (combo === 10) crit = true;
      if (combo === 20) bout.gain(20);
      if (c[1] && hp > 0) { wound(c[1]); scene.play("attack"); scene.hit(c[1] * 2); se.play("hit1", { pan: 0.35 }); look(); }
    }
    const reread = () => { if (truth && seenAt && performance.now() - seenAt < 2000) seenAt = 0; }; // 気持ちの文を読んでいる途中でほかの演出が出たら、終わったあとで、もう一度見せる
    const cutin = (x, ms) => { if (x.finish) reread(); cutEnd = performance.now() + ms; setCut(x); timers.push(setTimeout(() => setCut((c) => (c === x ? null : c)), ms)); };
    const close = () => {
      over = true;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      eng.stop();
      if (rec?.state === "recording") rec.stop();
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      document.removeEventListener("visibilitychange", hide);
      live.current.busy = false;
      quit.current = () => {};
    };
    let held = false, wish = false; // held = 一時停止、wish = 伴奏の消えている間に押された必殺技
    const hide = () => { if (document.hidden && !held) live.current.hold(true); }; // 画面を離れたら止める。戻ったら、「続ける」を押してから
    document.addEventListener("visibilitychange", hide);
    quit.current = close;
    live.current.hold = (on) => { if (over || (fell && on)) return; held = on; on ? ctx.suspend() : ctx.resume(); try { rec?.[on ? "pause" : "resume"](); } catch { /* 録音していない */ } setPaused(on); if (!on) setDeaf(null); };
    onCut(stream, () => { if (over || fell) return; setDeaf("cut"); live.current.hold(true); }); if (document.hidden) hide();
    ctx.onstatechange = () => { if (!held && !over && !["running", "closed"].includes(ctx.state)) live.current.hold(true); }; // 電話などで、端末が音を止めたとき
    function phraseEnd(page, geo) {
      const acc = phraseAccuracy(page.notes, hits), grade = gradeOf(acc), kinds = [...new Set(techs)], plan = free?.plan[page.k], verse = page.notes[0].part === "verse";
      const gone = quiets.includes(page.k), keep = gone ? (acc >= 0.5 ? "keep" : acc >= 0.2 ? "cut" : "gone") : null; // 伴奏のないあいだも、歌えていたか
      if (keep === "keep") kept++;
      const baton = !!parts && page.k > 0 && who(page.k) !== who(page.k - 1) && acc >= 0.6; if (baton) { made++; bout.gain(10); se.play("good", { pan: -0.35 }); } // 交代したすぐあとの声が、続いていた
      const last = page === pages.at(-1), critical = crit && !verse, tie = reach(song.hue, heart.hue), r = strike({ acc, grade, techs: kinds, stars: save.stars, charge: verse ? 0 : charge, hero, boost: (baton ? BATON : 1) * boostOf(plan) * (critical ? 1.25 : 1) * (keep === "keep" ? 1.35 : 1) * tie.power }),
        b = bout.phrase({ score: acc || 0, techs: kinds.length, damage: verse || !r.measured ? 0 : r.damage, sure: !!keep || last, calm: gone || quiets.includes(page.k + 1) }); // 敵がかわしたり、切り返したりする
      if (critical) crit = false;
      if (keep) { bout.hush(keep); talk.hear(keep === "keep" ? "kept" : "broke", performance.now()); }
      else if (acc >= 0.6) talk.praiseFor({ techs: kinds, just: acc >= 0.85, long: page.notes.some((x) => x.len >= 3 && noteHit(hits.get(x))) }, performance.now());
      done.push({ who: who(page.k), text: lineOf(page), acc, grade, techs: kinds, damage: b.damage, verse, end: ctx.currentTime - recAt });
      techs = [];
      const extra = last && pool ? pool.release() : 0; if (extra) { b.damage += extra; b.dodge = false; hold = performance.now() + 2400; } // ためた分は、さいごの声といっしょに届く
      if (last) timers.push(setTimeout(() => { if (hp > 0 && bout.ready) fire(); }, 900)); // 使わなかった必殺技は、さいごの一声で出る
      if (last && bout.ready) hold = Math.max(hold, performance.now() + 2900);
      if (!r.measured && !extra) { note = { id: page.k, text: gone ? KEEP_ROW.gone : "声が届かない", grade: "none" }; return; }
      const rects = geo ? rectsOf(geo, page.notes) : [];
      if (!quiet) rects.forEach((q) => fx.burst(q.x + q.w / 2, q.y, "#85f7dc", 5, 70));
      if (verse && !extra) {
        charge = Math.min(1, charge + acc / 4 + kinds.length * 0.04);
        note = { id: page.k, text: baton ? "バトンがつながった" : "声がたまった", grade, power: Math.round(charge * 100) + "%" };
        return;
      }
      const land = () => {
        if (over) return;
        if (b.dodge) return;
        const cut = wound(b.damage), saved = pool && !pool.open && cut < b.damage * 0.4;
        look(); bout.left(real() / full); if (acc >= 0.3 && !last) clash.landed();
        scene.hit(b.damage);
        scene.play(r.special ? "magic" : "attack");
        se.play(b.crit || critical ? "crit" : b.damage >= 95 ? "hit3" : b.damage >= 50 ? "hit2" : "hit1", { pan: 0.35 });
        if (!quiet) { const p = scene.heart(fxc.current); fx.burst(p.x, p.y, "#ffb35c", 46, 230); }
        if (saved && !keep && !saidHeld) { saidHeld = true; note = { id: page.k, text: "とどめの力をためた", grade: "yellow", power: b.damage }; return; }
        if (extra) { note = { id: page.k, text: r.measured ? "歌いきった！" : "声が届いた", grade: "rainbow", power: b.damage, big: true }; scene.hit(200); return; }
        note = { id: page.k, text: keep ? KEEP_ROW[keep] : baton ? "バトンがつながった" : r.special ? SPECIAL[r.special] : tie.power > 1 && acc >= 0.5 ? "よく届いた" : { rainbow: "響いた", yellow: "届いた", red: "かすめた", blue: "まだ遠い" }[grade], grade: keep === "keep" ? "rainbow" : grade, power: b.damage, crit: (critical || b.crit) && !keep, big: keep === "keep" };
      };
      if (r.special && !b.dodge && !telling() && performance.now() - (shown[r.special] || -1e5) > 12000 && (shown[r.special] = performance.now())) cutin({ tech: r.special, color: TECH_COLOR[r.special] }, 850);
      if (quiet || !rects.length) return land();
      const to = scene.heart(fxc.current), from = scene.mic(fxc.current);
      fx.trail(from, to, "#85f7dc", { dur: 0.42, bend: -14, width: 5, done: land });
    }
    // 必殺技: 歌の力が満ちたら、いつでも。曲の題が、画面いっぱいに出る
    function fire() {
      if (over || fell || !bout.ready || bout.kneel) return;
      if (eaten != null || near) return void (wish = true); // 伴奏の消えている間に押したら、つないだあとで出す
      clash.fired();
      const sung = done.filter((d) => d.acc != null), avg = sung.length ? sung.reduce((a, d) => a + d.acc, 0) / sung.length : 0.5, power = bout.finish(avg, full, reach(song.hue, heart.hue).power), color = (FINISH[song.hue] || FINISH.none)[1];
      cutin({ finish: true }, 950); scene.finish(color, 0.2); timers.push(setTimeout(() => over || se.play("finish"), 200));
      timers.push(setTimeout(() => {
        if (over) return;
        wound(power, 0.14); look(); bout.left(real() / full); scene.hit(200);
        if (!quiet) { const p = scene.heart(fxc.current); fx.burst(p.x, p.y, color, 90, 330); }
        note = { id: "f" + performance.now(), text: "必殺技", grade: "rainbow", power, big: true };
      }, 960));
    }
    live.current.fire = fire;
    // 力つきた。歌が止まり、しばらくして結果へ
    function fall() { fell = performance.now(); se.set(0.6); hear(false); setCut(null); timers.push(setTimeout(finish, 2700)); }
    function finish() {
      close();
      const heard = done.some((d) => d.acc != null), won = hp <= 0 && !fell, entry = heard && !team ? measure(song, frames, events, { key, mode: "quest" }) : null, // 最大コンボも一緒に残す
        gain = reward({ base: step.xp || free?.base || 30, won, phrases: done, first: !save.won?.[step.id] }), after = levelOf(save.xp + gain.xp),
        was = team ? null : save.log.findLast((r) => r.sid === song.id && r.key === key && r.mode === "quest");
      if (entry) entry.best = best;
      // 録音は、メモリーの中だけ。端末に残すのは、本人が選んだときだけ
      const tape = rec ? new Promise((ok) => rec.addEventListener("stop", () => ok(new Blob(chunks, { type: rec.mimeType })), { once: true })) : null, top = done.filter((d) => d.acc != null && !d.verse).sort((a, b) => b.acc - a.acc)[0];
      const stored = tape && consent && heard && !team ? tape.then((b) => b.size > 0 && keepTake(song.id, key, b, entry)) : null;
      setCut(null);
      setUi((u) => ({ ...u, hp, held: 0 }));
      const count = save.log.filter((r) => r.sid === song.id).length + 1, say = team ? heard && !fell && { who: "ロロ", face: "lolo", fact: "duo", text: made ? "ふたりの声、つながってた。" : "となりに、だれかいるって、いいね。" } : heard && !fell ? afterword({ id: step.id, save, count, acc: entry?.axes.acc, wasAcc: was?.axes.acc, kept: [kept, quiets.length] }) : null, out = { stored, voice: won && tape ? { blob: tape, end: top?.end, title: song.title } : null, word: say && { ...say, ask: song.rpg || team ? null : askTalk("after", { title: song.title, by: song.artist }, { id: free || step.wild ? "free" : step.id, fact: say.fact }) }, kind: "bar", title: song.title, by: song.rpg ? null : song.artist, free: !!free, won, heard, phrases: done, left: won ? hp : Math.max(1, real()), full, best, gain, after, from: level, acc: entry?.axes.acc, was: was?.axes.acc, wasBest: was?.best, advice: battleAdvice(done, errors), kept: [kept, quiets.length], first: !team && count === 1, count: team ? 0 : count, duo: team && { team, made, passes: passesOf(parts), good: goodOf(done.map((d) => ({ who: d.who, score: d.acc, word: d.acc >= 0.5 ? `「${d.text}」が、よく届いた` : null }))) }, hue: song.hue, lost: !!fell };
      if (won) amb.se(onWon ? "stand" : "win");
      onEnd({ size: free ? "all" : short && !whole ? "sabi" : step.boss ? "one" : "sabi", duo: !!team, won, lost: !!fell, left: won ? 1 : Math.max(1, real()) / full, stay: true, entry, gain, last: heard ? { title: song.title, kind: song.rpg ? "learned" : "bar" } : null, kept });
      if (won && onWon) return onWon(out);
      setResult(out);
      setPhase("result");
    }
    // バーの canvas の座標を、画面全体に重ねた光の canvas の座標へ直す
    const shift = (geo) => {
      if (!geo) return null;
      const a = board.current.getBoundingClientRect(), b = fxc.current.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
      return { ...geo, x: (t) => geo.x(t) + dx, y: (p) => geo.y(p) + dy, w: geo.w + dx };
    };
    // 声の遅れ（ワイヤレスのイヤホンなど）は、歌とメロディを重ねて見つけ、時刻だけを直す
    const lag = new Lag(song, bps, key), raws = []; let lagAt = 0;
    const take = ({ at, pitch, rms }) => {
      const heardAt = at - lag.slip * bps, n = song.notes.find((x) => heardAt >= x.t && heardAt < x.t + x.len);
      if (n) {
        let e = (pitch - n.p - key) * 100, oct = 0;
        if (Math.abs(e) > 650) { oct = Math.round(e / 1200); e -= 1200 * oct; }
        const ok = Number.isFinite(e);
        frames.push({ t: heardAt, n, e: ok ? e : NaN, rms, oct });
        samples.push({ t: heardAt / bps, p: ok ? e / 100 : NaN, q: n.p /* 目標からのずれで渡す: メロディの動きを技と数えないため */ });
        if (ok) {
          if (heardAt - n.t > 0.15) errors.push(e);
          if (!hits.has(n)) hits.set(n, []);
          hits.get(n).push({ t: heardAt, error: e, hit: Math.abs(e) <= 60, duration: bps * 0.075 });
        }
      } else if (samples.length && Number.isFinite(samples.at(-1).p)) samples.push({ t: heardAt / bps, p: NaN });
      return !!n && Number.isFinite(pitch) && hits.get(n)?.at(-1)?.hit;
    };
    function frame(now) {
      if (over) return;
      raf = requestAnimationFrame(frame);
      if (held) return;
      if (fell) { if (now - lastDraw < 30) return; lastDraw = now; clash.react(now); scene.draw(now, { hp: hp / full, boss: step.boss, foe, ...face(Math.min(next, pages.length - 1)), mate: null, still: quiet, down: 2, stage, pale: 1, eat: 0.75, rage: true }); return setUi((u) => ({ ...u, fell: true, clash: null, note: null, burst: null, soon: false, mute: null, truth: null, loose: false, telop: false })); }
      const pos = eng.beat(), delay = (ctx.outputLatency || ctx.baseLatency || 0) + 0.03; // 出力の遅れと、解析の窓の半分
      let heardAt = pos - (delay + lag.slip) * bps;
      if (now - lastMic > 40) {
        const dt = Math.min(0.2, (now - lastMic) / 1000), beat = Math.floor(heardAt * 4);
        lastMic = now;
        for (const { back, pitch, rms } of ear.read()) {
          const x = { at: pos - (delay + back) * bps, pitch, rms };
          meter = rms; if (Number.isFinite(pitch) && meter > 0.008) voiced = now;
          raws.push(x); lag.add(x.at, pitch); onNote = take(x);
        }
        // 遅れが見つかったら、ここまでの声も、正しい時刻で並べ直す（技の数は、そのまま残す）
        if (now - lagAt > 900) { lagAt = now; if (lag.update()) { heardAt = pos - (delay + lag.slip) * bps; frames.length = errors.length = 0; hits.clear(); samples = []; raws.forEach(take); samples = []; counter.restart(); } }
        // 敵の番。間奏・伴奏の消える間・場面の演出の間は、動かない
        if (!begun && pos > first - 2.5 * tick) { begun = true; bout.begin(); }
        if (real() <= 0) bout.endless = true; // ほどけはじめたあとは、もう負けない
        bout.tick(dt, { on: now - voiced < 130, good: onNote, can: !!busy[beat] && eaten == null && !near && !telling() && now - loose > 2600 && now > cutEnd });
        if (bout.lost && !fell) return fall();
        // はじめから声がまったく入らないまま、歌う所が5秒すぎたら、止めて知らせる（最後まで歌わせてから「測れませんでした」と言わない）
        peak = Math.max(peak, meter); if (voiced < 0 && !told && song.notes.some((x) => heardAt >= x.t && heardAt < x.t + x.len) && (dumb += dt) >= 5) { told = true; setDeaf(peak < 0.004 ? "none" : "small"); return live.current.hold(true); }
        if (now - lastTech > 250) {
          lastTech = now;
          for (const e of counter.update(samples)) {
            const at = e.t * bps, near = song.notes.findLast((x) => x.t <= at + 0.05) || song.notes[0];
            techs.push(e.type);
            events.push(e);
            marks.push({ type: e.type, pos: at, p: near.p });
          }
        }
      }
      if (now - lastDraw < 30) return;
      lastDraw = now;
      if (song.drop != null && !dropped && pos >= song.drop) { dropped = true; cutin({ hush: true }, (3.4 / bps) * 1000); }
      // 伴奏を消す・戻す。1拍半前に知らせる
      const mute = pages.find((p) => quiets.includes(p.k) && pos >= p.a - 0.12 && pos < p.b), soon = !mute && pages.some((p) => quiets.includes(p.k) && pos >= p.a - 2 && pos < p.a);
      if ((mute?.k ?? null) !== eaten) { eaten = mute?.k ?? null; hear(!mute); if (!mute && wish) { wish = false; timers.push(setTimeout(fire, 900)); } }
      near = soon; se.mute = !!mute; clash.busy = !!soon || !!mute || !!truth || now < cutEnd; clash.react(now).forEach((e) => e.kind === "stand" && talk.hear("stand", now));
      const hush = song.drop != null && pos >= song.drop && pos < chorusAt - 0.4;
      const cv = clash.view(now);
      if (real() <= 0 && !loose && !note?.big && !mute && !soon && now > cutEnd && !telling() && !(cv.kneel || cv.warn || cv.say)) loose = now; // ほかの文が空いてから見せる
      if (bout.peril && !bout.kneel) talk.hear("peril", now);
      const telop = pos < first + 3 || (song.drop != null && pos >= chorusAt - 0.4 && pos < chorusAt + 7), said = talk.view(now, hp > 0 && begun && !hush && !mute && !soon && now > cutEnd && !telling() && !(cv.kneel || cv.warn || cv.say) && !(telop && !talk.now));
      const page = pages.find((p) => heardAt < p.b) || pages.at(-1), geo = pageBoard(board.current, song, heardAt, hits, { marks, plain: quiet, skin: SKIN, tag: Math.max(0, Math.min(100, Math.round((heardAt / song.end) * 100))) + "%" });
      if (song.notes[0].x) words(board.current, geo, page, heardAt);
      const plan = free?.plan[page.k];
      while (nextNote < song.notes.length && heardAt > song.notes[nextNote].t + song.notes[nextNote].len + 0.08) noteEnd(song.notes[nextNote++]);
      if (plan?.hide) { const g = board.current.getContext("2d"), w = board.current.clientWidth, h = board.current.clientHeight; g.clearRect(0, 0, w, h); g.fillStyle = "#d6d9ea"; g.textAlign = "center"; g.font = '400 24px "Dela Gothic One", sans-serif'; g.fillText("耳だけで、同じ形を歌う", w / 2, h / 2); }
      while (next < pages.length && heardAt > pages[next].b + 0.12) phraseEnd(pages[next], shift(layoutFor(board.current, pages[next]))), next++;
      const chorus = pos >= chorusAt - 0.4, fine = chorus && mood !== "shower";
      if (note !== lastNote) { lastNote = note; noteAt = now; }
      if (note?.big && now - noteAt > 1900) note = lastNote = null; // 消えた数字を残しておくと、下の文まで引っこんだままになる
      if (mute || soon || hush || bout.kneel) reread();
      if (truth && !seenAt && !mute && !soon && !hush && !bout.kneel && now > cutEnd && now - noteAt > 1750) { // 数字が消えてから、気持ちの文を出す
        seenAt = now; hold = Math.max(hold, now + 2400); scene.play("guard"); }
      scene.draw(now, { hp: hp / full, boss: step.boss, foe, dead: free ? hp <= 0 : false, calm: hush, still: quiet, rain: !fine, ...face(page.k), down: bout.kneel ? 2 : bout.peril, menace: clash.menace, rage: bout.rage && hp > 0, voice: now - voiced < 160 ? 0.35 + meter * 5 : 0, stage: step.boss && chorus ? lit(stage) : fine ? dry(stage) : stage, eat: mute ? 1 : soon ? 0.4 : 0, chorus: chorus ? 1 : 0, pale: chorus ? 0 : 1, mood });
      fx.frame(now);
      setUi({ pos, hp, held: pool ? pool.held : 0, charge, note, meter, hush, clash: cv, burst: burst && now - burst.at < 1100 ? burst : null, chorus, soon, loose: loose > 0 && now - loose < 3200 && pos < pages.at(-1).a, mute: mute ? (mute.b - pos) / (mute.b - mute.a) : null, telop: telop && !said, said, count: first - pos > 0 && first - pos <= 4 * tick ? Math.ceil((first - pos) / tick) : 0, k: page.k, heart, truth: truth && seenAt && now - seenAt < 2800 ? truth : null });
      if (pos >= song.end + 0.5 && now > hold) finish();
    }
    raf = requestAnimationFrame(frame);
  }

  useFire(phase === "sing" && !paused, () => live.current.fire?.());
  const n = ui.note, down = !!ui.clash?.kneel, banded = down || !!(ui.clash?.warn || ui.clash?.say), me = nameOf(save), you = team ? team.map((x) => x.name).join(" と ") : me, turn = parts ? parts[ui.k ?? 0] : 0, lead = team && phase === "sing" ? team[turn === JOIN ? 0 : turn].hero : save.hero, after = parts && parts.findIndex((x, i) => i > (ui.k ?? 0) && x !== turn), again = () => { quit.current(); setPaused(false); setDeaf(null); setUi({ hp: startHp, pos: 0 }); setPhase("ready"); };
  return (
    <div className={"rpg battle in-" + phase + (ui.hush || ui.mute != null ? " hush" : "") + (result?.won ? " won" : "")} ref={root}>
      <div className="enemy">
        <canvas ref={scenec} aria-hidden="true" />
        {!result?.won && <div className="foe">
          <b><AudioLines aria-hidden="true" />{step.enemy}<Hue k={(ui.heart || feelOf(mind, startHp / full)).hue} foe /></b>
          <small>{step.from}</small>
          <div className="hp" role="meter" aria-label="敵の残り" aria-valuemin="0" aria-valuemax={full} aria-valuenow={ui.hp}>
            <i style={{ width: (ui.hp / full) * 100 + "%", "--held": heldOf(ui.held, ui.hp) }} />
          </div>
        </div>}
        {phase === "sing" && <Danger v={ui.clash} />}
        <Vital hero={lead} name={team ? "ふたり" : me} lv={level} st={st} v={ui.clash} hue={song.hue} onFire={() => live.current.fire?.()} />
        {phase === "sing" && <Band v={ui.clash} hide={!down && (ui.soon || ui.mute != null || !!ui.truth || !!cut)} />}
        {phase === "sing" && ui.truth && !down && !cut?.finish && !ui.soon && ui.mute == null && <Truth feel={ui.truth} />}
        {phase === "sing" && !ui.loose && <Say x={ui.said} foe={step.enemy} />}
        {phase === "sing" && ui.loose && !banded && !cut && !ui.truth && !ui.soon && ui.mute == null && <div className="keepon loose" role="status"><b>ほどけはじめた</b><small>最後まで歌いきれ</small></div>}
        {phase === "sing" && !down && (ui.soon || ui.mute != null) && <div className="keepon" role="status"><b>{ui.mute == null ? "伴奏が消える" : "歌いつづけて"}</b>{ui.mute != null && <i><u style={{ width: ui.mute * 100 + "%" }} /></i>}</div>}
        {phase === "sing" && ui.telop && !banded && !ui.truth && !ui.soon && ui.mute == null && <p className="telop" key={String(ui.chorus)}><b>{song.title}</b>{song.credit?.map((c) => <small key={c}>{c}</small>)}<small>うた　{team ? "ふたり" : you}</small><small><Hue k={song.hue} />{reach(song.hue, (ui.heart || {}).hue).word}</small></p>}
        {phase === "sing" && ui.burst && <p key={ui.burst.n} className="chain"><b>{ui.burst.n}</b>{ui.burst.text}</p>}
        {phase === "sing" && n && (
          <p key={n.id + n.text} className={"strike " + n.grade + (n.big ? " big" : "")} role="status">
            {n.crit ? "クリティカル" : n.text}
            {n.power != null && <b>{n.power}</b>}
          </p>
        )}
        {cut?.finish && <FinishCut hero={lead} title={song.title} hue={song.hue} />}
        {cut?.tech && <div className="cutin" style={{ "--c": cut.color }} role="status"><img src={art(lead)} alt="" className={lead} /><div><small>{NAMES[cut.tech]}</small><b>{SPECIAL[cut.tech]}</b></div></div>}
      </div>
      {!result && phase !== "sing" && <button className="close" aria-label="戦いをやめる" onClick={() => { quit.current(); onExit(); }}><X /></button>}
      {phase === "sing" && !paused && <button className="close pause" aria-label="一時停止" onClick={() => live.current.hold(true)}><Pause /></button>}
      {paused && deaf && <div className="veil"><section className="slip rest deaf" role="alertdialog" aria-labelledby="deaf">
        <h2 id="deaf">{deaf === "cut" ? "マイクが切れました" : "声が届いていません"}</h2>
        <p>{deaf === "cut" ? "イヤホンかマイクをつなぎ直してください。" : deaf === "none" ? <><span className="nb">マイクに音が入っていません。</span><span className="nb">イヤホンをつけ直すか、</span><span className="nb">通話を終了してください。</span></> : "小さな声でも大丈夫です。口元をマイクに近づけてください。"}</p>
        <button className="go" autoFocus onClick={again}><Mic size={20} />はじめから歌う</button>
        {deaf !== "cut" && <button onClick={() => live.current.hold(false)}>このまま続ける</button>}
        {onSkip && <button className="quietbtn" onClick={() => { quit.current(); onSkip(); }}>声を出さずに進む</button>}
        <button className="quietbtn" data-back="" onClick={() => { quit.current(); onExit(); }}>戦いをやめる</button>
      </section></div>}
      {paused && !deaf && <div className="veil"><section className="slip rest" role="dialog" aria-label="ひと休み">
        <h2>ひと休み</h2>
        <button className="go" autoFocus onClick={() => live.current.hold(false)}>続ける</button>
        <button onClick={again}>はじめからやり直す</button>
        <button className="quietbtn" data-back="" onClick={() => { quit.current(); onExit(); }}>戦いをやめる</button>
      </section></div>}
      {phase === "sing" && (
        <div className={"singing" + (team ? " two" : "")}>
          {team && <Turn team={team} who={turn} next={after > 0 ? parts[after] : null} soon={after === (ui.k ?? 0) + 1} />}
          <div className="phrases" aria-hidden="true">
            {pages.map((p) => <i key={p.k} className={(p.k < ui.k ? "past " : p.k === ui.k ? "now " : "") + (p.notes[0].part === "verse" ? "verse" : "") + (parts ? " w" + parts[p.k] : "")} />)}
          </div>
          <canvas ref={board} className="board" />
          {!!ui.count && <strong className="count">{ui.count}</strong>}
          <p className="songline" style={{ "--n": widthOf(lineOf(pages[ui.k ?? 0])) }} aria-label={lineOf(pages[ui.k ?? 0])}>{lyric(song, pages[ui.k ?? 0].notes[0].i).map((q, i) => <span key={i} className={ui.pos >= q.t ? "sung" : ""}>{q.x}</span>)}</p>
          <p className="nextline" style={{ "--n": widthOf(lineOf(pages[(ui.k ?? 0) + 1] || pages[0])) }} aria-hidden="true">{pages[(ui.k ?? 0) + 1] ? lyric(song, pages[(ui.k ?? 0) + 1].notes[0].i).map((q) => q.x).join("") : "\u00a0"}</p>
        </div>
      )}
      <canvas ref={fxc} className="fx" aria-hidden="true" />
      {versus && <Versus hero={save.hero} name={you} foe={step.enemy} art={foe} />}
      {ui.fell && phase === "sing" && <Fell />}
      {cut?.hush && <div className="hushcut" role="status"><span>声が消える。</span><b>歌え。</b><img src={art("lolo")} alt="" /></div>}
      {phase === "ready" && !versus && (ears.ask ? <AskPhones ask={ears.ask} /> :
        <section className="slip split">
          <div className="hd"><small>{free ? free.foe.name + "との戦い" : step.enemy + "との戦い"}</small><h2 className={widthOf(song.title) > 10 ? "songname long" : "songname"} style={{ "--n": widthOf(song.title) }}>{named(song.title)}</h2></div>
          <Roll fit>
          {song.rpg ? <p className="words ruby">{song.show.slice(song.drop != null ? 4 : 0).map((l, i) => <span key={i}><Ruby t={l} /></span>)}</p>
            : <p className="words head">{song.lines.slice(0, 3).map((l, i) => <span key={i}>{l}</span>)}<small>{(song.credit || [song.artist]).map((c) => <span key={c}>{c}</span>)}<span>約{Math.round((song.end * 60) / song.bpm / 5) * 5}秒</span></small></p>}
          {free && <p className="weak">弱点　{free.foe.weak}</p>}
          {startHp < full && <p className="carry">前回与えたダメージは残っています（敵の残り {Math.round((startHp / full) * 100)}%）</p>}
          {short && <div className="levels span" role="group" aria-label="歌う長さ">
            {[[false, "サビだけ", short], [true, "1番だけ", base]].map(([w, t, s]) => <button key={t} aria-pressed={whole === w} onClick={() => { hush(); setWhole(w); setPitch(keyOf(s, save.voice)); }}>{t}<small>約{Math.round((s.end * 60) / s.bpm / 5) * 5}秒</small></button>)}
          </div>}
          {team && <DuoTip />}
          <div className="opts">
            <button onClick={listen}><Volume2 size={19} />{demo ? "お手本を止める" : song.rpg ? "お手本を聴く" : "歌い出しを聴く"}</button>
          </div>
          <Adjust line={"キー " + (key > 0 ? "+" + key : key)} phones={ears} note="歌っている間もお手本が流れます">
            <div className="keys" role="group" aria-label="キー">
              <button aria-label="キーを下げる" disabled={key <= -KEYS} onClick={() => tune(key - 1)}><Minus size={16} /></button>
              {save.voice && !pitch.auto ? <button className="fit" onClick={() => tune(null)}>キー {key > 0 ? "+" + key : key}<small>声に合わせる</small></button> : <span>キー {key > 0 ? "+" + key : key}{pitch.auto && <small>声に合わせた</small>}</span>}
              <button aria-label="キーを上げる" disabled={key >= KEYS} onClick={() => tune(key + 1)}><Plus size={16} /></button>
            </div>
          </Adjust>
          {step.boss && !team && window.MediaRecorder && <label className="keep"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>今の歌声をこの端末に残す<small><span className="also">あとの話で、昔の自分と一緒に歌えます。</span><span className="nb">外部には送信しません。</span><span className="nb">いつでも削除できます。</span></small></span></label>}
          </Roll>
          {error && <Oops text={error} onSkip={onSkip} />}
          <div className="acts">
            <button className="go" onClick={() => ears.before(sing)}><Mic size={20} />歌う</button>
            {onBack && <button className="quietbtn" onClick={onBack}>曲を選び直す</button>}
          </div>
        </section>
      )}
      {result?.won && <h2 className="victory">祓った！<Brush /></h2>}
      {result && (
        <section className="slip split result"><Result r={result} save={save}>
          <button className="go" onClick={() => { setResult(null); setUi({ hp: startHp, pos: 0 }); onEnd({ retry: true }); setPhase("ready"); }}><RotateCcw size={18} />もう一度歌う</button>
          {onBack && <button data-back="" onClick={onBack}>曲を選び直す</button>}
          <button onClick={() => onEnd({ dojo: true })}>道場で稽古</button>
          {free && <button onClick={onExit}>終わる</button>}
        </Result></section>
      )}
    </div>
  );
}


const layoutFor = (canvas, page) => pageLayout(page, canvas.clientWidth, canvas.clientHeight);
