// だれもいない部屋: 物語のはじめに、だれにも聴かれずに口ずさむ。点数も勝ち負けもない。録音は残さず、声の高さだけを覚える
import React, { useEffect, useRef, useState } from "react";
import { X, Mic } from "lucide-react";
import { yin } from "../sound";
import { microphone } from "../Player";
import { paint } from "./lane";
import { rangeOf } from "./range";
import { Backdrop, told } from "./ui";

const NEED = 6, LIMIT = 15; // 声が合わせて6秒たまったら終わる。15秒でも終わる
export function Hum({ step, onDone, onExit }) {
  const [state, setState] = useState("ready"), [ui, setUi] = useState({ sec: 0, on: false }), [error, setError] = useState("");
  const run = useRef(null), lane = useRef();
  const stop = () => { const r = run.current; run.current = null; if (!r) return; clearInterval(r.timer); clearTimeout(r.end); r.stream?.getTracks().forEach((t) => t.stop()); r.ctx?.close(); };
  useEffect(() => stop, []);
  const wake = (voice) => { stop(); setState("done"); run.current = { end: setTimeout(() => { run.current = null; onDone(voice); }, 2600) }; };
  async function start() {
    stop();
    const r = (run.current = {});
    setError("");
    try { r.ctx = new AudioContext(); await r.ctx.resume(); r.stream = await microphone(); } catch { stop(); return setError("マイクを使えません。このまま、声を出さずに進めます。"); }
    if (run.current !== r) return r.stream.getTracks().forEach((t) => t.stop());
    const ctx = r.ctx, an = ctx.createAnalyser(), buf = new Float32Array(2048), trace = [], from = ctx.currentTime;
    an.fftSize = 2048;
    ctx.createMediaStreamSource(r.stream).connect(an);
    setUi({ sec: 0, on: false });
    setState("run");
    r.timer = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      const { pitch } = yin(buf, ctx.sampleRate, 0.006), now = ctx.currentTime - from;
      trace.push(Number.isFinite(pitch) ? pitch : NaN);
      paint(lane.current, trace.slice(-130));
      const sec = trace.filter(Number.isFinite).length * 0.04;
      setUi({ sec, on: trace.slice(-8).some(Number.isFinite) });
      if (sec < NEED && now < LIMIT) return;
      if (sec >= 1) return wake(rangeOf(trace));
      stop();
      setState("ready");
      setError("声が、聞こえませんでした。もう少しだけ、マイクの近くで。");
    }, 40);
  }
  return (
    <div className={"rpg humming is-" + state}>
      <Backdrop name={step.bg} />
      <div className="eyes" aria-hidden="true"><i /><i /></div>
      <button className="close" aria-label="表紙へもどる" onClick={() => { stop(); onExit(); }}><X /></button>
      <section>
        {state === "ready" && <><h2>{told("だれも、聴いていない。")}</h2><p>{told("好きな歌を、鼻歌で。歌詞は、いらない。")}</p></>}
        {state === "run" && <><canvas ref={lane} className="lane" role="img" aria-label="自分の声の高さ" /><p className="near" aria-live="polite">{ui.on ? "……そのまま。" : "……"}</p><i className="fill" style={{ "--w": Math.min(1, ui.sec / NEED) }} /></>}
        {state === "done" && <p className="wake" role="status">暗がりで、なにかの目が、灯った。</p>}
        {error && <p className="error" role="alert">{error}</p>}
        {state === "ready" && <div className="acts"><button className="go" onClick={start}><Mic size={20} />口ずさむ</button><button className="quietbtn" onClick={() => wake(null)}>声を出さずに進む</button></div>}
        {state === "ready" && <small>点数はつきません。録音も残しません。</small>}
      </section>
    </div>
  );
}
