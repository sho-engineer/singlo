// 好きな曲で戦う: 伴奏は外（テレビ・楽器・アカペラ）か、公式プレーヤーのYouTube。戦いは歌声だけで進む
import React, { useEffect, useRef, useState } from "react";
import { X, Mic, Search, Video, Headphones, Square, ExternalLink, Speaker, ArrowLeft } from "lucide-react";
import { yin } from "../sound";
import { STEP } from "../freescore";
import { gradeOf } from "../phrase";
import { NAMES } from "../technique";
import { TECH_COLOR } from "../fx";
import { microphone } from "../Player";
import { videoId } from "../youtube";
import { createPlayer } from "../ytplayer";
import { strike, SPECIAL } from "./core";
import { statsOf, levelOf, damageTaken, nameOf } from "./hero";
import { calibrate, CALIBRATE, Phraser, LEVELS, waveAt, openReward } from "./open";
import { AXES, PRAISE, FEELS, summary } from "./feel";
import { Listener } from "./Listener";
import { Scene } from "./scene";
import { Backdrop, Face, art } from "./ui";

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export function OpenBattle({ save, onExit, onEnd }) {
  const [source, setSource] = useState(null), // out / yt
    [video, setVideo] = useState(null), [name, setName] = useState(""), [level, setLevel] = useState("normal"),
    [phase, setPhase] = useState("setup"), // setup → tune → loud? → sing → result
    [ui, setUi] = useState({}), [cut, setCut] = useState(null), [result, setResult] = useState(null), [error, setError] = useState(""), [vErr, setVErr] = useState("");
  const st = statsOf(save.xp, save.equip), hero = levelOf(save.xp).level, scenec = useRef(), lane = useRef(), player = useRef(), run = useRef(null), playing = useRef(false);
  const quit = () => { const r = run.current; run.current = null; if (!r) return; clearInterval(r.timer); cancelAnimationFrame(r.raf); clearTimeout(r.cutTimer); try { r.rec?.state !== "inactive" && r.rec?.stop(); } catch { /* 停止済み */ } r.stream?.getTracks().forEach((t) => t.stop()); r.ctx?.close(); };
  useEffect(() => quit, []);
  // 画面を離れたら、動画も測定も止める（裏での再生はしない）
  useEffect(() => {
    const f = () => { if (document.hidden) { player.current?.pauseVideo?.(); run.current?.ctx?.suspend(); } else run.current?.ctx?.resume(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, []);
  const arena = phase !== "setup";
  // 戦いの前とあとも、舞台を見せておく
  useEffect(() => {
    if (!arena || phase === "sing") return;
    const s = new Scene(scenec.current), won = !!result?.beaten, id = setInterval(() => s.draw(performance.now(), { hero: save.hero, still: still(), stage: won ? "dawn" : "rain", joy: won }), 40);
    return () => clearInterval(id);
  }, [phase, arena]);

  async function start() {
    if (run.current) return;
    const r = (run.current = {});
    setError(""); setResult(null);
    if (source === "yt") player.current?.playVideo?.(); // 押した直後でないと再生が始まらない
    try {
      r.ctx = new AudioContext();
      await r.ctx.resume();
      r.stream = await microphone();
    } catch {
      quit();
      player.current?.pauseVideo?.();
      setPhase("setup");
      return setError("マイクを使えません。ブラウザのマイク許可を確認してください。");
    }
    if (run.current !== r) return r.stream.getTracks().forEach((t) => t.stop());
    const an = r.ctx.createAnalyser(), buf = new Float32Array(2048);
    an.fftSize = 2048;
    r.ctx.createMediaStreamSource(r.stream).connect(an);
    r.read = () => { an.getFloatTimeDomainData(buf); const x = yin(buf, r.ctx.sampleRate, 0.004); return { pitch: Number.isFinite(x.pitch) ? x.pitch : NaN, rms: Math.sqrt(buf.reduce((s, v) => s + v * v, 0) / buf.length) }; };
    tune();
  }
  function tune() {
    const r = run.current, room = [];
    setPhase("tune");
    setUi({ left: CALIBRATE });
    clearInterval(r.timer);
    r.timer = setInterval(() => {
      if (r.ctx.state !== "running") return;
      if (source === "yt" && !playing.current) return; // 伴奏が鳴ってから測る
      room.push(r.read());
      const left = CALIBRATE - room.length * STEP;
      setUi((u) => (Math.ceil(left) === u.left ? u : { left: Math.ceil(left) }));
      if (left > 0) return;
      clearInterval(r.timer);
      const c = calibrate(room);
      r.gate = c.gate;
      r.alone = c.alone;
      c.clear ? fight() : setPhase("loud");
    }, STEP * 1000);
  }
  function fight() {
    const r = run.current, quiet = still(), ph = new Phraser(r.gate), scene = {}, trace = [];
    let wave = 0, foe = waveAt(0, level), hp = foe.hp, me = st.hp, mp = st.mp, down = false, note = null, next = 0, last = 0, id = 0, streak = 0;
    r.scores = []; r.phrases = []; r.techs = {};
    if (r.alone && window.MediaRecorder) try { r.chunks = []; r.rec = new MediaRecorder(r.stream); r.rec.ondataavailable = (e) => e.data.size && r.chunks.push(e.data); r.rec.start(); r.recAt = r.ctx.currentTime; } catch { r.rec = null; }
    r.beaten = 0; r.foes = []; r.ph = ph;
    setPhase("sing");
    const later = (f, ms) => setTimeout(() => run.current === r && f(), ms);
    const take = (r.take = (p) => { r.scores.push(p.score); r.phrases.push({ ...p, end: r.ctx.currentTime - r.recAt }); });
    function attack(p) {
      const cast = mp >= 4 ? p.techs : [], weak = foe.hit(p);
      const s = strike({ acc: p.score, grade: gradeOf(p.score), techs: cast, stars: save.stars, hero: { level: hero, rec: 1 + wave, equip: save.equip }, boost: (weak ? 1.25 : 1) * (p.steady ? 1.15 : 1) * (down ? 0.6 : 1) });
      take(p);
      p.techs.forEach((t) => (r.techs[t] = (r.techs[t] || 0) + 1));
      if (s.special) { mp -= 4; setCut({ tech: s.special }); clearTimeout(r.cutTimer); r.cutTimer = setTimeout(() => setCut(null), 850); }
      if (p.score >= 0.6) { down = false; mp = Math.min(st.mp, mp + 2); }
      if (p.techs.includes("shakuri")) me = Math.min(st.hp, me + 6); // なめらかな持ち上げで回復
      streak = p.score >= 0.6 ? streak + 1 : 0;
      hp = Math.max(0, hp - s.damage);
      scene.s?.hit(s.damage); scene.s?.play(s.special ? "magic" : "attack");
      note = { id: ++id, grade: gradeOf(p.score), power: s.damage, text: weak ? "弱点に響いた" : p.move < 1 ? "もっとメロディを" : p.score >= 0.45 ? PRAISE[p.best] : "まだ遠い" };
      if (!hp) {
        r.beaten++; r.foes.push(foe.id); next = performance.now() + 1700;
      } else {
        let hurt = damageTaken(p.score, foe.attack, st.def + st.spd / 2);
        if (hurt && p.long) { hurt = Math.ceil(hurt / 2); later(() => scene.s?.play("guard"), 400); } // のばす音の盾
        if (hurt) later(() => { me = Math.max(0, me - hurt); if (!p.long) scene.s?.play("hit"); if (!me) down = true; }, 700);
      }
    }
    r.timer = setInterval(() => {
      if (r.ctx.state !== "running") return;
      const f = r.read(), p = ph.add(f), g = ph.all.at(-1);
      trace.push(g.pitch);
      if (trace.length > 130) trace.shift();
      r.meter = Math.min(1, f.rms / (r.gate * 4));
      if (p && hp) attack(p);
    }, STEP * 1000);
    const draw = (now) => {
      if (run.current !== r) return;
      r.raf = requestAnimationFrame(draw);
      if (now - last < 33) return;
      last = now;
      if (!scene.s && scenec.current) scene.s = new Scene(scenec.current);
      if (next && now > next) { next = 0; wave++; foe = waveAt(wave, level); hp = foe.hp; scene.s.gone = 0; }
      scene.s?.draw(now, { hp: hp / foe.hp, dead: !hp, still: quiet, hero: save.hero, down, voice: Number.isFinite(trace.at(-1)) ? 0.35 + r.meter * 0.6 : 0 });
      paint(lane.current, trace, ph.off, r.gate);
      setUi({ hp, foe, me, mp, down, note, wave, meter: r.meter, on: Number.isFinite(trace.at(-1)), streak });
    };
    r.raf = requestAnimationFrame(draw);
  }
  async function finish() {
    const r = run.current;
    if (!r || r.done) return;
    r.done = true;
    const p = r.ph.close();
    if (p) r.take(p);
    clearInterval(r.timer);
    const blob = r.rec && r.rec.state !== "inactive" ? await Promise.race([new Promise((ok) => { r.rec.onstop = () => ok(new Blob(r.chunks, { type: r.rec.mimeType })); r.rec.stop(); }), new Promise((ok) => setTimeout(ok, 3000, null))]) : null;
    if (run.current !== r) return;
    // 歌っていない間に音が続いていたら、途中から伴奏が混ざったとみなす
    const gaps = r.ph.all.filter((f) => !Number.isFinite(f.pitch)).map((f) => f.rms).sort((a, b) => a - b);
    if ((gaps[gaps.length >> 1] || 0) > 0.012) r.alone = false;
    const mood = summary(r.phrases), sum = r.scores, gain = openReward(sum, r.beaten), up = levelOf(save.xp + gain.xp).level;
    player.current?.pauseVideo?.();
    quit();
    setCut(null);
    const out = { mood, blob, alone: r.alone, beaten: r.beaten, phrases: sum.length, techs: r.techs, gain, up: up > hero ? up : 0 };
    setResult(out);
    setPhase("result");
    onEnd({ ...gain, foes: r.foes, entry: sum.length ? { at: Date.now(), name: name.trim(), feel: mood?.level ?? null, beaten: r.beaten, v: 2 } : null });
  }
  const leave = () => { quit(); player.current?.pauseVideo?.(); onExit(); };
  const n = ui.note, foe = ui.foe || waveAt(0, level);
  return (
    <div className={"rpg openb " + (arena ? "fighting in-" + phase + " " : "choosing ") + (source === "yt" && video ? "with-yt" : "")}>
      {!arena && <Backdrop name="shop" />}
      {/* プレーヤーは選曲中も戦闘中も同じ場所に置き、何も重ねない */}
      {source === "yt" && video && <YtPane key={video} id={video} player={player} onState={(s) => (playing.current = s === 1)} error={vErr} onError={setVErr} onClose={arena ? null : () => { player.current = null; playing.current = false; setVideo(null); setVErr(""); }} />}
      {!arena ? (
        <div className="sheet">
          <button className="back" onClick={leave}><ArrowLeft size={19} />もどる</button>
          <h1>好きな曲で戦う</h1>
          <p>聴き心地のいい歌ほど、強く届きます。点数はつけません。</p>
          <div className="levels" role="group" aria-label="伴奏">
            <button aria-pressed={source === "out"} onClick={() => setSource("out")}><Speaker size={20} />外の音<small>テレビ・楽器・アカペラ</small></button>
            <button aria-pressed={source === "yt"} onClick={() => setSource("yt")}><Video size={20} />YouTube<small>この画面で再生</small></button>
          </div>
          {source === "yt" && !video && <Finder onPick={(id) => { setVErr(""); setVideo(id); }} />}
          {source && (source === "out" || video) && <>
            <label className="pick">曲名（記録用・なくてもよい）<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
            <div className="levels" role="group" aria-label="難易度">{Object.entries(LEVELS).map(([k, [t]]) => <button key={k} aria-pressed={level === k} onClick={() => setLevel(k)}>{t}</button>)}</div>
            <p className="tip"><Headphones size={20} />伴奏はイヤホンで聴くのがいちばん正確です。スピーカーのときは音を小さめに。</p>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="acts"><button className="go" disabled={!!vErr} onClick={start}><Mic size={20} />戦いをはじめる</button></div>
          </>}
        </div>
      ) : (
        <div className="arena battle">
          <div className="enemy">
            <canvas ref={scenec} aria-hidden="true" />
            {phase === "sing" && <>
              <div className="foe"><b>{foe.name}</b><small>弱点　{foe.weak}</small><div className="hp" role="meter" aria-label="敵の残り" aria-valuemin="0" aria-valuemax={foe.hp} aria-valuenow={ui.hp ?? foe.hp}><i style={{ width: ((ui.hp ?? foe.hp) / foe.hp) * 100 + "%" }} /></div></div>
              {n && <p key={n.id} className={"strike " + n.grade} role="status">{n.text}<b>{n.power}</b></p>}
              <div className={"vital" + (ui.down ? " down" : "")}><Face hero={save.hero} /><b>{nameOf(save)}<small>Lv.{hero}</small></b>
                <span><small>HP<em>{ui.me ?? st.hp}/{st.hp}</em></small><i role="meter" aria-label="自分のHP" aria-valuemin="0" aria-valuemax={st.hp} aria-valuenow={ui.me ?? st.hp}><u style={{ width: ((ui.me ?? st.hp) / st.hp) * 100 + "%" }} /></i></span>
                <span className="mp"><small>MP<em>{ui.mp ?? st.mp}/{st.mp}</em></small><i role="meter" aria-label="自分のMP" aria-valuemin="0" aria-valuemax={st.mp} aria-valuenow={ui.mp ?? st.mp}><u style={{ width: ((ui.mp ?? st.mp) / st.mp) * 100 + "%" }} /></i></span></div>
            </>}
            {cut && <div className="cutin" style={{ "--c": TECH_COLOR[cut.tech] }} role="status"><img src={art(save.hero)} alt="" className={save.hero} /><div><small>{NAMES[cut.tech]}</small><b>{SPECIAL[cut.tech]}</b></div></div>}
          </div>
          {phase === "sing" && <div className="singing"><canvas ref={lane} className="voicelane" role="img" aria-label="自分の声の高さ" /><div className="lanefoot"><span className={ui.on ? "on" : ""}><i style={{ width: (ui.meter || 0) * 100 + "%" }} />{ui.on ? "声が届いています" : "声を待っています"}</span><button onClick={finish}><Square size={16} />歌い終わった</button></div></div>}
          {phase === "tune" && <section className="slip tuning" role="status"><h2>まだ歌わないで</h2><p>{source === "yt" ? "動画が再生されたら、伴奏の聞こえ方を測ります。" : "伴奏だけを流してください。まわりの音を測っています。"}</p><strong>{ui.left}</strong></section>}
          {phase === "loud" && <section className="slip" role="alert"><h2>測定不能</h2><p>まわりの音が大きく、声と区別できません。イヤホンにするか、伴奏の音を下げて、もう一度測ってください。</p><div className="acts"><button className="go" onClick={() => { if (source === "yt") player.current?.playVideo?.(); tune(); }}>もう一度測る</button><button onClick={() => { quit(); player.current?.pauseVideo?.(); setPhase("setup"); }}>やめる</button></div></section>}
          {result && <section className="slip result">
            <h2>{!result.phrases ? "声を測れませんでした" : result.beaten ? `${result.beaten}体 祓った` : "あと少し"}</h2>
            {!!result.phrases && <>
              <p className="total">{result.mood ? <b>{FEELS[result.mood.level]}</b> : <small>歌声が10秒に届かず、1曲の聴き心地は測定不能です。</small>}</p>
              <p className="gain"><b>経験値 +{result.gain.xp}</b>{!!result.gain.coin && <b>夜光貨 +{result.gain.coin}</b>}<span>{result.phrases}フレーズ</span>{!!result.up && <strong>レベル {result.up} になった</strong>}</p>
              {result.mood && <ul className="feelbars">{Object.entries(AXES).map(([k, t]) => <li key={k}><span>{t}</span><i role="meter" aria-label={t} aria-valuemin="0" aria-valuemax="1" aria-valuenow={result.mood.axes[k].toFixed(2)}><u style={{ width: result.mood.axes[k] * 100 + "%" }} /></i></li>)}</ul>}
              <Listener blob={result.blob} alone={result.alone} best={result.mood?.best} />
              {!!Object.keys(result.techs).length && <p>出た技　{Object.entries(result.techs).map(([t, c]) => `${NAMES[t]} ${c}`).join("　")}</p>}
            </>}
            <p className="fine">原曲どおりかは測っていません。</p>
            <div className="acts"><button className="go" onClick={() => { setResult(null); setPhase("setup"); }}>もう一度</button><button onClick={leave}>おわる</button></div>
          </section>}
          {!result && <button className="close" aria-label="戦いをやめる" onClick={leave}><X /></button>}
        </div>
      )}
    </div>
  );
}

// 自分の声の線。まっすぐ当たっている音は金色になる
function paint(c, trace, off, gate) {
  if (!c) return;
  const s = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, g = c.getContext("2d");
  if (c.width !== Math.round(w * s)) c.width = Math.round(w * s);
  if (c.height !== Math.round(h * s)) c.height = Math.round(h * s);
  g.setTransform(s, 0, 0, s, 0, 0);
  g.clearRect(0, 0, w, h);
  const v = trace.filter(Number.isFinite).sort((a, b) => a - b), mid = v.length ? (v[Math.floor(v.length * 0.1)] + v[Math.floor(v.length * 0.9)]) / 2 : 60, half = Math.max(6, v.length ? (v[Math.floor(v.length * 0.98)] - v[Math.floor(v.length * 0.02)]) / 2 + 2 : 6),
    y = (p) => h / 2 - ((p - mid) / half) * (h / 2 - 6), x = (i) => ((i + 130 - trace.length) / 130) * (w - 24);
  g.strokeStyle = "rgba(255,255,255,.08)";
  for (let p = Math.ceil(mid - half); p <= mid + half; p++) { g.beginPath(); g.moveTo(0, y(p + off)); g.lineTo(w, y(p + off)); g.stroke(); }
  g.lineWidth = 6;
  g.lineCap = "round";
  for (let i = 1; i < trace.length; i++) {
    const a = trace[i - 1], b = trace[i];
    if (!Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) > 2.5) continue;
    g.strokeStyle = Math.abs(b - off - Math.round(b - off)) < 0.22 ? "#85f7dc" : "#b6a8ff";
    g.beginPath(); g.moveTo(x(i - 1), y(a)); g.lineTo(x(i), y(b)); g.stroke();
  }
}
function YtPane({ id, player, onState, error, onError, onClose }) {
  const box = useRef();
  useEffect(() => {
    let p, gone = false;
    createPlayer(box.current, id, { onState, onError }).then((x) => { p = x; if (gone) x?.destroy?.(); else player.current = x; }).catch(() => !gone && onError("YouTubeに接続できません。通信を確かめるか、「外の音」で戦ってください。"));
    return () => { gone = true; player.current = null; p?.destroy?.(); };
  }, []);
  return (
    <div className="yt-pane">
      <div className="yt-box" ref={box} />
      {error && <p className="error" role="alert">{error}</p>}
      {onClose && <div className="yt-under"><a href={"https://www.youtube.com/watch?v=" + id} target="_blank" rel="noopener">YouTubeで開く<ExternalLink size={14} /></a><button onClick={onClose}>別の動画にする</button></div>}
    </div>
  );
}
function Finder({ onPick }) {
  const [q, setQ] = useState(""), [on, setOn] = useState(false), [busy, setBusy] = useState(false), [list, setList] = useState([]), [msg, setMsg] = useState("");
  const code = videoId(q), web = "https://www.youtube.com/results?search_query=" + encodeURIComponent(q + " カラオケ");
  useEffect(() => { fetch("/api/youtube").then((r) => r.json()).then((x) => setOn(x.enabled === true)).catch(() => {}); }, []);
  async function go(e) {
    e.preventDefault();
    if (code) return onPick(code);
    if (!q.trim()) return;
    if (/^https?:/i.test(q.trim())) return setMsg("動画1本の共有リンクを貼り付けてください。");
    if (!on) { window.open(web, "_blank", "noopener,noreferrer"); return setMsg("別のタブで検索しました。動画の共有リンクを、ここに貼り付けてください。"); }
    setBusy(true); setMsg(""); setList([]);
    try {
      const r = await fetch("/api/youtube?q=" + encodeURIComponent(q.trim()));
      if (r.status === 429) return setMsg("検索が集中しているか、今日の検索枠を使いきりました。共有リンクなら、いつでも開けます。");
      if (!r.ok) throw Error();
      const x = await r.json();
      setList(x);
      if (!x.length) setMsg("再生できる動画が見つかりませんでした。");
    } catch { setMsg("検索できませんでした。YouTubeの共有リンクを貼り付けてください。"); } finally { setBusy(false); }
  }
  return (
    <div className="finder">
      <form onSubmit={go}><label htmlFor="ytq">曲名、またはYouTubeの共有リンク</label><div><input id="ytq" type="search" value={q} maxLength={150} onChange={(e) => { setQ(e.target.value); setMsg(""); }} /><button className="go" disabled={busy || !q.trim()}>{code ? <Video size={18} /> : <Search size={18} />}{code ? "開く" : busy ? "検索中" : "検索"}</button></div></form>
      {msg && <p role="status">{msg}</p>}
      {!!list.length && <ul>{list.map((v) => <li key={v.id}><button onClick={() => onPick(v.id)}><img src={v.image} alt="" /><span>{v.title}<small>{v.channel}・YouTube</small></span></button></li>)}</ul>}
      <p className="fine">動画を開くとYouTubeに接続します。<a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube利用規約</a>と<a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Googleプライバシーポリシー</a>が適用されます。</p>
    </div>
  );
}
