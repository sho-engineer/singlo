// 結果画面: いちばん心地よかったところの聴き返し（端末内）と、AIの聴き手（本人が選んだときだけ送る）
import React, { useEffect, useRef, useState } from "react";
import { Play, Pause, Ear } from "lucide-react";
import { decodeVoice, cutWav } from "../wav";
import { amb } from "./amb";
const SEND = 30, WORD = { again: "また聴きたい", nice: "心地いい", hold: "次が楽しみ" };
export function Listener({ blob, alone, best }) {
  const [clip, setClip] = useState(null), [on, setOn] = useState(false), [ai, setAi] = useState(null), [ok, setOk] = useState(false), [ask, setAsk] = useState(false), [busy, setBusy] = useState(false), [said, setSaid] = useState(null), [msg, setMsg] = useState("");
  const pcm = useRef(), audio = useRef(), alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    let url;
    if (blob && best) decodeVoice(blob).then((x) => {
      if (!alive.current) return;
      pcm.current = x;
      const len = best.to - best.from;
      setClip((url = URL.createObjectURL(cutWav(x, best.end - len - 0.2, len + 0.3))));
      fetch("/api/listen").then((r) => r.json()).then((x) => alive.current && x.enabled === true && setAi(x.provider)).catch(() => {});
    }).catch(() => {});
    return () => { alive.current = false; amb.hold(false); url && URL.revokeObjectURL(url); };
  }, []);
  async function send() {
    setBusy(true); setMsg("");
    try {
      const all = pcm.current.length / 16000, wav = cutWav(pcm.current, Math.max(0, Math.min(all - SEND, best.end - SEND / 2)), SEND);
      const r = await fetch("/api/listen", { method: "POST", headers: { "Content-Type": "application/octet-stream" }, body: wav });
      if (!alive.current) return;
      if (r.status === 429) return setMsg("本日の利用回数の上限に達しました。");
      if (!r.ok) throw Error();
      const x = await r.json();
      x.heard ? setSaid(x) : setMsg("歌声をうまく聴き取れませんでした。");
    } catch { alive.current && setMsg("AIにつながりませんでした。"); } finally { alive.current && setBusy(false); }
  }
  if (!alone) return best ? <p className="fine">伴奏が録音に混ざるため、聴き返しとAIの感想は使えません。イヤホンなら使えます。</p> : null;
  if (!clip) return null;
  return <div className="listener">
    <audio ref={audio} src={clip} onPlay={() => { setOn(true); amb.hold(true); }} onPause={() => { setOn(false); amb.hold(false); }} />
    <button onClick={() => (on ? audio.current.pause() : audio.current.play())}>{on ? <Pause size={18} /> : <Play size={18} />}いちばん心地よかったところ</button>
    {ai && !said && !ask && <button onClick={() => setAsk(true)}><Ear size={18} />AIに聴いてもらう</button>}
    {ask && !said && <div className="asksend"><p>あなたの歌声を最長30秒、{ai} に送ります。このゲームには保存しません。</p>
      <label><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />18歳以上です。歌声の送信に同意します</label>
      <button className="go" disabled={!ok || busy} onClick={send}>{busy ? "聴いています" : "送って聴いてもらう"}</button></div>}
    {msg && <p role="status">{msg}</p>}
    {said && <blockquote role="status"><small>AIの感想　{WORD[said.verdict]}</small><b>「{said.title}」</b><p>{said.loved}</p>{said.wish && <p>{said.wish}</p>}<small>AIによる感想です。勝敗や報酬には影響しません。</small></blockquote>}
  </div>;
}
