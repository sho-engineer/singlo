// サビバトル: 1フレーズ歌うごとに、実測した正確さで攻撃が決まる
import React, { useEffect, useRef, useState } from "react";
import { X, Headphones, Volume2, Mic, Minus, Plus, Pause, AudioLines, Star, MicVocal, Compass, RotateCcw } from "lucide-react";
import { yin, hz } from "../sound";
import { pageBoard, pageLayout, rectsOf } from "../pitch";
import { pagesOf, phraseAccuracy, gradeOf, TechCounter } from "../phrase";
import { Fx, TECH_COLOR } from "../fx";
import { NAMES } from "../technique";
import { microphone } from "../Player";
import { SONGS, lyric } from "./songs";
import { songs } from "../music";
import { arrange } from "../sound";
import { boostOf } from "../engine/songbattle";
import { statsOf, levelOf, damageTaken, reward, nameOf } from "./hero";
import { measure, better } from "./voice";
import { keepTake } from "./takes";
import { band } from "./band";
import { strike, noteHit, COMBO, battleAdvice, SPECIAL } from "./core";
import { Scene } from "./scene";
import { Face, Brush, art } from "./ui";

const SKIN = { bar: "#b6a8ff", hit: "#85f7dc", missed: "#625f86", line: "#fff6e0" };
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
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

