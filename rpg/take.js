// 稽古の1回ぶん: お手本 → 3つ数える → 自分の番 → 実測で合否。稽古と審査で、同じ物を使う
import { useEffect, useRef, useState } from "react";
import { hz } from "../sound";
import { microphone } from "../Player";
import { detect } from "../technique";
import { TECH_COLOR } from "../fx";
import { noMic } from "./tally";
import { micWhy } from "./mic";
import { Ear } from "./ear";
import { judge, listenSec, modelAt, modelSec, TOLERANCE } from "./core";
import { LEFT, useAway } from "./Rest";
import { fetchMaster, openMaster, teach } from "./master";

// l = 稽古、level = 段（0〜2）、base = お手本の基準の音、onDone = 判定が出たとき、shown = 線の図が見えているか
export function useTake({ l, level, base, onDone, shown = true }) {
  const [state, setState] = useState("idle"), // idle / model / count / sing
    [count, setCount] = useState(0),
    [res, setRes] = useState(null),
    [error, setError] = useState("");
  const canvas = useRef(), stop = useRef(() => {});
  const data = useRef({ samples: [], t: null });
  useEffect(() => () => stop.current(), []);
  useEffect(() => { fetchMaster(base); }, [base]);
  const halt = () => { stop.current(); setError(LEFT); }; useAway(() => state !== "idle" && halt());
  useEffect(() => { data.current = { samples: [], t: null }; setRes(null); paint(); }, [l, level, base, shown]);
  useEffect(() => { const f = () => paint(); addEventListener("resize", f); return () => removeEventListener("resize", f); });

  function paint() {
    const c = canvas.current;
    if (!c) return;
    const s = Math.min(2, devicePixelRatio || 1), w = c.clientWidth, h = c.clientHeight, g = c.getContext("2d"), dur = listenSec(l, level), { samples, t } = data.current;
    c.width = w * s;
    c.height = h * s;
    g.scale(s, s);
    // 技の稽古は自分の高さでよいので、自分の声の真ん中を基準にする
    const heard = samples.filter((x) => Number.isFinite(x.p)).map((x) => x.p).sort((a, b) => a - b),
      mid = l.need && heard.length > 6 ? heard[heard.length >> 1] : base,
      lo = l.notes ? Math.min(...l.notes.map((n) => n[2])) - 3 : -4.5, hi = l.notes ? Math.max(...l.notes.map((n) => n[2])) + 3 : 3.5,
      x = (v) => 12 + (v / dur) * (w - 24), y = (p) => h - 12 - ((p - lo) / (hi - lo)) * (h - 24);
    g.strokeStyle = "rgba(255,255,255,.09)";
    g.lineWidth = 1;
    for (let p = Math.ceil(lo); p <= hi; p++) { g.beginPath(); g.moveTo(12, y(p)); g.lineTo(w - 12, y(p)); g.stroke(); }
    const tol = TOLERANCE[level] / 100, color = TECH_COLOR[l.id] || "#5de8c4";
    // お手本の形
    if (l.notes || l.hold) {
      for (const [a, len, p] of l.notes || [[0, l.hold[level], 0]]) {
        g.fillStyle = "rgba(170,150,255,.2)";
        g.beginPath();
        g.roundRect(x(a) + 1, y(p + tol), x(a + len) - x(a) - 3, y(p - tol) - y(p + tol), 8);
        g.fill();
        g.fillStyle = "#b9a9ff";
        g.fillRect(x(a) + 6, y(p) - 1, Math.max(2, x(a + len) - x(a) - 13), 2);
      }
    } else {
      g.strokeStyle = "rgba(190,175,255,.55)";
      g.lineWidth = 9;
      g.lineCap = g.lineJoin = "round";
      let on = false;
      g.beginPath();
      for (let v = 0; v < modelSec(l); v += 0.015) { const p = modelAt(l, v); if (!Number.isFinite(p)) { on = false; continue; } on ? g.lineTo(x(v), y(p)) : g.moveTo(x(v), y(p)); on = true; }
      g.stroke();
    }
    // 自分の声
    const good = (sm) => { const q = l.notes ? l.notes.find(([a, len]) => sm.t >= a && sm.t < a + len)?.[2] : 0; return q != null && Math.abs(rel(sm.p) - q) <= tol; };
    const rel = (p) => { let v = p - mid; const target = l.notes ? (lo + hi) / 2 : 0; return l.need ? v : v - 12 * Math.round((v - target) / 12); };
    g.lineWidth = 4;
    g.lineCap = "round";
    for (let k = 1; k < samples.length; k++) {
      const a = samples[k - 1], b = samples[k];
      if (!Number.isFinite(a.p) || !Number.isFinite(b.p) || b.t - a.t > 0.2 || Math.abs(rel(a.p) - rel(b.p)) > 5) continue;
      g.strokeStyle = l.need ? "#fff" : good(b) ? "#ffd84a" : "#ff8d6b";
      g.beginPath();
      g.moveTo(x(a.t), y(Math.max(lo, Math.min(hi, rel(a.p)))));
      g.lineTo(x(b.t), y(Math.max(lo, Math.min(hi, rel(b.p)))));
      g.stroke();
    }
    if (l.need) for (const e of detect(samples).filter((q) => q.type === l.id)) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x(e.t), 16, 6, 0, 7);
      g.fill();
      if (e.dur) g.fillRect(x(e.t), 14, x(e.t + e.dur) - x(e.t), 4);
    }
    if (t != null) { g.fillStyle = "#fff"; g.fillRect(x(Math.min(dur, t)) - 1, 8, 2, h - 16); }
  }

  // お手本: 歌声で聴かせる。声のファイルが届いていないときだけ、音で鳴らす
  function model(ctx, at, voice) {
    if (voice) { teach(ctx, ctx.destination, voice, l.id, { at, len: modelSec(l, level) }); return modelSec(l, level); }
    const o = ctx.createOscillator(), g = ctx.createGain(), end = modelSec(l, level);
    o.type = "triangle";
    g.gain.setValueAtTime(0, at);
    for (let t = 0; t < end; t += 0.012) {
      const p = modelAt(l, t, level);
      if (Number.isFinite(p)) o.frequency.setValueAtTime(hz(base + p), at + t);
      g.gain.setTargetAtTime(Number.isFinite(p) ? 0.3 : 0, at + t, 0.012);
    }
    g.gain.setTargetAtTime(0, at + end, 0.02);
    o.connect(g).connect(ctx.destination);
    o.start(at);
    o.stop(at + end + 0.2);
    return end;
  }
  async function start(withMic) {
    stop.current();
    setRes(null);
    setError("");
    data.current = { samples: [], t: 0 };
    let ctx, stream, timer, voice, dead = false;
    const end = () => { dead = true; clearInterval(timer); stream?.getTracks().forEach((t) => t.stop()); if (ctx?.state !== "closed") ctx?.close(); stop.current = () => {}; };
    stop.current = () => { end(); setState("idle"); };
    try {
      ctx = new AudioContext();
      await ctx.resume();
      if (withMic) stream = await microphone();
      voice = await Promise.race([openMaster(ctx, base), new Promise((r) => setTimeout(r, 2500))]);
    } catch (e) {
      end();
      setState("idle");
      noMic(); return setError(micWhy(e));
    }
    if (dead) return stream?.getTracks().forEach((t) => t.stop());
    if (document.hidden) return halt();
    // お手本 → 3つ数える → 自分の番（この間は何も鳴らさないので、スピーカーの音は入らない）
    const m = ctx.currentTime + 0.1, len = model(ctx, m, voice), t0 = m + len + 0.3, sing0 = t0 + 1.8, total = listenSec(l, level);
    setState("model");
    let ear, phase = "model";
    if (withMic) ear = new Ear(ctx, stream);
    const { samples } = data.current;
    timer = setInterval(() => {
      const now = ctx.currentTime;
      if (now < t0) { data.current.t = Math.max(0, now - m); return paint(); }
      if (!withMic) { data.current.t = null; end(); paint(); return setState("idle"); }
      if (now < sing0) { data.current.t = 0; ear.skip(); if (phase !== "count") setState((phase = "count")); setCount(Math.ceil((sing0 - now) / 0.6)); return paint(); }
      if (phase !== "sing") setState((phase = "sing"));
      const t = now - sing0;
      for (const s of ear.read()) samples.push({ t: Math.max(0, s.t - sing0), p: s.pitch });
      data.current.t = t;
      paint();
      if (t < total) return;
      end();
      data.current.t = null;
      paint();
      const r = judge(l, level, samples, base);
      setRes(r);
      setState("idle");
      onDone(r);
    }, 40);
  }
  return { canvas, state, count, res, error, busy: state !== "idle", start, stop: () => stop.current(), clear: () => setRes(null) };
}
