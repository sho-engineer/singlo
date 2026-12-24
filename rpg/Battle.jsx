// サビバトル: 1フレーズ歌うごとに、実測した正確さで攻撃が決まる
import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, Headphones, Volume2, Mic, Minus, Plus, Pause, AudioLines, RotateCcw } from "lucide-react";
import { yin } from "../sound";
import { pageBoard, pageLayout, rectsOf } from "../pitch";
import { pagesOf, phraseAccuracy, gradeOf, TechCounter } from "../phrase";
import { Fx, TECH_COLOR } from "../fx";
import { NAMES } from "../technique";
import { microphone } from "../Player";
import { SONGS, lyric } from "./songs";
import { classicBy } from "./songbook";
import { arrange } from "../sound";
import { boostOf } from "../engine/songbattle";
import { statsOf, levelOf, damageTaken, reward, nameOf } from "./hero";
import { measure, better } from "./voice";
import { keepTake } from "./takes";
import { band } from "./band";
import { strike, noteHit, COMBO, battleAdvice, SPECIAL } from "./core";
import { hushPages, barHp, KEEP_ROW } from "./duel";
import { feelOf, WILD } from "./hue";
import { Hue, Truth, reach } from "./Hue";
import { sing as lolo } from "./lolo";
import { Scene, lit, clear as dry } from "./scene";
import { moodOf } from "./mood";
import { still, foeLook } from "./Stage";
import { Result } from "./Finale";
import { Face, Brush, Roll, Ruby, art, named, widthOf } from "./ui";

