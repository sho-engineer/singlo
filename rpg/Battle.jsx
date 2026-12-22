// サビバトル: 1フレーズ歌うごとに、実測した正確さで攻撃が決まる
import React, { useEffect, useRef, useState } from "react";
import { X, Headphones, Volume2, Mic, Minus, Plus } from "lucide-react";
import { yin, hz } from "../sound";
import { pageBoard, pageLayout, rectsOf } from "../pitch";
import { pagesOf, phraseAccuracy, gradeOf, TechCounter } from "../phrase";
import { Fx, TECH_COLOR, GRADE_COLOR } from "../fx";
import { NAMES } from "../technique";
import { microphone } from "../Player";
import { SONGS } from "./songs";
import { band } from "./band";
import { strike, battleAdvice, SPECIAL } from "./core";
import { Scene } from "./scene";
import { Backdrop, art } from "./ui";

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
  const g = canvas.getContext("2d"), px = Math.max(14, Math.min(24, geo.w * 0.036));
  g.font = `800 ${px}px "Noto Sans JP Variable", sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "top";
  g.lineJoin = "round";
  for (const n of page.notes) {
    const x = (geo.x(n.t) + geo.x(n.t + n.len)) / 2, y = Math.min(canvas.clientHeight - px - 2, geo.y(n.p) + geo.size / 2 + 4);
    g.lineWidth = 4;
    g.strokeStyle = "rgba(8,5,30,.9)";
    g.strokeText(n.x, x, y);
    g.fillStyle = pos >= n.t ? "#ffe066" : "#fff";
    g.fillText(n.x, x, y);
  }
}

export function Battle({ step, save, onEnd, onExit }) {
  const song = SONGS[step.song], pages = pagesOf(song),
    startHp = Math.min(step.hp, save.damage?.[step.id] ?? step.hp);
  const [phase, setPhase] = useState("ready"), // ready → sing → result
    [error, setError] = useState(""),
    [phones, setPhones] = useState(localStorage.rpgPhones === "1"),
    [key, setKey] = useState(+localStorage.rpgKey || 0),
    [demo, setDemo] = useState(false),
    [ui, setUi] = useState({ hp: startHp, pos: 0 }),
    [cut, setCut] = useState(null),
    [result, setResult] = useState(null);
  const board = useRef(), fxc = useRef(), scenec = useRef(), root = useRef(), live = useRef({});
  const quit = useRef(() => {});
  useEffect(() => () => { live.current.demo?.close(); quit.current(); }, []);

  // 歌う前の画面でも敵を動かす
  useEffect(() => {
    if (phase === "sing") return;
    let raf, last = 0;
    const scene = new Scene(scenec.current), quiet = still();
    const loop = (now) => {
      if (now - last > 33) { last = now; scene.draw(now, { hp: ui.hp / step.hp, boss: step.boss, dead: result?.won, still: quiet }); }
      if (!quiet) raf = requestAnimationFrame(loop);
    };
    scene.gone = result?.won ? 1 : 0;
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase]);

  async function listen() {
    if (live.current.demo) { live.current.demo.close(); live.current.demo = null; return setDemo(false); }
    const ctx = new AudioContext(), from = song.notes.find((n) => n.t >= song.chorusAt).t, sec = 60 / song.bpm;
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
    const quiet = still(), scene = new Scene(scenec.current), fx = new Fx(fxc.current),
      an = ctx.createAnalyser(), buf = new Float32Array(2048),
      eng = band(ctx, song, { key, back: phones ? 0.6 : 0.42, guide: phones ? 0.4 : 0 }), bps = song.bpm / 60,
      hits = new Map(), counter = new TechCounter(), done = [], errors = [], timers = [];
    an.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(an);
    let samples = [], techs = [], marks = [], next = 0, hp = startHp, charge = 0, raf, over = false, lastMic = -1, lastDraw = 0, lastTech = 0, dropped = false, note = null, meter = 0;
    const cutin = (x, ms) => { setCut(x); timers.push(setTimeout(() => setCut((c) => (c === x ? null : c)), ms)); };
    const close = () => {
      over = true;
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
      eng.stop();
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      document.removeEventListener("visibilitychange", hide);
      live.current.busy = false;
      quit.current = () => {};
    };
    const hide = () => (document.hidden ? ctx.suspend() : ctx.resume()); // 画面を離れたら止め、戻ったら続ける
    document.addEventListener("visibilitychange", hide);
    quit.current = close;
    function phraseEnd(page, geo) {
      const acc = phraseAccuracy(page.notes, hits), grade = gradeOf(acc), kinds = [...new Set(techs)], verse = page.notes[0].part === "verse";
      const r = strike({ acc, grade, techs: kinds, stars: save.stars, charge: verse ? 0 : charge });
      done.push({ text: song.lines[page.k], acc, grade, techs: kinds, damage: verse ? 0 : r.damage, verse });
      techs = [];
      if (!r.measured) { note = { id: page.k, text: "声が届かない", grade: "none" }; return; }
      const rects = geo ? rectsOf(geo, page.notes) : [];
      if (!quiet && rects.length) fx.flash(rects, grade);
      if (verse) {
        charge = Math.min(1, charge + acc / 4 + kinds.length * 0.04);
        note = { id: page.k, text: "声がたまる", grade, power: Math.round(charge * 100) + "%" };
        return;
      }
      const land = () => {
        if (over) return;
        hp = Math.max(0, hp - r.damage);
        scene.hit(r.damage);
        impact(ctx, Math.min(1, r.damage / 150), eng.master);
        if (!quiet) { const p = scene.heart(fxc.current); fx.burst(p.x, p.y, grade === "rainbow" ? "rainbow" : GRADE_COLOR[grade], 46, 230); }
        note = { id: page.k, text: r.special ? SPECIAL[r.special] : { rainbow: "響いた", yellow: "届いた", red: "かすめた", blue: "まだ遠い" }[grade], grade, power: r.damage };
      };
      if (r.special) cutin({ tech: r.special, color: TECH_COLOR[r.special] }, 850);
      if (quiet || !rects.length) return land();
      const mid = rects[Math.floor(rects.length / 2)];
      fx.ribbon({ x: mid.x + mid.w / 2, y: mid.y, spread: geo.w / 4 }, scene.heart(fxc.current), grade === "rainbow" ? "#ffe9a8" : GRADE_COLOR[grade], land);
    }
    function finish() {
      close();
      const heard = done.some((d) => d.acc != null), won = hp <= 0;
      setCut(null);
      setUi((u) => ({ ...u, hp }));
      setResult({ won, heard, phrases: done, total: done.reduce((s, d) => s + d.damage, 0), left: hp, advice: battleAdvice(done, errors) });
      setPhase("result");
      onEnd({ won, left: won ? step.hp : hp, stay: true });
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
      const pos = eng.beat(), delay = (ctx.outputLatency || ctx.baseLatency || 0) + 0.03, heardAt = pos - delay * bps; // 出力の遅れと、解析の窓の半分
      if (now - lastMic > 40) {
        lastMic = now;
        an.getFloatTimeDomainData(buf);
        const { pitch, rms } = yin(buf, ctx.sampleRate), n = song.notes.find((x) => heardAt >= x.t && heardAt < x.t + x.len);
        meter = rms || 0;
        if (n) {
          let e = (pitch - n.p - key) * 100;
          if (Math.abs(e) > 650) e -= 1200 * Math.round(e / 1200);
          const ok = Number.isFinite(e);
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
            marks.push({ type: e.type, pos: at, p: near.p });
          }
        }
      }
      if (now - lastDraw < 30) return;
      lastDraw = now;
      if (song.drop != null && !dropped && pos >= song.drop) { dropped = true; cutin({ hush: true }, (3.4 / bps) * 1000); }
      const hush = song.drop != null && pos >= song.drop && pos < song.chorusAt - 0.4;
      const page = pages.find((p) => heardAt < p.b) || pages.at(-1), geo = pageBoard(board.current, song, heardAt, hits, { marks, plain: quiet });
      words(board.current, geo, page, heardAt);
      while (next < pages.length && heardAt > pages[next].b + 0.12) phraseEnd(pages[next], shift(layoutFor(board.current, pages[next]))), next++;
      scene.draw(now, { hp: hp / step.hp, boss: step.boss, dead: hp <= 0, calm: hush, still: quiet, rain: !(step.boss && pos >= song.chorusAt) });
      fx.frame(now);
      setUi({ pos, hp, charge, note, meter, hush, chorus: pos >= song.chorusAt - 0.4, count: pos < 4 ? 4 - Math.floor(pos) : 0, k: page.k });
      if (pos >= song.end + 0.5) finish();
    }
    raf = requestAnimationFrame(frame);
  }

  const dawn = step.boss && (ui.chorus || result?.won), n = ui.note;
  return (
    <div className={"rpg battle" + (ui.hush ? " hush" : "") + (dawn ? " day" : "")} ref={root}>
      <Backdrop name={dawn ? "dawn" : step.bg} />
      <div className="enemy">
        <canvas ref={scenec} aria-hidden="true" />
        <div className="foe">
          <b>{step.enemy}</b>
          <small>{step.from}</small>
          <div className="hp" role="meter" aria-label="敵の残り" aria-valuemin="0" aria-valuemax={step.hp} aria-valuenow={ui.hp}>
            <i style={{ width: (ui.hp / step.hp) * 100 + "%" }} />
          </div>
        </div>
        {phase === "sing" && n && (
          <p key={n.id + n.text} className={"strike " + n.grade} role="status">
            {n.text}
            {n.power != null && <b>{n.power}</b>}
          </p>
        )}
      </div>
      <button className="close" aria-label="戦いをやめる" onClick={() => { quit.current(); onExit(); }}>
        <X />
      </button>
      {phase === "sing" && (
        <div className="singing">
          <div className="phrases" aria-hidden="true">
            {pages.map((p) => <i key={p.k} className={(p.k < ui.k ? "past " : p.k === ui.k ? "now " : "") + (p.notes[0].part === "verse" ? "verse" : "")} />)}
          </div>
          <canvas ref={board} className="board" />
          {!!ui.count && <strong className="count">{ui.count}</strong>}
          <p className="songline">{song.lines[ui.k ?? 0]}</p>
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
          <small>{step.boss ? "ボス戦 ・ 1曲まるごと" : "サビバトル ・ 約" + Math.round((song.end * 60) / song.bpm) + "秒"}</small>
          <h2>{song.title}</h2>
          <p className="words">{song.lines.slice(step.boss ? 4 : 0).map((l) => <span key={l}>{l}</span>)}</p>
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
          {error && <p className="error" role="alert">{error}</p>}
          <button className="go" onClick={sing}><Mic size={20} />サビを歌う</button>
          {error && <button className="quietbtn" onClick={() => onEnd({ skipped: true })}>今は歌わずに、物語を進める</button>}
        </section>
      )}
      {result && (
        <section className="slip result">
          <h2>{result.won ? "サビを取り戻した" : result.heard ? "あと少し" : "声を測れませんでした"}</h2>
          {result.heard && <p className="total"><b>{result.total}</b>ダメージ{!result.won && <span>残り {result.left}</span>}</p>}
          <ul>
            {result.phrases.map((p, i) => (
              <li key={i} className={p.grade || "none"}>
                <span>{p.text}</span>
                <small>{p.techs.map((t) => NAMES[t]).join("・")}</small>
                <b>{p.acc == null ? "測定不能" : Math.round(p.acc * 100) + "%"}</b>
              </li>
            ))}
          </ul>
          <p className="advice">{result.advice}</p>
          <div className="acts">
            {result.won ? <button className="go" onClick={() => onEnd({ won: true })}>次へ</button> : <button className="go" onClick={() => { setResult(null); onEnd({ retry: true }); setPhase("ready"); }}>もう一度歌う</button>}
            {!result.won && <button onClick={() => onEnd({ dojo: true })}>道場で稽古する</button>}
          </div>
        </section>
      )}
    </div>
  );
}

const layoutFor = (canvas, page) => pageLayout(page, canvas.clientWidth, canvas.clientHeight);
