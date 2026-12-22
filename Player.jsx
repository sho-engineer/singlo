import { pitchBoard, pageBoard, pageLayout, rectsOf } from "./pitch";
import { pagesOf, phraseAccuracy, gradeOf, Feeling, TechCounter } from "./phrase";
import { Fx, centerIn, TECH_COLOR } from "./fx";
import { TechRow, Sections, PhraseTag } from "./Gauges";
import React, { useEffect, useRef, useState } from "react";
import {
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Square,
  Maximize,
  SlidersHorizontal,
  Repeat,
  ChevronDown,
} from "lucide-react";
import { set } from "idb-keyval";
import { yin, arrange } from "./sound";
import { scoreV11 } from "./audio/quality.js";
import { lineAt, lineStart } from "./music";
import { detect, bonus } from "./technique";
export async function microphone() {
  let stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: true,
      autoGainControl: false,
      noiseSuppression: true,
    },
  });
  return stream;
}
// コンボ達成の一瞬の演出（5・10・20・30・50コンボ）
const STAR =
  "M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z";
const BITS = [
  // [x%, y%, 大きさpx, 色, 遅れs]  星
  [8, -4, 22, "mint", 0.05],
  [86, 6, 18, "lav", 0.12],
  [-2, 135, 14, "lav", 0.18],
  [90, 150, 16, "mint", 0.1],
  [-12, 42, 10, "mint", 0.22],
  [104, 52, 9, "lav", 0.26],
];
const SPARKS = [-140, -110, -80, -50, 50, 80, 110, 140];
export function ComboBurst({ combo }) {
  return (
    <div className="combo-burst" role="status" aria-label={combo + "コンボ"}>
      {SPARKS.map((a, i) => (
        <i
          key={"s" + i}
          className="spark"
          style={{ "--a": a + "deg", "--d": i * 0.02 + "s" }}
        />
      ))}
      {BITS.map(([x, y, size, c, d], i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className={"twinkle " + c}
          style={{
            left: x + "%",
            top: y + "%",
            width: size,
            height: size,
            animationDelay: d + "s",
          }}
        >
          <path d={STAR} />
        </svg>
      ))}
      <b className="combo-num">{combo}</b>
      <span className="combo-word">COMBO</span>
    </div>
  );
}
export function Player({ run, finish }) {
  let { s, mode, ctx, stream, record, part } = run;
  let canvas = useRef(),
    fxCanvas = useRef(),
    lane = useRef(),
    [ui, update] = useState({}),
    [settings, show] = useState(false),
    [dim, setDim] = useState(false),
    hideTimer = useRef();
  function wake() {
    clearTimeout(hideTimer.current);
    setDim(false);
    hideTimer.current = setTimeout(() => setDim(true), 2700);
  }
  useEffect(() => {
    wake();
    return () => clearTimeout(hideTimer.current);
  }, []);
  useEffect(() => {
    let pos =
        part != null ? lineStart(s, part) : mode === "サビ" ? (s.chorus ?? 52) : 0,
      key = run.key,
      speed = part != null ? 0.85 : (run.tempo ?? 1),
      back = mode === "アカペラ" ? 0 : 0.7,
      guide = mode === "アカペラ" ? 0 : 0.5,
      loop = part != null ? pos : null,
      paused = false,
      practice = pos > 0 || speed !== 1,
      frames = [],
      rests = [], // 歌う音符がないときのマイク入力（雑音・伴奏の回り込みの測定用）
      latencyMs = Math.max(0, Math.min(500, +localStorage.micLatency || 0)),
      lastProgress = 0,
      hits = new Map(),
      lastNote = null,
      matched = 0,
      counted = 0,
      flash = 0,
      combo = 0,
      reached = 0,
      best = 0,
      hp = 100,
      judgment = "",
      techCheck = 0,
      // 演出用（どれも実測値から。点数の計算には入らない）
      counter = new TechCounter(),
      feeling = new Feeling(),
      sense = null, // 画面のメーター（光が届いてから動く）
      surge = 0,
      hot = {},
      marks = [],
      phrase = null,
      phraseTechs = 0,
      pages = pagesOf(s),
      nextPage = 0,
      from = 0, // 今の区間を歌い始めた拍と、そのときの frames の数
      fromFrame = 0,
      scrolling = localStorage.barStyle === "scroll",
      last = -1,
      engine,
      raf,
      rec,
      chunks = [],
      done = false,
      meter = 0,
      plain = false,
      tolerance = { easy: 80, hard: 35 }[localStorage.difficulty] || 50;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const fx = fxCanvas.current ? new Fx(fxCanvas.current) : null;
    const target = (sel, at) => centerIn(fxCanvas.current, lane.current?.querySelector(sel), at);
    let analyser = ctx.createAnalyser(),
      buf = new Float32Array(2048);
    analyser.fftSize = 2048;
    if (stream) {
      ctx.createMediaStreamSource(stream).connect(analyser);
      if (record && run.recorder) {
        rec = run.recorder;
        rec.ondataavailable = (e) => chunks.push(e.data);
      }
    }
    function completeNote() {
      if (!lastNote || !stream) return;
      combo = counted > 0 && matched / counted >= 0.65 ? combo + 1 : 0;
      best = Math.max(combo, best);
      if ([5, 10, 20, 30, 50].includes(combo)) {
        flash = ctx.currentTime + 1.2;
        reached = combo; // 表示中に次の音へ進んでも、達成した数のまま出す
      }
      lastNote = null;
      counted = matched = 0;
    }
    function start(b) {
      lastNote = null;
      matched = counted = combo = flash = 0;
      engine?.stop();
      pos = Math.max(0, Math.min(s.end, b));
      engine = arrange(ctx, s, pos, key, speed, back, guide);
      last = -1;
      hits = new Map();
      counter.restart();
      marks = [];
      phraseTechs = 0;
      from = pos;
      fromFrame = frames.length;
      nextPage = pages.findIndex((p) => p.b > pos);
      if (nextPage < 0) nextPage = pages.length;
      fx?.clear();
    }
    start(pos);
    function seek(b) {
      practice = true;
      start(b);
    }
    function close() {
      cancelAnimationFrame(raf);
      if (!run.keepStream) stream?.getTracks().forEach((t) => t.stop());
      ctx.close();
    }
    const samplesOf = (list) =>
      list.map((f) => ({
        t: (f.t * 60) / s.bpm / speed,
        p: Number.isFinite(f.e) ? f.n.p + f.e / 100 : NaN,
        q: f.n.p,
      }));
    async function stop() {
      if (done) return;
      completeNote();
      done = true;
      // 最後のフレーズも集計に入れる
      if (stream && mode !== "ライブ" && nextPage < pages.length && pos >= pages[nextPage].b - 0.5) endPhrase(pages[nextPage++], null);
      const base = scoreV11(frames, s, { rests, guide, latencyMs }),
        samples = samplesOf(frames),
        voiced = samples.filter((x) => Number.isFinite(x.p)).length * 0.045,
        extra = bonus(detect(samples), voiced);
      let id = Date.now(),
        result = {
          ...base,
          base: base.total,
          bonus: extra,
          notes: new Set(frames.map((f) => f.n)).size,
          total: base.total > 0 ? Math.min(100, base.total + extra.total) : 0,
          algo: base.version,
          part,
          // 曲の中の時間（秒・速さ1倍換算）。サーバーは速さで割って実時間と照合する
          duration: frames.length ? ((frames.at(-1).t - frames[0].t) * 60) / s.bpm : 0,
          voicedSec: voiced,
          id,
          sid: s.id,
          key,
          speed,
          best,
          mode,
          // 表示用（点数には入らない）。抑揚が測れない環境では感性も測定不能にする
          sense: feeling.value == null || base.values[3] == null ? null : Math.round(feeling.value * 100),
          phrases: feeling.phrases,
          practice: practice || pos < s.end - 4,
          mic: !!stream,
        };
      if (rec) {
        let saved = new Promise((resolve) => (rec.onstop = resolve));
        rec.stop();
        close();
        await saved;
        try {
          await set(id, new Blob(chunks, { type: rec.mimeType }));
          result.record = true;
        } catch {
          alert("録音を保存できませんでした");
        }
      } else close();
      finish(result);
    }
    // 新しく見つかったテクニック: 音符の上に印を出し、光がカウンターへ飛ぶ
    function techniques(geo, now) {
      for (const e of counter.update(samplesOf(frames.slice(fromFrame)))) {
        const at = (e.t * speed * s.bpm) / 60,
          note = s.notes.find((x) => at >= x.t && at < x.t + x.len) || s.notes.find((x) => x.t >= at) || s.notes.at(-1);
        marks.push({ type: e.type, pos: at, p: note.p });
        phraseTechs++;
        const lit = () => (hot = { ...hot, [e.type]: performance.now() + 700 }),
          to = target(`[data-tech="${e.type}"]`);
        if (!geo || !to || !fx || reduce.matches || plain) lit();
        else {
          const x = Math.max(8, Math.min(geo.w - 8, geo.x(at))),
            y = geo.y(note.p);
          fx.burst(x, y, TECH_COLOR[e.type], 16);
          fx.trail({ x, y }, to, TECH_COLOR[e.type], { done: lit });
        }
      }
    }
    // フレーズの終わり: 正確さを測り、その色でバーを光らせ、感性メーターを動かす
    function endPhrase(page, geo) {
      const notes = page.notes.filter((n) => n.t >= from - 0.01);
      if (!notes.length) return;
      const acc = phraseAccuracy(notes, hits),
        set = new Set(notes),
        levels = frames.slice(fromFrame).filter((f) => set.has(f.n) && Number.isFinite(f.e)).map((f) => f.rms),
        value = feeling.add({ acc, levels, techs: phraseTechs });
      phraseTechs = 0;
      phrase = acc == null ? null : { id: page.k + ":" + from, acc, grade: gradeOf(acc) };
      if (acc == null) return;
      const apply = () => {
          if (value != null) sense = value;
          surge = performance.now() + 700;
        },
        to = target(".sense i", value ?? 0);
      if (!geo || !to || !fx || reduce.matches || plain) return apply();
      const place = scrolling ? geo : pageLayout(page, canvas.current.clientWidth, canvas.current.clientHeight),
        rects = rectsOf(place, notes);
      fx.flash(rects, phrase.grade);
      const mid = rects[Math.floor(rects.length / 2)] || { x: geo.w / 2, w: 0, y: 60 };
      fx.ribbon({ x: mid.x + mid.w / 2, y: mid.y, spread: geo.w / 3 }, to, "#ff7be0", apply);
    }
    let lastRender = -Infinity;
    function draw(now) {
      if (done) return;
      if (!paused) pos = engine.beat();
      if (loop != null && pos >= loop + 8) seek(loop);
      if (pos >= s.end || hp <= 0) {
        stop();
        return;
      }
      let n = s.notes.find((n) => pos >= n.t && pos < n.t + n.len);
      if (n !== lastNote) {
        completeNote();
        lastNote = n;
      }
      if (stream && !paused && now - last > 40) {
        last = now;
        analyser.getFloatTimeDomainData(buf);
        let { pitch, rms } = yin(buf, ctx.sampleRate);
        meter = Math.max(...buf);
        // マイク遅延ぶん前の時刻の音符と照らし合わせる（遅延は成長タブの「マイク遅延補正」で測る）
        const sungAt = pos - (latencyMs / 1000) * (s.bpm * speed) / 60;
        n = s.notes.find((x) => sungAt >= x.t && sungAt < x.t + x.len);
        // 前奏・休符・後奏（歌う音符がないとき）の入力 = 雑音と伴奏の回り込みの目安
        if (!n && pos > 0.5 && rests.length < 600) {
          let r2 = 0;
          for (const x of buf) r2 += x * x;
          rests.push({ rms: Math.sqrt(r2 / buf.length), voiced: Number.isFinite(pitch) });
        }
        if (run.onProgress && now - lastProgress > 1000 && frames.length) {
          lastProgress = now;
          const v = frames.filter((f) => Number.isFinite(f.e));
          run.onProgress(Math.round((v.filter((f) => Math.abs(f.e) <= tolerance).length / frames.length) * 1000) / 10);
        }
        if (n) {
          let e = (pitch - n.p - key) * 100;
          if (Math.abs(e) > 650) e -= 1200 * Math.round(e / 1200);
          frames.push({ t: pos, n, e, rms });
          if (Number.isFinite(e)) {
            if (!hits.has(n)) hits.set(n, []);
            hits.get(n).push({
              t: pos,
              error: e,
              hit: Math.abs(e) <= tolerance,
              duration: ((s.bpm * speed) / 60) * 0.065,
            });
          }
          let d = Math.abs(e);
          judgment = !isFinite(d)
            ? "…"
            : (d < tolerance * 0.5
                ? "PERFECT"
                : d < tolerance
                  ? "GREAT"
                  : d < tolerance * 2
                    ? "GOOD"
                    : e > 0
                      ? "↑ HIGH"
                      : "↓ LOW") +
              " " +
              Math.round(e) +
              " ¢";
          counted++;
          if (d <= tolerance) matched++;
          if (mode === "サバイバル" && !(d <= tolerance)) hp -= 0.4;
        }
      }
      let geo = null;
      if (!["ブラインド", "ライブ"].includes(mode)) {
        geo = scrolling
          ? pitchBoard(canvas.current, s, pos, hits, plain || reduce.matches)
          : pageBoard(canvas.current, s, pos, hits, { marks, plain: plain || reduce.matches });
      }
      if (stream && !paused && mode !== "ライブ") {
        if (now - techCheck > 300 && frames.length - fromFrame > 10) {
          techCheck = now;
          techniques(geo, now);
        }
        // マイク遅延ぶん待ってから、フレーズの正確さを決める
        const lag = ((latencyMs / 1000 + 0.08) * s.bpm * speed) / 60;
        while (nextPage < pages.length && pos > pages[nextPage].b + lag) endPhrase(pages[nextPage++], geo);
      }
      fx?.frame(now);
      if (now - lastRender < 33) {
        raf = requestAnimationFrame(draw);
        return;
      }
      lastRender = now;
      update({
        pos,
        key,
        speed,
        back,
        guide,
        paused,
        loop,
        plain,
        tolerance,
        meter,
        hp,
        judgment,
        counts: { ...counter.counts },
        hot: Object.fromEntries(Object.entries(hot).map(([k, v]) => [k, v > now])),
        sense,
        surge: surge > now,
        phrase,
        scrolling,
        milestone: flash > ctx.currentTime && combo > 0,
        combo: reached,
        seek,
        stop,
        toggle: () => {
          paused = !paused;
          if (paused) {
            ctx.suspend();
            rec?.pause();
          } else {
            ctx.resume();
            rec?.resume();
          }
        },
        repeat: () => {
          loop =
            loop == null
              ? Math.max(4, lineStart(s, Math.max(0, lineAt(s, pos).i)))
              : null;
          if (loop != null) seek(loop);
        },
        change: (i, v) => {
          if (i === 0) {
            key = v;
            localStorage["key" + s.id] = v;
            seek(pos);
          }
          if (i === 1) {
            speed = v;
            seek(pos);
          }
          if (i === 2) engine.master.gain.value = back = v;
          if (i === 3) engine.mel.gain.value = guide = v;
          if (i === 4) tolerance = v;
          if (i === 5) plain = !plain;
          if (i === 6) {
            scrolling = !scrolling;
            localStorage.barStyle = scrolling ? "scroll" : "page";
          }
        },
      });
      raf = requestAnimationFrame(draw);
    }
    function remote(e) {
      if (e.detail === "pause") {
        paused = !paused;
        if (paused) {
          ctx.suspend();
          rec?.pause();
        } else {
          ctx.resume();
          rec?.resume();
        }
      } else {
        key = Math.min(8, Math.max(-8, key + (e.detail === "up" ? 1 : -1)));
        seek(pos);
      }
    }
    function onLeave() {
      if (!done) stop();
    }
    window.addEventListener("pagehide", onLeave);
    window.addEventListener("remote", remote);
    draw(0);
    return () => {
      window.removeEventListener("pagehide", onLeave);
      window.removeEventListener("remote", remote);
      if (!done) close();
    };
  }, []);
  let { pos = 0, key, speed = 1, paused, loop, plain, change } = ui,
    { i, progress } = lineAt(s, pos),
    clock = (b) => {
      let v = Math.floor((b * 60) / s.bpm / speed);
      return Math.floor(v / 60) + ":" + String(v % 60).padStart(2, "0");
    };
  const line = s.lines[i] || "",
    sung = i >= 0 ? Math.round(line.length * progress) : 0;
  return (
    <div
      className={"stage karaoke" + (plain ? " plain" : "")}
      onPointerDown={wake}
      onKeyDown={wake}
    >
      {!plain && (
        <div className="waves" aria-hidden="true">
          <svg
            className="wave top"
            viewBox="0 0 400 400"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="wt" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#c45cff" />
                <stop offset=".45" stopColor="#5b3cff" />
                <stop offset="1" stopColor="#2a1a9e" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M0 0H260C200 30 170 70 130 140C95 200 50 250 0 300Z"
              fill="url(#wt)"
            />
            <path
              d="M0 0H330C250 40 210 90 170 160C130 230 70 290 0 340V300C60 250 100 190 135 130C175 60 215 25 290 0Z"
              fill="url(#wt)"
              opacity=".55"
            />
          </svg>
          <svg
            className="wave bottom"
            viewBox="0 0 400 400"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id="wb" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0" stopColor="#6a2bff" />
                <stop offset=".5" stopColor="#4b55ff" />
                <stop offset=".8" stopColor="#c04dff" />
                <stop offset="1" stopColor="#ff5fd2" />
              </linearGradient>
            </defs>
            <path
              d="M0 260C90 230 150 300 230 250C300 205 340 120 400 90V400H0Z"
              fill="url(#wb)"
              opacity=".55"
            />
            <path
              d="M0 330C110 300 170 350 250 300C320 255 360 190 400 170V400H0Z"
              fill="url(#wb)"
            />
            <path
              d="M0 330C110 300 170 350 250 300C320 255 360 190 400 170"
              fill="none"
              stroke="#ffffff"
              strokeOpacity=".35"
              strokeWidth="1.2"
            />
          </svg>
        </div>
      )}
      <header className="k-head">
        <button className="k-icon" onClick={ui.stop} aria-label="閉じる">
          <ChevronDown />
        </button>
        <div className="k-title">
          <h2>{s.title}</h2>
          <small>{s.artist}</small>
        </div>
        <div className="k-icon k-mic">
          {key ? (
            <span className="k-key">Key {key > 0 ? "+" + key : key}</span>
          ) : null}
          {record && <i className="rec-dot" aria-label="録音中" />}
          {stream ? <Mic /> : <MicOff />}
        </div>
      </header>
      <div className="lane" ref={lane}>
        {mode !== "ライブ" && stream && (
          <div className="k-status">
            <span className="judge">{ui.judgment}</span>
            {mode === "サバイバル" && <span>HP {Math.ceil(ui.hp)}</span>}
            <PhraseTag phrase={ui.phrase} />
            <meter value={ui.meter || 0} aria-label="入力レベル" />
            {ui.meter > 0.97 && <b>入力過大</b>}
            <Sections at={Math.max(0, Math.min(4, Math.floor((pos / s.end) * 5)))} />
          </div>
        )}
        <canvas ref={canvas} />
        {mode !== "ライブ" && stream && ui.counts && <TechRow counts={ui.counts} hot={ui.hot} sense={ui.sense} surge={ui.surge} />}
        <canvas ref={fxCanvas} className="fx" aria-hidden="true" />
        {mode !== "ライブ" && stream && ui.milestone && (
          <ComboBurst key={ui.combo} combo={ui.combo} />
        )}
      </div>
      <div className="k-lyrics">
        <h1 key={i} className="lyric">
          {i < 0 ? (
            <span className="count">{Math.ceil(4 - pos)}</span>
          ) : line ? (
            <>
              <span className="sung">{line.slice(0, sung)}</span>
              {line.slice(sung)}
            </>
          ) : (
            "♪"
          )}
        </h1>
        <p className="next">{s.lines[i + 1]}</p>
      </div>
      <div className={"k-bottom" + (dim && !paused && !settings ? " dim" : "")}>
        <div className="row k-seek">
          <small>{clock(pos)}</small>
          <input
            type="range"
            min="0"
            max={s.end}
            step=".1"
            value={pos}
            aria-label="再生位置"
            onChange={(e) => ui.seek(+e.target.value)}
          />
          <small>−{clock(s.end - pos)}</small>
        </div>
        <div
          className={
            "row controls" + (dim && !paused && !settings ? " dim" : "")
          }
        >
          <button onClick={() => show(!settings)} aria-label="設定">
            <SlidersHorizontal />
          </button>
          <button onClick={() => ui.seek(pos - (5 * s.bpm * speed) / 60)}>
            <RotateCcw />5
          </button>
          <button className="primary" onClick={ui.toggle}>
            {paused ? <Play /> : <Pause />}
          </button>
          <button onClick={() => ui.seek(pos + (5 * s.bpm * speed) / 60)}>
            5<RotateCw />
          </button>
          <button
            onClick={ui.repeat}
            style={{ color: loop != null ? "gold" : "white" }}
          >
            <Repeat />
          </button>
          <button onClick={ui.stop}>
            <Square />
            終了
          </button>
        </div>
      </div>
      {settings && (
        <section className="panel">
          {[
            ["キー", key, -8, 8, 1],
            ["テンポ", speed, 0.6, 1.4, 0.05],
            ["伴奏", ui.back, 0, 1, 0.05],
            ["ガイド", ui.guide, 0, 1, 0.05],
            ["許容 ¢", ui.tolerance, 20, 100, 5],
          ].map(([l, v, min, max, step], j) => (
            <label key={l}>
              {l} {v}
              <input
                type="range"
                {...{ min, max, step, value: v }}
                onChange={(e) => change(j, +e.target.value)}
              />
            </label>
          ))}
          <button onClick={() => ui.seek(0)}>最初へ</button>
          <button onClick={() => ui.seek(s.chorus ?? 52)}>サビ</button>
          <button onClick={() => change(5)}>背景切替</button>
          <button onClick={() => change(6)}>バー: {ui.scrolling ? "流れる" : "1画面ずつ"}</button>
          {document.fullscreenEnabled && (
            <button
              onClick={() =>
                document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen()
              }
            >
              <Maximize size={16} /> 全画面
            </button>
          )}
          <button onClick={() => show(false)}>閉じる</button>
        </section>
      )}
    </div>
  );
}