export function Battle({ step, save, onEnd, onExit }) {
  const free = step.free, song = free ? songs.find((s) => s.id === step.song) : SONGS[step.song], pages = pagesOf(song), lineOf = (p) => song.lines[p.notes[0].i],
    chorusAt = song.chorusAt ?? pages[free.plan.findIndex((p) => p.kind === "chorus")].a, st = statsOf(save.xp, save.equip), { level } = levelOf(save.xp),
    startHp = Math.min(step.hp, save.damage?.[step.id] ?? step.hp);
  const [phase, setPhase] = useState("ready"), // ready → sing → result
    [error, setError] = useState(""),
    [phones, setPhones] = useState(localStorage.rpgPhones === "1"),
    [key, setKey] = useState(+localStorage.rpgKey || 0),
    [demo, setDemo] = useState(false),
    [ui, setUi] = useState({ hp: startHp, pos: 0 }),
    [cut, setCut] = useState(null),
    [consent, setConsent] = useState(false),
    [result, setResult] = useState(null), [paused, setPaused] = useState(false);
  const stage = step.boss || (free && step.bg === "street") ? "shop" : "rain"; // 歌いはじめの舞台
  const board = useRef(), fxc = useRef(), scenec = useRef(), root = useRef(), live = useRef({});
  const quit = useRef(() => {});
  useEffect(() => () => { live.current.demo?.close(); quit.current(); }, []);

  // 歌う前の画面でも敵を動かす
  useEffect(() => {
    if (phase === "sing") return;
    let raf, last = 0;
    const scene = new Scene(scenec.current), quiet = still();
    const loop = (now) => {
      if (now - last > 33) { last = now; scene.draw(now, { hp: ui.hp / step.hp, boss: step.boss, dead: result?.won, still: quiet, hero: save.hero, stage: result?.won ? "dawn" : stage, joy: !!result?.won }); }
      if (!quiet || !result?.won || now < last + 1) raf = requestAnimationFrame(loop);
    };
    scene.gone = result?.won ? 1 : 0;
    if (result?.won) scene.play("joy");
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  async function listen() {
    if (live.current.demo) { live.current.demo.close(); live.current.demo = null; return setDemo(false); }
    const ctx = new AudioContext(), from = song.notes.find((n) => n.t >= chorusAt).t, sec = 60 / song.bpm;
    live.current.demo = ctx;
    await ctx.resume();
    setDemo(true);
    let end = 0;
    for (const n of song.notes.filter((n) => n.t >= from)) {
      const o = ctx.createOscillator(), g = ctx.createGain(), a = ctx.currentTime + 0.1 + (n.t - from) * sec, b = a + n.len * sec * 0.95;
      o.type = "triangle";
      o.frequency.value = hz(n.p + key);
      g.gain.setValueAtTime(0.0001, a);
      g.gain.linearRampToValueAtTime(0.3, a + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, b);
      o.connect(g).connect(ctx.destination);
      o.start(a);
      o.stop(b);
      end = b;
    }
    setTimeout(() => { if (live.current.demo === ctx) { ctx.close(); live.current.demo = null; setDemo(false); } }, (end - ctx.currentTime) * 1000 + 100);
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
    const quiet = still(), scene = new Scene(scenec.current), fx = new Fx(fxc.current),
      an = ctx.createAnalyser(), buf = new Float32Array(2048),
      eng = song.bars ? band(ctx, song, { key, back: phones ? 0.6 : 0.42, guide: phones ? 0.4 : 0 }) : arrange(ctx, song, 0, key, 1, phones ? 1.1 : 0.8, phones ? 0.4 : 0), bps = song.bpm / 60,
      hits = new Map(), counter = new TechCounter(), done = [], errors = [], timers = [], frames = [], events = [],
      hero = { level, rec: step.rec || 1, better: better(save.log, song.id, key, "quest"), equip: save.equip };
    an.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(an);
    let samples = [], techs = [], marks = [], next = 0, voiced = -999, hp = startHp, charge = 0, raf, over = false, lastMic = -1, lastDraw = 0, lastTech = 0, dropped = false, note = null, meter = 0,
      me = st.hp, mp = st.mp, combo = 0, best = 0, burst = null, crit = false, shield = false, nextNote = 0, down = false;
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
      if (c[1] && hp > 0) { hp = Math.max(0, hp - c[1]); scene.play("attack"); scene.hit(c[1] * 2); }
    }
    const cutin = (x, ms) => { setCut(x); timers.push(setTimeout(() => setCut((c) => (c === x ? null : c)), ms)); };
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
      const cast = mp >= 4 ? kinds : [], critical = crit && !verse, r = strike({ acc, grade, techs: cast, stars: save.stars, charge: verse ? 0 : charge, hero, boost: boostOf(plan) * (critical ? 1.25 : 1) * (down ? 0.6 : 1) });
      if (critical) crit = false;
      if (!verse && r.special) mp -= 4;
      if (acc >= 0.6) down = false; // 立ち直る
      // 敵の反撃: 外したフレーズだけ。のばした音の盾があれば半分
      let hurt = damageTaken(acc, plan?.attack ?? (step.foe || 14), st.def + st.spd / 2);
      if (hurt && hp - r.damage > 0) {
        if (shield) { hurt = Math.ceil(hurt / 2); shield = false; }
        timers.push(setTimeout(() => { if (over) return; me = Math.max(0, me - hurt); scene.play("hit"); if (!me) down = true; }, 700));
      }
      done.push({ text: lineOf(page), acc, grade, techs: kinds, damage: verse ? 0 : r.damage, verse });
      techs = [];
      if (!r.measured) { note = { id: page.k, text: "声が届かない", grade: "none" }; return; }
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
        scene.hit(r.damage);
        scene.play(r.special ? "magic" : "attack");
        impact(ctx, Math.min(1, r.damage / 150), eng.master);
        if (!quiet) { const p = scene.heart(fxc.current); fx.burst(p.x, p.y, "#ffb35c", 46, 230); }
        note = { id: page.k, text: r.special ? SPECIAL[r.special] : { rainbow: "響いた", yellow: "届いた", red: "かすめた", blue: "まだ遠い" }[grade], grade, power: r.damage, crit: critical };
      };
      if (r.special) cutin({ tech: r.special, color: TECH_COLOR[r.special] }, 850);
      if (quiet || !rects.length) return land();
      const to = scene.heart(fxc.current), from = scene.mic(fxc.current, save.hero);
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
      setResult({ won, heard, phrases: done, total: done.reduce((s, d) => s + d.damage, 0), left: hp, best, gain, after, from: level, up: after.level > level ? after.level : 0, acc: entry?.axes.acc, was: was?.axes.acc, wasBest: was?.best, advice: battleAdvice(done, errors) });
      setPhase("result");
      onEnd({ won, left: won ? step.hp : hp, stay: true, entry, gain });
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
      const hush = song.drop != null && pos >= song.drop && pos < chorusAt - 0.4;
      const page = pages.find((p) => heardAt < p.b) || pages.at(-1), geo = pageBoard(board.current, song, heardAt, hits, { marks, plain: quiet, skin: SKIN, tag: Math.max(0, Math.min(100, Math.round((heardAt / song.end) * 100))) + "%" });
      if (song.notes[0].x) words(board.current, geo, page, heardAt);
      const plan = free?.plan[page.k];
      while (nextNote < song.notes.length && heardAt > song.notes[nextNote].t + song.notes[nextNote].len + 0.08) noteEnd(song.notes[nextNote++]);
      if (plan?.hide) { const g = board.current.getContext("2d"), w = board.current.clientWidth, h = board.current.clientHeight; g.clearRect(0, 0, w, h); g.fillStyle = "#d6d9ea"; g.textAlign = "center"; g.font = '400 24px "Dela Gothic One", sans-serif'; g.fillText("さっきと同じ形を、耳で", w / 2, h / 2); }
      while (next < pages.length && heardAt > pages[next].b + 0.12) phraseEnd(pages[next], shift(layoutFor(board.current, pages[next]))), next++;
      scene.draw(now, { hp: hp / step.hp, boss: step.boss, dead: hp <= 0, calm: hush, still: quiet, rain: !(step.boss && pos >= chorusAt), hero: save.hero, down, voice: now - voiced < 160 ? 0.35 + meter * 5 : 0, stage: step.boss && pos >= chorusAt - 0.4 ? "dawn" : stage });
      fx.frame(now);
      setUi({ pos, hp, charge, note, meter, hush, me, mp, shield, down, burst: burst && now - burst.at < 1100 ? burst : null, chorus: pos >= chorusAt - 0.4, count: pos < 4 ? 4 - Math.floor(pos) : 0, k: page.k });
      if (pos >= song.end + 0.5) finish();
    }
    raf = requestAnimationFrame(frame);
  }

  const n = ui.note, you = nameOf(save), again = () => { quit.current(); setPaused(false); setUi({ hp: startHp, pos: 0 }); setPhase("ready"); };
  return (
    <div className={"rpg battle in-" + phase + (ui.hush ? " hush" : "") + (result?.won ? " won" : "")} ref={root}>
      <div className="enemy">
        <canvas ref={scenec} aria-hidden="true" />
        {!result?.won && <div className="foe">
          <b><AudioLines aria-hidden="true" />{step.enemy}</b>
          <small>{step.from}</small>
          <div className="hp" role="meter" aria-label="敵の残り" aria-valuemin="0" aria-valuemax={step.hp} aria-valuenow={ui.hp}>
            <i style={{ width: (ui.hp / step.hp) * 100 + "%" }} />
          </div>
        </div>}
        <div className={"vital" + (ui.down ? " down" : "")}>
          <Face hero={save.hero} /><b>{you}<small>Lv.{level}</small></b>
          <span><small>HP<em>{ui.me ?? st.hp}/{st.hp}</em></small><i role="meter" aria-label="自分のHP" aria-valuemin="0" aria-valuemax={st.hp} aria-valuenow={ui.me ?? st.hp}><u style={{ width: ((ui.me ?? st.hp) / st.hp) * 100 + "%" }} /></i></span>
          <span className="mp"><small>MP<em>{ui.mp ?? st.mp}/{st.mp}</em></small><i role="meter" aria-label="自分のMP" aria-valuemin="0" aria-valuemax={st.mp} aria-valuenow={ui.mp ?? st.mp}><u style={{ width: ((ui.mp ?? st.mp) / st.mp) * 100 + "%" }} /></i></span>
        </div>
        {phase === "sing" && ui.burst && <p key={ui.burst.n} className="chain"><b>{ui.burst.n}</b>{ui.burst.text}</p>}
        {phase === "sing" && n && (
          <p key={n.id + n.text} className={"strike " + n.grade} role="status">
            {n.crit ? "クリティカル" : n.text}
            {n.power != null && <b>{n.power}</b>}
          </p>
        )}
      </div>
      <button className="close" aria-label="戦いをやめる" onClick={() => { quit.current(); onExit(); }}>
        <X />
      </button>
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
        <section className="slip">
          <small>{free ? "フリークエスト ・ 1曲" : step.boss ? "ボス戦 ・ 1曲まるごと" : "サビバトル ・ 約" + Math.round((song.end * 60) / song.bpm) + "秒"}</small>
          <h2>{song.title}</h2>
          <p className="words">{song.lines.slice(step.boss ? 4 : 0).map((l, i) => <span key={i}>{l}</span>)}</p>
          {free && <p className="weak">弱点　{free.foe.weak}</p>}
          {startHp < step.hp && <p className="carry">前に与えたダメージは残っています（残り {startHp}）</p>}
          <div className="opts">
            <button onClick={listen}><Volume2 size={19} />{demo ? "お手本を止める" : "お手本を聴く"}</button>
            <div className="keys" role="group" aria-label="キー">
              <button aria-label="キーを下げる" onClick={() => { const k = Math.max(-6, key - 1); setKey(k); localStorage.rpgKey = k; }}><Minus size={16} /></button>
              <span>キー {key > 0 ? "+" + key : key}</span>
              <button aria-label="キーを上げる" onClick={() => { const k = Math.min(6, key + 1); setKey(k); localStorage.rpgKey = k; }}><Plus size={16} /></button>
            </div>
            <label><input type="checkbox" checked={phones} onChange={(e) => { setPhones(e.target.checked); localStorage.rpgPhones = e.target.checked ? "1" : "0"; }} /><Headphones size={18} />イヤホンあり（歌の途中もお手本が鳴ります）</label>
          </div>
          {step.boss && window.MediaRecorder && <label className="keep"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} /><span>今の歌声を、この端末に残す<small>あとの話で、昔の自分と一緒に歌えます。どこにも送りません。記憶の図書館でいつでも消せます。</small></span></label>}
          {error && <p className="error" role="alert">{error}</p>}
          <button className="go" onClick={sing}><Mic size={20} />{free ? "歌う" : "サビを歌う"}</button>
          {!free && <button className="quietbtn" onClick={() => onEnd({ skipped: true })}>声を出さずに、物語だけ進める</button>}
        </section>
      )}
      {result?.won && <h2 className="victory">{free ? "祓った！" : "サビを取り戻した！"}<Brush /></h2>}
      {result && (
        <section className="slip result">
          {!result.won && <h2>{result.heard ? "あと少し" : "声を測れませんでした"}</h2>}
          {result.heard && (
            <>
              <div className="grew">
                <b>{you}<small>Lv.{result.from}{!!result.up && <> → <strong>Lv.{result.up}</strong></>}</small></b>
                <i role="meter" aria-label="経験値" aria-valuemin="0" aria-valuemax={result.after.next ?? 1} aria-valuenow={result.after.next ? result.after.into : 1}><u style={{ width: (result.after.next ? result.after.into / result.after.next : 1) * 100 + "%" }} /></i>
                <span>EXP +{result.gain.xp}</span>
              </div>
              <h3 className="orna"><MicVocal size={20} aria-hidden="true" />歌の成長</h3>
              <dl className="metrics">
                {result.acc != null && <div><dt><AudioLines aria-hidden="true" />音程</dt><dd>{result.was != null && <>{Math.round(result.was * 100)}%<i>→</i></>}<em>{Math.round(result.acc * 100)}%</em></dd></div>}
                <div><dt><Star aria-hidden="true" />最大コンボ</dt><dd>{result.wasBest != null && <>{result.wasBest}<i>→</i></>}<em>{result.best}</em></dd></div>
              </dl>
            </>
          )}
          <details className="more" open={!result.won}>
          <summary>くわしく</summary>
          {result.heard && <p className="total"><b>{result.total}</b>ダメージ{!result.won && <span>残り {result.left}</span>}{!!result.gain.coin && <span>夜光貨 +{result.gain.coin}</span>}</p>}
          <p className="advice">{result.advice}</p>
          <ul>
            {result.phrases.map((p, i) => (
              <li key={i} className={p.grade || "none"}>
                <span>{p.text}</span>
                <small>{p.techs.map((t) => NAMES[t]).join("・")}</small>
                <b>{p.acc == null ? "測定不能" : Math.round(p.acc * 100) + "%"}</b>
              </li>
            ))}
          </ul>
          </details>
          <div className="acts">
            {result.won ? <button className="go" onClick={() => onEnd({ won: true })}><Compass size={24} />冒険を続ける</button> : <button className="go" onClick={() => { setResult(null); onEnd({ retry: true }); setPhase("ready"); }}>もう一度歌う</button>}
            {result.won ? <button className="quietbtn" onClick={() => { setResult(null); setUi({ hp: step.hp, pos: 0 }); setPhase("ready"); }}><RotateCcw size={17} />もう一度歌う</button> : <button onClick={() => onEnd({ dojo: true })}>道場で稽古する</button>}
          </div>
        </section>
      )}
    </div>
  );
}

// 歌詞の幅（全角の文字数）。長い行は、1行に収まる大きさにする
const widthOf = (t) => [...t].reduce((n, c) => n + (c < "\u0100" ? 0.62 : 1.05), 0);
const layoutFor = (canvas, page) => pageLayout(page, canvas.clientWidth, canvas.clientHeight);
