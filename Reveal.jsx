// 採点結果の発表演出: 素点の数字が1けたずつ落ち、加点が光になって加わり、最終点に回って止まる。
// 効果音はすべて Web Audio で合成（音声ファイルは使わない）。タップで飛ばせる。動きを減らす設定では最初から最終点を出す。
import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Fx, centerIn } from "./fx";
import { SenseGauge } from "./Gauges";
import { Radar5 } from "./Coach";

export function rankOf(total) {
  if (total >= 98) return "LEGEND";
  if (total >= 90) return "EXCELLENT";
  if (total >= 80) return "GREAT";
  if (total >= 70) return "GOOD";
  return "NICE TRY";
}

const muted = () => localStorage.seOff === "1";

function sound() {
  let ctx;
  try {
    ctx = new (globalThis.AudioContext || globalThis.webkitAudioContext)();
    ctx.resume?.();
  } catch {
    return null;
  }
  const out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  function tone(freq, at, len, { type = "triangle", vol = 0.18 } = {}) {
    const o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, at + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    o.connect(g).connect(out);
    o.start(at);
    o.stop(at + len + 0.05);
  }
  function hiss(at, len, { freq = 3000, type = "bandpass", vol = 0.25 } = {}) {
    const s = ctx.createBufferSource(),
      f = ctx.createBiquadFilter(),
      g = ctx.createGain();
    s.buffer = noise;
    f.type = type;
    f.frequency.value = freq;
    g.gain.setValueAtTime(vol, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    s.connect(f).connect(g).connect(out);
    s.start(at);
    s.stop(at + len + 0.05);
  }
  const midi = (n) => 440 * 2 ** ((n - 69) / 12);
  return {
    // ドラムロールの1打（進むほど音が高く大きく）
    tick(progress) {
      const t = ctx.currentTime;
      hiss(t, 0.05, {
        freq: 1800 + progress * 2200,
        vol: 0.12 + progress * 0.12,
      });
      tone(500 + progress * 700, t, 0.04, { type: "square", vol: 0.025 });
    },
    // 加点の光が飛ぶ「シュワッ」
    fly() {
      const t = ctx.currentTime;
      [2200, 3200, 4600].forEach((f, i) => hiss(t + i * 0.16, 0.4, { freq: f, vol: 0.12 }));
      [76, 81, 84, 88, 93].forEach((n, i) => tone(midi(n), t + 0.1 + i * 0.12, 0.4, { type: "sine", vol: 0.07 }));
    },
    // 点数が止まった瞬間
    land(total, best) {
      const t = ctx.currentTime + 0.02;
      hiss(t, 0.18, { freq: 180, type: "lowpass", vol: 0.9 }); // ドン
      tone(65, t, 0.35, { type: "sine", vol: 0.5 });
      if (total >= 70)
        hiss(t, 1.4, { freq: 6000, type: "highpass", vol: 0.22 }); // シンバル
      const chord =
        total >= 90
          ? [72, 76, 79, 84, 88, 91]
          : total >= 80
            ? [72, 76, 79, 84]
            : total >= 70
              ? [67, 72, 76]
              : [64, 67];
      chord.forEach((n, i) =>
        tone(midi(n), t + 0.06 + i * 0.07, 1.1, { vol: 0.14 }),
      );
      if (total >= 90)
        [96, 100, 103, 108].forEach((n, i) =>
          tone(midi(n), t + 0.55 + i * 0.06, 0.5, { type: "sine", vol: 0.06 }),
        );
      if (best)
        [79, 84, 88, 91, 96].forEach((n, i) =>
          tone(midi(n), t + 0.9 + i * 0.09, 0.6, { type: "square", vol: 0.04 }),
        );
    },
    close: () => setTimeout(() => ctx.close?.(), 3000),
  };
}

// 点数の1けたずつ。落ちてくる金色の立体数字
function Digits({ value, unit, flip }) {
  const text = value.toFixed(3),
    dot = text.indexOf(".");
  return (
    <div className={"reveal-num" + (flip ? " flip" : "")} aria-hidden="true">
      {[...text].map((c, i) => (
        <span key={(flip ? "f" : "d") + i} className={"dg" + (i >= dot ? " sm" : "")} data-d={c} style={{ "--i": i }}>
          <b>{c}</b>
        </span>
      ))}
      <small>{unit}</small>
    </div>
  );
}
const DROP = 170; // 1けたの間隔（ms）

// 順番: 素点の数字が落ちてくる → レーダーと感性メーターが伸びる → 加点が光になって飛び込む → 数字が回って最終点になる
// axes: [名前, 0〜1] の一覧。prev は前回の値。sense は 0〜100、測れなかったときは null、項目自体がない古い記録は undefined
export function Reveal({ total, base = total, bonus = 0, children, best, axes, prev, sense, scroll, unit = "点" }) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches,
    adds = bonus >= 0.0005 && total - base >= 0.0005;
  const [phase, setPhase] = useState(reduce ? "landed" : "drop"), // drop → grow → fly → landed
    [off, setOff] = useState(muted),
    skip = useRef(() => {}),
    stage = useRef(),
    light = useRef();
  const landed = phase === "landed",
    record = best != null && total > best;
  useEffect(() => {
    if (scroll) stage.current?.scrollIntoView({ block: "center" });
    const se = muted() ? null : sound();
    if (reduce) {
      se?.land(total, record);
      se?.close();
      return;
    }
    const fx = new Fx(light.current),
      timers = [];
    let raf,
      done = false;
    const later = (ms, f) => timers.push(setTimeout(f, ms)),
      spot = (sel, at) => centerIn(light.current, stage.current?.querySelector(sel), at);
    const loop = (now) => {
      fx.frame(now);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    const finish = () => {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      setPhase("landed");
      se?.land(total, record);
      se?.close();
      for (const at of [0.15, 0.4, 0.65, 0.9]) {
        const p = spot(".reveal-num", at);
        if (p) fx.burst(p.x, p.y, total >= 90 ? "rainbow" : at < 0.5 ? "#ffd83a" : "#7fe9ff", total >= 80 ? 24 : 12, 150);
      }
    };
    skip.current = finish;
    const n = base.toFixed(3).length;
    for (let i = 0; i < n; i++) later(280 + i * DROP, () => se?.tick(i / n));
    const grown = 280 + n * DROP + 150;
    later(grown, () => setPhase("grow"));
    if (!adds) later(grown + 1000, finish);
    else {
      later(grown + 950, () => {
        setPhase("fly");
        se?.fly();
        const from = spot(".sense i", 0.5) || spot(".radar5") || { x: 0, y: light.current.clientHeight },
          to = spot(".reveal-bonus");
        if (to) fx.ribbon({ ...from, spread: 30 }, to, "#ff7be0", () => fx.burst(to.x, to.y, "#ff7be0", 22, 110));
      });
      later(grown + 1900, finish);
    }
    return () => {
      done = true;
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      se?.close();
    };
  }, [total]);
  const toggle = (e) => {
    e.stopPropagation();
    localStorage.seOff = off ? "0" : "1";
    setOff(!off);
  };
  return (
    <div
      className={"reveal " + phase + (total >= 90 ? " high" : "")}
      onClick={() => skip.current()}
    >
      <button
        className="reveal-mute"
        onClick={toggle}
        aria-label={off ? "効果音をオンにする" : "効果音をオフにする"}
        title={off ? "効果音オフ" : "効果音オン"}
      >
        {off ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
      <div className={"reveal-stage" + (axes ? " with-radar" : "")} ref={stage}>
        <div className="reveal-score">
          <p className="sr-only" aria-live="polite">{landed ? total.toFixed(3) + unit : ""}</p>
          <Digits key={landed && adds ? "total" : "base"} value={landed ? total : base} unit={unit} flip={landed && adds} />
          {adds && (
            <div className="reveal-bonus">
              テクニック加点 <b>+{bonus.toFixed(3)}</b>
            </div>
          )}
          {/* 高さが途中で変わらないよう、場所は最初から取っておく */}
          <div className="reveal-rank">{landed && <span>{rankOf(total)}</span>}</div>
          {best != null && (
            <div className="reveal-prev">
              これまでの最高 <b>{best.toFixed(3)}</b>
            </div>
          )}
          {landed && record && <div className="reveal-best">自己ベスト更新！</div>}
        </div>
        {(axes || sense !== undefined) && (
          <div className="reveal-side">
            {axes && <Radar5 items={axes} prev={prev} />}
            {axes && prev && <small className="reveal-legend">ピンクは前回</small>}
            {sense !== undefined && <SenseGauge value={phase === "drop" || sense == null ? null : sense / 100} surge={phase === "fly"} />}
            {sense === null && <small className="reveal-legend">感性は測定不能（声の長さか、周りの雑音のため）</small>}
          </div>
        )}
        <canvas ref={light} className="fx" aria-hidden="true" />
      </div>
      <div className="reveal-after">{children}</div>
    </div>
  );
}
