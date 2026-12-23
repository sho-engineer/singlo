// ご意見箱（送る画面）と、運営が読む画面（/#feedback）
import React, { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { Room } from "./Places";
export const KIND = { good: "よかった", bug: "おかしい", wish: "ほしい" }, KIND_ALL = { ...KIND, ask: "質問" };
export function Feedback({ step, onBack }) {
  const [kind, setKind] = useState("good"), [text, setText] = useState(""), [on, setOn] = useState(null), [state, setState] = useState("");
  useEffect(() => { fetch("/api/feedback").then((r) => r.json()).then((x) => setOn(x.enabled === true)).catch(() => setOn(false)); }, []);
  async function send(e) {
    e.preventDefault();
    setState("busy");
    try {
      const r = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, text, step, lang: document.documentElement.lang }) });
      setState(r.ok ? "done" : r.status === 429 ? "many" : "fail");
      if (r.ok) setText("");
    } catch { setState("fail"); }
  }
  return (
    <Room bg="shop" title="ご意見箱" onBack={onBack} backLabel="もどる">
      {on === false ? <p>いまは受け付けていません。</p> : state === "done" ? <><p role="status"><b>届きました。ありがとう。</b></p><div className="acts"><button onClick={() => setState("")}>もう一通書く</button></div></> :
        <form className="opinion" onSubmit={send}>
          <div className="levels" role="group" aria-label="種類">{Object.entries(KIND).map(([k, n]) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{n}</button>)}</div>
          <label>内容<textarea value={text} maxLength={1000} rows={6} required onChange={(e) => setText(e.target.value)} /></label>
          <p className="fine">匿名で届きます。いま遊んでいる場面も一緒に送ります。名前や連絡先は書かないでください。</p>
          {state === "many" && <p className="error" role="alert">少し時間をおいてから、送ってください。</p>}
          {state === "fail" && <p className="error" role="alert">送れませんでした。文章は残っています。</p>}
          <div className="acts"><button className="go" disabled={!on || !text.trim() || state === "busy"}><Send size={18} />送る</button></div>
        </form>}
    </Room>
  );
}
// 鍵はこの画面を閉じると消える（どこにも保存しない）
export function FeedbackBox({ onBack }) {
  const [key, setKey] = useState(""), [list, setList] = useState(null), [msg, setMsg] = useState(""), [words, setWords] = useState([]);
  async function reply(e, x) {
    e.preventDefault(); const text = e.target.elements.text.value.trim(); if (!text) return;
    const r = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify({ reply: x.id, text }) }).catch(() => null);
    if (r?.ok) setList((l) => l.map((y) => (y.id === x.id ? { ...y, reply: text } : y))); setMsg(r?.ok ? "返事を届けました。" : "返事を送れませんでした。");
  }
  async function open(e) {
    e.preventDefault();
    setMsg("");
    try {
      const r = await fetch("/api/feedback", { headers: { Authorization: "Bearer " + key } });
      if (!r.ok) return setMsg({ 401: "鍵がちがいます。", 429: "しばらくしてから試してください。" }[r.status] || "FEEDBACK_KEY（16文字以上）か保存先が設定されていません。");
      const d = await r.json(); setList(d.items); setWords(d.words || []);
    } catch { setMsg("つながりませんでした。"); }
  }
  return (
    <Room bg="room" title="届いた意見" onBack={onBack} backLabel="もどる">
      {!list ? <form className="opinion" onSubmit={open}><label>運営の鍵<input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} /></label>{msg && <p className="error" role="alert">{msg}</p>}<div className="acts"><button className="go" disabled={!key}>ひらく</button></div></form> :
        <>{msg && <p role="status">{msg}</p>}{list.length ? <ul className="mails">{list.map((x, i) => <li key={i}><small>{KIND_ALL[x.kind]}　{new Date(x.at).toLocaleString("ja-JP")}　{x.step} {x.lang}</small><p>{x.text}</p>{x.id && <form className="opinion" onSubmit={(e) => reply(e, x)}><label>返事<textarea name="text" rows={2} maxLength={1000} defaultValue={x.reply} /></label><div className="acts"><button className="go">返事を届ける</button></div></form>}</li>)}</ul> : <p>まだ届いていません。</p>}{words.length > 0 && <><h2>ことばの赤ペン（第0話）</h2><ul className="mails">{words.map((x, i) => <li key={i}><small>{x.lang}　{new Date(x.at).toLocaleString("ja-JP")}　自然 {x.ok.length}件</small>{x.fix.map((f, k) => <p key={k}><small>{f.key}</small><br /><del>{f.was}</del><br />{f.text}</p>)}</li>)}</ul></>}</>}
    </Room>
  );
}