const SKIN = { bar: "#b6a8ff", hit: "#85f7dc", missed: "#625f86", line: "#fff6e0" };
const RANK = { easy: 1, normal: 2, hard: 3 };
// 当たった音（短い合成音）
function impact(ctx, power, out) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.frequency.setValueAtTime(190, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
  g.gain.setValueAtTime(0.25 + power * 0.25, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + 0.36);
}
function words(canvas, geo, page, pos) {
  if (!geo) return;
  const g = canvas.getContext("2d"), px = Math.max(12, Math.min(17, geo.w * 0.03));
  g.font = `800 ${px}px "Noto Sans JP Variable", sans-serif`;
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
export function Battle({ step, save, track, onEnd, onExit, onBack, onWon }) {
  const [whole, setWhole] = useState(true), free = step.free, base = track || (free ? classicBy(step.song) : SONGS[step.song]), short = step.boss && base.sabi && SONGS[base.sabi], // short = 話のさいごの戦いで、サビだけを選んだときの版
    song = short && !whole ? short : base, pages = pagesOf(song), lineOf = (p) => song.lines[p.notes[0].i],
    first = song.notes[0].t, tick = song.meter === 6 ? 3 : 1, // 歌い出しの拍と、数える間隔
    chorusAt = song.chorusAt ?? (free ? pages[free.plan.findIndex((p) => p.kind === "chorus")].a : pages[0].a), st = statsOf(save.xp, save.equip), { level } = levelOf(save.xp),
    full = free ? step.hp : barHp(step.hp, pages.filter((p) => p.notes[0].part !== "verse").length), startHp = free ? full : Math.max(1, Math.round(full * (save.damage?.[step.id] ?? 1))),
    quiets = hushPages(pages, step.rank || RANK[free?.difficulty] || 1), foe = step.foeArt || foeLook(free?.foe.id, save), mind = free ? { feel: WILD[free.foe.id] } : step;
  const [phase, setPhase] = useState("ready"), // ready → sing → result
    [error, setError] = useState(""),
    [phones, setPhones] = useState(localStorage.rpgPhones === "1"),
    [key, setKey] = useState(+localStorage.rpgKey || 0),
    [demo, setDemo] = useState(false),
    [ui, setUi] = useState({ hp: startHp, pos: 0 }),
    [cut, setCut] = useState(null),
    [consent, setConsent] = useState(false),
    [result, setResult] = useState(null), [paused, setPaused] = useState(false);
  const mood = useMemo(() => moodOf(song), [song.id, song.hue]), stage = step.stage || (step.boss || (free && step.bg === "street") ? "shop" : "rain"); // 歌いはじめの舞台
  const board = useRef(), fxc = useRef(), scenec = useRef(), root = useRef(), live = useRef({});
  const quit = useRef(() => {});
  useEffect(() => () => { live.current.demo?.close(); quit.current(); }, []);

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

  async function listen() {
    if (live.current.demo) { live.current.demo.close(); live.current.demo = null; return setDemo(false); }
    const ctx = new AudioContext(), sec = 60 / song.bpm, known = !song.rpg, from = known ? first : song.notes.find((n) => n.t >= chorusAt).t; // みんなの歌は歌い出し、この作品の歌はサビ
    live.current.demo = ctx;
    await ctx.resume();
    setDemo(true);
    const list = song.notes.filter((n) => n.t >= from && (!known || n.t < from + 15 / sec)).map((n) => ({ ...n, t: n.t - from }));
    lolo(ctx, ctx.destination, list, { at: ctx.currentTime + 0.12, sec, key, gain: 0.5 });
    setTimeout(() => { if (live.current.demo === ctx) { ctx.close(); live.current.demo = null; setDemo(false); } }, (list.at(-1).t + list.at(-1).len) * sec * 1000 + 400);
  }

  async function sing() {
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
    } catch {
      ctx?.close();
      live.current.busy = false;
      return setError("マイクを使えません。ブラウザのマイク許可を確認してください。");
    }
    setError("");
    setPhase("sing");
    setTimeout(() => run(ctx, stream), 30);
  }

  function run(ctx, stream) {
    let rec, chunks = [];
    if (consent && window.MediaRecorder) try { rec = new MediaRecorder(stream); rec.ondataavailable = (e) => e.data.size && chunks.push(e.data); rec.start(); } catch { rec = null; }
    const quiet = still(), scene = new Scene(scenec.current, ["sing_" + save.hero.slice(-1), foe]), fx = new Fx(fxc.current), boom = ctx.createGain(),
      an = ctx.createAnalyser(), buf = new Float32Array(2048),
      eng = song.bars ? band(ctx, song, { key, back: phones ? 0.6 : 0.42, guide: phones ? 0.4 : 0 }) : arrange(ctx, song, 0, key, 1, phones ? 1.1 : 0.8, phones ? 0.4 : 0), bps = song.bpm / 60,
      hits = new Map(), counter = new TechCounter(), done = [], errors = [], timers = [], frames = [], events = [],
      hero = { level, rec: step.rec || 1, better: better(save.log, song.id, key, "quest"), equip: save.equip };
    an.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(an);
    boom.gain.value = 0.5;
    boom.connect(ctx.destination);
    // 伴奏が消えるフレーズ。バーは残し、音だけを消す
    const sound = [eng.master, eng.mel].map((g) => [g.gain, g.gain.value]), hear = (on) => sound.forEach(([g, v]) => g.setTargetAtTime(on ? v : 0, ctx.currentTime, 0.03));
    let eaten = null, kept = 0;
    let samples = [], techs = [], marks = [], next = 0, voiced = -999, hp = startHp, charge = 0, raf, over = false, lastMic = -1, lastDraw = 0, lastTech = 0, dropped = false, note = null, meter = 0,
      me = st.hp, mp = st.mp, combo = 0, best = 0, burst = null, crit = false, shield = false, nextNote = 0, down = false, loose = 0, heart = feelOf(mind, startHp / full), truth = null, seenAt = 0, cutEnd = 0;
    // 見せかけの気持ちがはがれて、本音が見える
    const look = () => { const now = feelOf(mind, hp / full); if (now.hue === heart.hue) return; heart = now; if (now.say) { truth = now; seenAt = 0; } }, telling = () => truth && (!seenAt || performance.now() - seenAt < 3000);
    // 音符が1つ終わるごとに、続けて合っているかを数える。効果も表示も節目だけ
    function noteEnd(n) {
      const ok = noteHit(hits.get(n));
      combo = ok ? combo + 1 : 0;
      best = Math.max(best, combo);
      if (ok && n.len >= 2 && !shield) { shield = true; scene.play("guard"); }
      const c = COMBO[combo];
      if (!ok || !c) return;
      burst = { n: combo, text: c[0], at: performance.now() };
      if (combo === 10) crit = true;
      if (combo === 20) mp = Math.min(st.mp, mp + 8);
      if (c[1] && hp > 0) { hp = Math.max(0, hp - c[1]); scene.play("attack"); scene.hit(c[1] * 2); look(); }
    }
    const cutin = (x, ms) => { cutEnd = performance.now() + ms; setCut(x); timers.push(setTimeout(() => setCut((c) => (c === x ? null : c)), ms)); };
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
    let held = false;
    const hide = () => (document.hidden || held ? ctx.suspend() : ctx.resume()); // 画面を離れたら止め、戻ったら続ける
    document.addEventListener("visibilitychange", hide);
    quit.current = close;
    live.current.hold = (on) => { held = on; hide(); setPaused(on); };
    function phraseEnd(page, geo) {
      const acc = phraseAccuracy(page.notes, hits), grade = gradeOf(acc), kinds = [...new Set(techs)], plan = free?.plan[page.k], verse = page.notes[0].part === "verse";
      const gone = quiets.includes(page.k), keep = gone ? (acc >= 0.5 ? "keep" : acc >= 0.2 ? "cut" : "gone") : null; // 伴奏のないあいだも、歌えていたか
      if (keep === "keep") kept++;
      const cast = mp >= 4 ? kinds : [], critical = crit && !verse, tie = reach(song.hue, heart.hue), r = strike({ acc, grade, techs: cast, stars: save.stars, charge: verse ? 0 : charge, hero, boost: boostOf(plan) * (critical ? 1.25 : 1) * (keep === "keep" ? 1.35 : 1) * (down ? 0.6 : 1) * tie.power });
      if (critical) crit = false;
      if (!verse && r.special) mp -= 4;
      if (acc >= 0.6) down = false; // 立ち直る
      // 敵の反撃: 外したフレーズだけ。のばした音の盾があれば半分
      let hurt = damageTaken(acc, (plan?.attack ?? (step.foe || 14)) * (keep === "gone" ? 1.3 : 1), st.def + st.spd / 2);
      if (hurt && hp - r.damage > 0) {
        if (shield) { hurt = Math.ceil(hurt / 2); shield = false; }
        timers.push(setTimeout(() => { if (over) return; me = Math.max(0, me - hurt); scene.play("hit"); if (!me) down = true; }, 700));
      }
      done.push({ text: lineOf(page), acc, grade, techs: kinds, damage: verse ? 0 : r.damage, verse });
      techs = [];
      if (!r.measured) { note = { id: page.k, text: gone ? KEEP_ROW.gone : "声が届かない", grade: "none" }; return; }
      const rects = geo ? rectsOf(geo, page.notes) : [];
      if (!quiet) rects.forEach((q) => fx.burst(q.x + q.w / 2, q.y, "#85f7dc", 5, 70));
      if (verse) {
        charge = Math.min(1, charge + acc / 4 + kinds.length * 0.04);
        note = { id: page.k, text: "声がたまる", grade, power: Math.round(charge * 100) + "%" };
        return;
      }
      const land = () => {
        if (over) return;
        hp = Math.max(0, hp - r.damage);
        look();
        scene.hit(r.damage);
        scene.play(r.special ? "magic" : "attack");
        impact(ctx, Math.min(1, r.damage / 150), boom);
        if (!quiet) { const p = scene.heart(fxc.current); fx.burst(p.x, p.y, "#ffb35c", 46, 230); }
        note = { id: page.k, text: keep ? KEEP_ROW[keep] : r.special ? SPECIAL[r.special] : tie.power > 1 && acc >= 0.5 ? "よく届いた" : { rainbow: "響いた", yellow: "届いた", red: "かすめた", blue: "まだ遠い" }[grade], grade: keep === "keep" ? "rainbow" : grade, power: r.damage, crit: critical && !keep, big: keep === "keep" };
      };
      if (r.special && !telling()) cutin({ tech: r.special, color: TECH_COLOR[r.special] }, 850);
      if (quiet || !rects.length) return land();
      const to = scene.heart(fxc.current), from = scene.mic(fxc.current);
      fx.trail(from, to, "#85f7dc", { dur: 0.42, bend: -14, width: 5, done: land });
    }
    function finish() {
      close();
      const heard = done.some((d) => d.acc != null), won = hp <= 0, entry = heard ? measure(song, frames, events, { key, mode: "quest" }) : null, // 最大コンボも一緒に残す
        gain = reward({ base: step.xp || free?.base || 30, won, phrases: done, first: !save.won?.[step.id] }), after = levelOf(save.xp + gain.xp),
        was = save.log.findLast((r) => r.sid === song.id && r.key === key && r.mode === "quest");
      if (entry) entry.best = best;
      if (rec) rec.addEventListener("stop", () => { if (heard && chunks.length) keepTake(song.id, key, new Blob(chunks, { type: rec.mimeType }), entry); }, { once: true });
      setCut(null);
      setUi((u) => ({ ...u, hp }));
      const count = save.log.filter((r) => r.sid === song.id).length + 1, out = { kind: "bar", title: song.title, by: song.rpg ? null : song.artist, free: !!free, won, heard, phrases: done, left: hp, full, best, gain, after, from: level, acc: entry?.axes.acc, was: was?.axes.acc, wasBest: was?.best, advice: battleAdvice(done, errors), kept: [kept, quiets.length], first: count === 1, count, hue: song.hue };
      onEnd({ won, left: won ? 1 : hp / full, stay: true, entry, gain, last: heard ? { title: song.title, kind: song.rpg ? "learned" : "bar" } : null, kept });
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
    function frame(now) {
      if (over) return;
      raf = requestAnimationFrame(frame);
      if (held) return;
      const pos = eng.beat(), delay = (ctx.outputLatency || ctx.baseLatency || 0) + 0.03, heardAt = pos - delay * bps; // 出力の遅れと、解析の窓の半分
      if (now - lastMic > 40) {
        lastMic = now;
        an.getFloatTimeDomainData(buf);
        const { pitch, rms } = yin(buf, ctx.sampleRate), n = song.notes.find((x) => heardAt >= x.t && heardAt < x.t + x.len);
        meter = rms || 0;
        if (Number.isFinite(pitch) && meter > 0.008) voiced = now;
        if (n) {
          let e = (pitch - n.p - key) * 100, oct = 0;
          if (Math.abs(e) > 650) { oct = Math.round(e / 1200); e -= 1200 * oct; }
          const ok = Number.isFinite(e);
          frames.push({ t: heardAt, n, e: ok ? e : NaN, rms: rms || 0, oct });
          samples.push({ t: heardAt / bps, p: ok ? e / 100 : NaN, q: n.p /* 目標からのずれで渡す: メロディの動きを技と数えないため */ });
          if (ok) {
            if (heardAt - n.t > 0.15) errors.push(e);
            if (!hits.has(n)) hits.set(n, []);
            hits.get(n).push({ t: heardAt, error: e, hit: Math.abs(e) <= 60, duration: bps * 0.075 });
          }
        } else if (samples.length && Number.isFinite(samples.at(-1).p)) samples.push({ t: heardAt / bps, p: NaN });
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
      if ((mute?.k ?? null) !== eaten) { eaten = mute?.k ?? null; hear(!mute); }
      const hush = song.drop != null && pos >= song.drop && pos < chorusAt - 0.4;
      if (hp <= 0 && !loose) loose = now;
      const page = pages.find((p) => heardAt < p.b) || pages.at(-1), geo = pageBoard(board.current, song, heardAt, hits, { marks, plain: quiet, skin: SKIN, tag: Math.max(0, Math.min(100, Math.round((heardAt / song.end) * 100))) + "%" });
      if (song.notes[0].x) words(board.current, geo, page, heardAt);
      const plan = free?.plan[page.k];
      while (nextNote < song.notes.length && heardAt > song.notes[nextNote].t + song.notes[nextNote].len + 0.08) noteEnd(song.notes[nextNote++]);
      if (plan?.hide) { const g = board.current.getContext("2d"), w = board.current.clientWidth, h = board.current.clientHeight; g.clearRect(0, 0, w, h); g.fillStyle = "#d6d9ea"; g.textAlign = "center"; g.font = '400 24px "Dela Gothic One", sans-serif'; g.fillText("さっきと同じ形を、耳で", w / 2, h / 2); }
      while (next < pages.length && heardAt > pages[next].b + 0.12) phraseEnd(pages[next], shift(layoutFor(board.current, pages[next]))), next++;
      const chorus = pos >= chorusAt - 0.4, fine = chorus && mood !== "shower";
      if (truth && !seenAt && !mute && !soon && !hush && now > cutEnd) { seenAt = now; scene.play("guard"); }
      scene.draw(now, { hp: hp / full, boss: step.boss, foe, dead: free ? hp <= 0 : false, calm: hush, still: quiet, rain: !fine, hero: save.hero, down, voice: now - voiced < 160 ? 0.35 + meter * 5 : 0, stage: step.boss && chorus ? lit(stage) : fine ? dry(stage) : stage, eat: mute ? 1 : soon ? 0.4 : 0, chorus: chorus ? 1 : 0, pale: chorus ? 0 : 1, mood });
      fx.frame(now);
      setUi({ pos, hp, charge, note, meter, hush, me, mp, shield, down, burst: burst && now - burst.at < 1100 ? burst : null, chorus, soon, loose: loose && now - loose < 3200 && pos < pages.at(-1).a, mute: mute ? (mute.b - pos) / (mute.b - mute.a) : null, telop: pos < first + 3 || (song.drop != null && chorus && pos < chorusAt + 7), count: first - pos > 0 && first - pos <= 4 * tick ? Math.ceil((first - pos) / tick) : 0, k: page.k, heart, truth: truth && seenAt && now - seenAt < 2800 ? truth : null });
      if (pos >= song.end + 0.5) finish();
    }
    raf = requestAnimationFrame(frame);
  }

  const n = ui.note, you = nameOf(save), again = () => { quit.current(); setPaused(false); setUi({ hp: startHp, pos: 0 }); setPhase("ready"); };
  return (
    <div className={"rpg battle in-" + phase + (ui.hush || ui.mute != null ? " hush" : "") + (result?.won ? " won" : "")} ref={root}>
      <div className="enemy">
        <canvas ref={scenec} aria-hidden="true" />
        {!result?.won && <div className="foe">
          <b><AudioLines aria-hidden="true" />{step.enemy}<Hue k={(ui.heart || feelOf(mind, startHp / full)).hue} foe /></b>
          <small>{step.from}</small>
          <div className="hp" role="meter" aria-label="敵の残り" aria-valuemin="0" aria-valuemax={full} aria-valuenow={ui.hp}>
            <i style={{ width: (ui.hp / full) * 100 + "%" }} />
          </div>
        </div>}
        <div className={"vital" + (ui.down ? " down" : "")}>
          <Face hero={save.hero} /><b>{you}<small>Lv.{level}</small></b>
          <span><small>HP<em>{ui.me ?? st.hp}/{st.hp}</em></small><i role="meter" aria-label="自分のHP" aria-valuemin="0" aria-valuemax={st.hp} aria-valuenow={ui.me ?? st.hp}><u style={{ width: ((ui.me ?? st.hp) / st.hp) * 100 + "%" }} /></i></span>
          <span className="mp"><small>MP<em>{ui.mp ?? st.mp}/{st.mp}</em></small><i role="meter" aria-label="自分のMP" aria-valuemin="0" aria-valuemax={st.mp} aria-valuenow={ui.mp ?? st.mp}><u style={{ width: ((ui.mp ?? st.mp) / st.mp) * 100 + "%" }} /></i></span>
        </div>
        {phase === "sing" && ui.truth && !ui.soon && ui.mute == null && <Truth feel={ui.truth} />}
        {phase === "sing" && ui.loose && !ui.truth && !ui.soon && ui.mute == null && <div className="keepon loose" role="status"><b>ほどけはじめた</b><small>さいごまで、歌いきれ</small></div>}
        {phase === "sing" && (ui.soon || ui.mute != null) && <div className="keepon" role="status"><b>{ui.mute == null ? "伴奏が、消える" : "歌いつづけて"}</b>{ui.mute != null && <i><u style={{ width: ui.mute * 100 + "%" }} /></i>}</div>}
        {phase === "sing" && ui.telop && !ui.truth && !ui.soon && ui.mute == null && <p className="telop" key={String(ui.chorus)}><b>{song.title}</b>{song.credit?.map((c) => <small key={c}>{c}</small>)}<small>うた　{you}</small><small><Hue k={song.hue} />{reach(song.hue, (ui.heart || {}).hue).word}</small></p>}
        {phase === "sing" && ui.burst && <p key={ui.burst.n} className="chain"><b>{ui.burst.n}</b>{ui.burst.text}</p>}
        {phase === "sing" && n && (
          <p key={n.id + n.text} className={"strike " + n.grade + (n.big ? " big" : "")} role="status">
            {n.crit ? "クリティカル" : n.text}
            {n.power != null && <b>{n.power}</b>}
          </p>
        )}
      </div>
      {!result && <button className="close" aria-label="戦いをやめる" onClick={() => { quit.current(); onExit(); }}><X /></button>}
      {phase === "sing" && !paused && <button className="close pause" aria-label="一時停止" onClick={() => live.current.hold(true)}><Pause /></button>}
      {paused && <div className="veil"><section className="slip rest" role="dialog" aria-label="ひと休み">
        <h2>ひと休み</h2>
        <button className="go" autoFocus onClick={() => live.current.hold(false)}>つづける</button>
        <button onClick={again}>はじめからやり直す</button>
      </section></div>}
      {phase === "sing" && (
        <div className="singing">
          <div className="phrases" aria-hidden="true">
            {pages.map((p) => <i key={p.k} className={(p.k < ui.k ? "past " : p.k === ui.k ? "now " : "") + (p.notes[0].part === "verse" ? "verse" : "")} />)}
          </div>
          <canvas ref={board} className="board" />
          {!!ui.count && <strong className="count">{ui.count}</strong>}
          <p className="songline" style={{ "--n": widthOf(lineOf(pages[ui.k ?? 0])) }} aria-label={lineOf(pages[ui.k ?? 0])}>{lyric(song, pages[ui.k ?? 0].notes[0].i).map((q, i) => <span key={i} className={ui.pos >= q.t ? "sung" : ""}>{q.x}</span>)}</p>
          <p className="nextline" style={{ "--n": widthOf(lineOf(pages[(ui.k ?? 0) + 1] || pages[0])) }} aria-hidden="true">{pages[(ui.k ?? 0) + 1] ? lyric(song, pages[(ui.k ?? 0) + 1].notes[0].i).map((q) => q.x).join("") : "\u00a0"}</p>
        </div>
      )}
      <canvas ref={fxc} className="fx" aria-hidden="true" />
      {cut && (cut.hush ? (
        <div className="hushcut" role="status"><span>声が、消える。</span><b>歌え。</b><img src={art("lolo")} alt="" /></div>
      ) : (
        <div className="cutin" style={{ "--c": cut.color }} role="status"><img src={art(save.hero)} alt="" className={save.hero} /><div><small>{NAMES[cut.tech]}</small><b>{SPECIAL[cut.tech]}</b></div></div>
      ))}
      {phase === "ready" && (
        <section className="slip split">
          <div className="hd"><small>{free ? free.foe.name + "との戦い" : step.enemy + "との戦い"}</small><h2 className="songname" style={{ "--n": widthOf(song.title) }}>{named(song.title)}</h2></div>
          <Roll>
          {song.rpg ? <p className="words ruby">{song.show.slice(song.drop != null ? 4 : 0).map((l, i) => <span key={i}><Ruby t={l} /></span>)}</p>
            : <p className="words head">{song.lines.slice(0, 3).map((l, i) => <span key={i}>{l}</span>)}<small>{(song.credit || [song.artist]).map((c) => <span key={c}>{c}</span>)}<span>約{Math.round((song.end * 60) / song.bpm / 5) * 5}秒</span></small></p>}
          {free && <p className="weak">弱点　{free.foe.weak}</p>}
          {startHp < full && <p className="carry">前に歌った分は残っています（敵の残り {Math.round((startHp / full) * 100)}%）</p>}
          {short && <div className="levels span" role="group" aria-label="歌う長さ">
            {[[false, "サビだけ", short], [true, "1番まるごと", base]].map(([w, t, s]) => <button key={t} aria-pressed={whole === w} onClick={() => { live.current.demo?.close(); live.current.demo = null; setDemo(false); setWhole(w); }}>{t}<small>約{Math.round((s.end * 60) / s.bpm / 5) * 5}秒</small></button>)}
          </div>}
          <div className="opts">
            <button onClick={listen}><Volume2 size={19} />{demo ? "お手本を止める" : song.rpg ? "お手本を聴く" : "歌い出しを聴く"}</button>
            <div className="keys" role="group" aria-label="キー">
              <button aria-label="キーを下げる" onClick={() => { const k = Math.max(-6, key - 1); setKey(k); localStorage.rpgKey = k; }}><Minus size={16} /></button>
              <span>キー {key > 0 ? "+" + key : key}</span>
              <button aria-label="キーを上げる" onClick={() => { const k = Math.min(6, key + 1); setKey(k); localStorage.rpgKey = k; }}><Plus size={16} /></button>
            </div>
            <label><input type="checkbox" checked={phones} onChange={(e) => { setPhones(e.target.checked); localStorage.rpgPhones = e.target.checked ? "1" : "0"; }} /><Headphones size={18} /><span>イヤホンあり<small>歌の途中も、お手本が鳴る</small></span></label>
          </div>
          {step.boss && window.MediaRecorder && <label className="keep"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>今の歌声を、この端末に残す<small>あとの話で、昔の自分と一緒に歌えます。どこにも送りません。記憶の図書館でいつでも消せます。</small></span></label>}
          </Roll>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="acts">
            <button className="go" onClick={sing}><Mic size={20} />歌う</button>
            {onBack && <button className="quietbtn" onClick={onBack}>曲をえらび直す</button>}
          </div>
        </section>
      )}
      {result?.won && <h2 className="victory">祓った！<Brush /></h2>}
      {result && (
        <section className="slip split result"><Result r={result} save={save}>
          <button className="go" onClick={() => { setResult(null); setUi({ hp: startHp, pos: 0 }); onEnd({ retry: true }); setPhase("ready"); }}><RotateCcw size={18} />もう一度歌う</button>
          {onBack && <button onClick={onBack}>曲をえらび直す</button>}
          <button onClick={() => onEnd({ dojo: true })}>道場で稽古する</button>
          {free && <button onClick={onExit}>おわる</button>}
        </Result></section>
      )}
    </div>
  );
}


const layoutFor = (canvas, page) => pageLayout(page, canvas.clientWidth, canvas.clientHeight);
