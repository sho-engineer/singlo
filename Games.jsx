// ミニゲーム: 音程ゲーム（目標の音を声でキープ）とリズムゲーム（拍に合わせてタップ）。判定は実測（マイク・タップ時刻）
import React, { useEffect, useRef, useState } from "react";
import { yin, hz } from "./sound";
import { microphone } from "./Player";
import { pitchGame, rhythmGame } from "./audio/games.js";
const NAMES = ["ド", "ド♯", "レ", "レ♯", "ミ", "ファ", "ファ♯", "ソ", "ソ♯", "ラ", "ラ♯", "シ"];
export const noteName = (p) => NAMES[((Math.round(p) % 12) + 12) % 12] + (Math.floor(Math.round(p) / 12) - 1);

export function PitchGame({ hold = 2, tolerance = 50, onResult }) {
  const range = JSON.parse(localStorage.vocalRange || "null");
  const pick = () => {
    const lo = Math.ceil(range?.comfortLow ?? 55),
      hi = Math.floor(range?.comfortHigh ?? 67);
    return lo + Math.floor(Math.random() * Math.max(1, hi - lo + 1));
  };
  const [target, setTarget] = useState(pick);
  const [state, setState] = useState({ running: false, now: null, result: null, error: "" });
  const stop = useRef(null);
  useEffect(() => () => stop.current?.(), []);
  async function run() {
    let ctx, stream, timer;
    try {
      ctx = new AudioContext();
      await ctx.resume();
      stream = await microphone();
    } catch {
      ctx?.close();
      return setState((s) => ({ ...s, error: "マイクを使えません（ブラウザの許可を確認してください）" }));
    }
    // お手本の音を1秒鳴らしてから測る
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.frequency.value = hz(target);
    g.gain.setValueAtTime(0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 1);
    const an = ctx.createAnalyser(),
      buf = new Float32Array(2048),
      samples = [],
      t0 = ctx.currentTime + 1,
      total = hold + 4;
    an.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(an);
    const end = () => {
      clearInterval(timer);
      stream.getTracks().forEach((t) => t.stop());
      ctx.close();
      stop.current = null;
    };
    stop.current = () => (end(), setState((s) => ({ ...s, running: false })));
    setState({ running: true, now: null, result: null, error: "" });
    timer = setInterval(() => {
      const t = ctx.currentTime - t0;
      if (t < 0) return;
      an.getFloatTimeDomainData(buf);
      const { pitch } = yin(buf, ctx.sampleRate);
      samples.push({ t, p: Number.isFinite(pitch) ? pitch : NaN });
      setState((s) => ({ ...s, now: Number.isFinite(pitch) ? pitch : null, t }));
      const r = pitchGame(samples, target, { tolerance, hold });
      if (t >= total || (r.measured && r.cleared)) {
        end();
        setState({ running: false, now: null, result: r, error: "" });
        onResult?.(r);
      }
    }, 40);
  }
  let cents = null;
  if (state.now != null) {
    cents = (state.now - target) * 100;
    cents -= 1200 * Math.round(cents / 1200);
  }
  return (
    <div className="minigame">
      <h4>
        音程ゲーム ・ 目標 {noteName(target)}（{hold}秒キープ・±{tolerance}¢）
      </h4>
      <div className="pitch-meter" aria-label="目標とのずれ">
        <i className="zone" style={{ width: (tolerance / 300) * 100 + "%" }} />
        {cents != null && <b style={{ left: 50 + Math.max(-50, Math.min(50, cents / 6)) + "%" }} />}
      </div>
      <p>{state.running ? (cents == null ? "声を出してください…" : (cents > 0 ? "高い " : "低い ") + Math.abs(Math.round(cents)) + "¢") : ""}</p>
      {state.result &&
        (state.result.measured ? (
          <p>
            {state.result.cleared ? "クリア！" : "もう少し"} 最長キープ {state.result.longestHold.toFixed(1)}秒 ・ 平均のずれ {Math.round(state.result.meanError)}¢
          </p>
        ) : (
          <p>{state.result.reason}（測定不能）</p>
        ))}
      <p className="error">{state.error}</p>
      <button className="primary" onClick={() => (state.running ? stop.current?.() : run())}>
        {state.running ? "やめる" : state.result ? "もう一度" : "スタート"}
      </button>{" "}
      {!state.running && <button onClick={() => setTarget(pick())}>別の音</button>}
      {!range && <p className="muted">音域診断をすると、あなたの楽な音域から出題します。</p>}
    </div>
  );
}

export function RhythmGame({ bpm = 100, beats = 8, onResult }) {
  const [state, setState] = useState({ running: false, result: null, beat: -1 });
  const ref = useRef({});
  useEffect(() => () => ref.current.ctx?.close(), []);
  function tap() {
    const r = ref.current;
    if (r.ctx && r.running) r.taps.push(r.ctx.currentTime - r.t0 - (r.ctx.outputLatency || 0));
  }
  useEffect(() => {
    const k = (e) => e.code === "Space" && ref.current.running && (e.preventDefault(), tap());
    addEventListener("keydown", k);
    return () => removeEventListener("keydown", k);
  }, []);
  async function run() {
    const ctx = new AudioContext();
    await ctx.resume();
    const sec = 60 / bpm,
      t0 = ctx.currentTime + 0.3,
      count = 4; // 4拍の予備拍
    for (let i = 0; i < count + beats; i++) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        at = t0 + i * sec;
      o.frequency.value = i < count ? 880 : 1320;
      g.gain.setValueAtTime(0.25, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.06);
      o.connect(g).connect(ctx.destination);
      o.start(at);
      o.stop(at + 0.07);
    }
    ref.current = { ctx, t0, taps: [], running: true };
    setState({ running: true, result: null, beat: -1 });
    const targets = Array.from({ length: beats }, (_, i) => (count + i) * sec);
    const iv = setInterval(() => {
      const t = ctx.currentTime - t0;
      setState((s) => ({ ...s, beat: Math.floor(t / sec) - count }));
      if (t > (count + beats) * sec + 0.3) {
        clearInterval(iv);
        ref.current.running = false;
        // 端末ごとのタップの遅れ（マイク遅延とは別）はここでは補正しない。平均のずれとして表示する
        const r = rhythmGame(targets, ref.current.taps);
        ctx.close();
        ref.current.ctx = null;
        setState({ running: false, result: r, beat: -1 });
        onResult?.(r);
      }
    }, 30);
  }
  return (
    <div className="minigame">
      <h4>
        リズムゲーム ・ {bpm} BPM ・ 予備拍4つのあと、高い音に合わせて{beats}回タップ（スペースキー可）
      </h4>
      <div className="beats">
        {Array.from({ length: beats }, (_, i) => (
          <i key={i} className={state.beat === i ? "on" : state.result ? state.result.judge[i].grade.toLowerCase() : ""} title={state.result?.judge[i].grade}>
            {state.result ? state.result.judge[i].grade[0] : ""}
          </i>
        ))}
      </div>
      {state.result && (
        <p>
          スコア {state.result.score} ・ 平均のずれ {state.result.meanOffsetMs == null ? "—" : (state.result.meanOffsetMs > 0 ? "+" : "") + state.result.meanOffsetMs + "ms"}
          {state.result.extraTaps > 0 && " ・ 余分なタップ " + state.result.extraTaps}
        </p>
      )}
      {state.running ? (
        <button className="primary tap" onPointerDown={tap}>
          タップ
        </button>
      ) : (
        <button className="primary" onClick={run}>
          {state.result ? "もう一度" : "スタート"}
        </button>
      )}
    </div>
  );
}
