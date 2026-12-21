import { pitchBoard } from "./pitch";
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
} from "lucide-react";
import { set } from "idb-keyval";
import { yin, score, arrange } from "./sound";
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
const STAR = "M12 0C13 8 16 11 24 12C16 13 13 16 12 24C11 16 8 13 0 12C8 11 11 8 12 0Z";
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
function ComboBurst({ combo }) {
  return (
    <div className="combo-burst" role="status" aria-label={combo + "コンボ"}>
      {SPARKS.map((a, i) => (
        <i key={"s" + i} className="spark" style={{ "--a": a + "deg", "--d": i * 0.02 + "s" }} />
      ))}
      {BITS.map(([x, y, size, c, d], i) => (
        <svg
          key={i}
          viewBox="0 0 24 24"
          className={"twinkle " + c}
          style={{ left: x + "%", top: y + "%", width: size, height: size, animationDelay: d + "s" }}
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
        part != null ? 4 + 8 * part : mode === "サビ" ? (s.chorus ?? 52) : 0,
      key = run.key,
      speed = part != null ? 0.85 : (run.tempo ?? 1),
      back = mode === "アカペラ" ? 0 : 0.7,
      guide = mode === "アカペラ" ? 0 : 0.5,
      loop = part != null ? pos : null,
      paused = false,
      practice = pos > 0 || speed !== 1,
      frames = [],
      hits = new Map(),
      lastNote = null,
      matched = 0,
      counted = 0,
      flash = 0,
      combo = 0,
      best = 0,
      hp = 100,
      judgment = "",
      last = -1,
      engine,
      raf,
      rec,
      chunks = [],
      done = false,
      meter = 0,
      plain = false,
      tolerance = 50;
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
      if ([5, 10, 20, 30, 50].includes(combo)) flash = ctx.currentTime + 1.2;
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
    }
    start(pos);
    function seek(b) {
      practice = true;
      start(b);
    }
    function close() {
      cancelAnimationFrame(raf);
      stream?.getTracks().forEach((t) => t.stop());
      ctx.close();
    }
    async function stop() {
      if (done) return;
      completeNote();
      done = true;
      let id = Date.now(),
        result = {
          ...score(frames, s),
          id,
          sid: s.id,
          key,
          speed,
          best,
          mode,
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
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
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
      if (!["ブラインド", "ライブ"].includes(mode))
        pitchBoard(canvas.current, s, pos, hits, plain || reduce.matches);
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
        milestone: flash > ctx.currentTime && combo > 0,
        combo,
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
              ? Math.max(4, 4 + 8 * Math.floor((pos - 4) / 8))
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
    i = Math.floor((pos - 4) / 8),
    clock = (b) => {
      let v = Math.floor((b * 60) / s.bpm / speed);
      return Math.floor(v / 60) + ":" + String(v % 60).padStart(2, "0");
    };
  return (
    <div
      className="stage"
      onPointerDown={wake}
      onKeyDown={wake}
      style={{
        backgroundImage: plain
          ? "none"
          : "linear-gradient(#101122c9,#101122f5),url(" + s.cover + ")",
      }}
    >
      <div className="row">
        <b>
          {s.title} ・ {s.artist}
        </b>
        <span style={{ flex: 1 }} />
        Key {key}
        {stream ? <Mic /> : <MicOff />}
        {record && "🔴 REC"}
        {document.fullscreenEnabled && (
          <button
            onClick={() =>
              document.fullscreenElement
                ? document.exitFullscreen()
                : document.documentElement.requestFullscreen()
            }
          >
            <Maximize />
          </button>
        )}
      </div>
      <div className="row">
        {clock(pos)}
        <input
          type="range"
          min="0"
          max={s.end}
          step=".1"
          value={pos}
          onChange={(e) => ui.seek(+e.target.value)}
        />
        −{clock(s.end - pos)}
      </div>
      <div className="lane">
        <canvas ref={canvas} />
        {mode !== "ライブ" && stream && ui.milestone && (
          <ComboBurst key={ui.combo} combo={ui.combo} />
        )}
      </div>
      <div>
        {mode !== "ライブ" && stream && (
          <>
            {ui.judgment}
            　
            {mode === "サバイバル"
              ? "HP " + Math.ceil(ui.hp)
              : ui.combo + " COMBO"}{" "}
            <meter value={ui.meter || 0} />
            {ui.meter > 0.97 && "入力過大"}
          </>
        )}
      </div>
      <div>
        <h1
          key={i}
          className="lyric"
          style={{
            backgroundImage:
              "linear-gradient(90deg,#ffda65 " +
              ((pos - 4) % 8) * 12.5 +
              "%,white 0)",
          }}
        >
          {s.lines[i] || (i < 0 ? Math.ceil(4 - pos) : "♪")}
        </h1>
        {s.lines[i + 1]}
      </div>
      <div
        className={"row controls" + (dim && !paused && !settings ? " dim" : "")}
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
          <button onClick={() => show(false)}>閉じる</button>
        </section>
      )}
    </div>
  );
}
