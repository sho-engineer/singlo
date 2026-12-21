// 採点結果の発表演出: 点数をドラムロールの音とともに数え上げ、止まったら大きく光らせて効果音を鳴らす。
// 効果音はすべて Web Audio で合成（音声ファイルは使わない）。タップで飛ばせる。動きを減らす設定では数え上げない。
import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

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

export function Reveal({ total, children, best, unit = "点" }) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [shown, setShown] = useState(reduce ? total : 0),
    [landed, setLanded] = useState(reduce),
    [off, setOff] = useState(muted),
    skip = useRef(() => {});
  const record = best != null && total > best;
  useEffect(() => {
    const se = muted() ? null : sound();
    if (reduce) {
      se?.land(total, record);
      se?.close();
      return;
    }
    // 高得点ほど長く引っぱる。最後の2割はゆっくり止まる
    const dur = 1700 + Math.min(1300, total * 12);
    let start = performance.now(),
      raf,
      lastTick = 0,
      done = false;
    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      setShown(total);
      setLanded(true);
      se?.land(total, record);
      se?.close();
    };
    skip.current = finish;
    const step = (now) => {
      const k = Math.min(1, (now - start) / dur);
      const eased = 1 - (1 - k) ** 3;
      setShown(total * eased);
      // 打つ間隔は最初は細かく、止まる直前はまばら
      if (now - lastTick > 45 + k * k * 160) {
        lastTick = now;
        se?.tick(k);
      }
      if (k < 1) raf = requestAnimationFrame(step);
      else finish();
    };
    raf = requestAnimationFrame(step);
    return () => {
      done = true;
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
      className={
        "reveal" + (landed ? " landed" : "") + (total >= 90 ? " high" : "")
      }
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
      <div className="reveal-stage" aria-live="polite">
        {landed && (
          <div className="reveal-burst" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <i
                key={i}
                style={{
                  "--a": i * (360 / 14) + "deg",
                  "--d": (i % 3) * 0.04 + "s",
                }}
              />
            ))}
          </div>
        )}
        <div className="reveal-num" aria-label={total.toFixed(3) + unit}>
          {shown.toFixed(3)}
          <small>{unit}</small>
        </div>
        {landed && <div className="reveal-rank">{rankOf(total)}</div>}
        {landed && record && (
          <div className="reveal-best">自己ベスト更新！</div>
        )}
      </div>
      <div className="reveal-after">{children}</div>
    </div>
  );
}
