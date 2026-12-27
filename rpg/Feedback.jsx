// ご意見箱（送る画面）と、運営が読む画面（/office/）
import React, { useEffect, useState } from "react";
import { Send } from "lucide-react";
import { Room } from "./Places";
import { STEPS } from "./story";
import { POLL } from "./poll";
import { Bars, num, pct } from "./tables";
export const KIND = { good: "よかった", bug: "不具合", wish: "要望" }, KIND_ALL = { ...KIND, ask: "質問" };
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
    <Room bg="shop" title="ご意見箱" onBack={onBack} backLabel="戻る">
      {on === false ? <p>いまは受け付けていません。</p> : state === "done" ? <><p role="status"><b>送信しました。<span className="nb">ありがとうございます。</span></b></p><div className="acts"><button onClick={() => setState("")}>もう一通書く</button></div></> :
        <form className="opinion" onSubmit={send}>
          <div className="levels" role="group" aria-label="種類">{Object.entries(KIND).map(([k, n]) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{n}</button>)}</div>
          <label>内容<textarea value={text} maxLength={1000} rows={6} required onChange={(e) => setText(e.target.value)} /></label>
          <p className="fine"><span className="nb">匿名で送信されます。</span>いま遊んでいる場面の情報も<wbr /><span className="nb">一緒に送ります。</span><span className="nb">名前や連絡先は書かないでください。</span></p>
          {state === "many" && <p className="error" role="alert">送信回数の上限に達しました。しばらくしてから、もう一度お試しください。</p>}
          {state === "fail" && <p className="error" role="alert">送信できませんでした。入力した内容は残っています。</p>}
          <div className="acts"><button className="go" disabled={!on || !text.trim() || state === "busy"}><Send size={18} />送信する</button></div>
        </form>}
    </Room>
  );
}
const WHERE = { zero: "第0話サイト", privacy: "規約のページ" }, LANG = { ja: "日本語", en: "英語", zh: "中国語", tl: "タガログ語", th: "タイ語", ms: "マレー語" };
const where = (id) => { const s = STEPS.find((s) => s.id === id); return WHERE[id] || (s ? `第${s.ep}話　${s.name}` : "ゲーム"); };
// 届いた声（運営の部屋の中。rpg/Office.jsx）
// 第1話のあとのアンケート。答えの割合と、ひとこと
function Polls({ list }) {
  const said = list.filter((x) => x.text), n = list.length;
  return <section className="polls"><h2>第1話のアンケート　{num(n)}件</h2>{n ? <><div className="two">{POLL.map(([id, q, c], i) => <Bars key={id} title={q} of={n} rows={c.map((t, k) => { const m = list.filter((x) => x.pick[i] === k).length; return [t, m, pct(m, n)]; })} />)}</div>
    {said.length > 0 && <ul className="mails">{said.map((x, i) => <li key={x.at + "-" + i}><small>{new Date(x.at).toLocaleString("ja-JP")}　{x.pick.map((k, j) => POLL[j][2][k]).join("・")}</small><p>{x.text}</p></li>)}</ul>}</> : <p>まだ届いていません。</p>}<p className="sub">第2話を開くために答えた人の声です。第1話の途中でやめた人は入っていません。</p></section>;
}
export function Inbox({ box }) {
  const [list, setList] = useState(box.items), [msg, setMsg] = useState(""), words = box.words;
  useEffect(() => setList(box.items), [box]);
  async function reply(e, x) {
    e.preventDefault(); const text = e.target.elements.text.value.trim(); if (!text) return;
    const r = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json", "x-office": "1" }, body: JSON.stringify({ reply: x.id, text }) }).catch(() => null);
    if (r?.ok) setList((l) => l.map((y) => (y.id === x.id ? { ...y, reply: text } : y))); setMsg(r?.ok ? "返事を届けました。" : "返事を送れませんでした。");
  }
  return <>{msg && <p role="status">{msg}</p>}<Polls list={box.polls} /><h2>感想・質問</h2>{list.length ? <ul className="mails">{list.map((x, i) => <li key={x.id || x.at + "-" + i}><small>{KIND_ALL[x.kind]}　{new Date(x.at).toLocaleString("ja-JP")}　{where(x.step)}　{LANG[x.lang] || x.lang}</small><p>{x.text}</p>{x.id && <form onSubmit={(e) => reply(e, x)}><label>返事<textarea name="text" rows={2} maxLength={1000} defaultValue={x.reply} /></label><button>返事を届ける</button></form>}</li>)}</ul> : <p>まだ届いていません。</p>}
    {words.length > 0 && <><h2>ことばの赤ペン（第0話）</h2><ul className="mails">{words.map((x, i) => <li key={i}><small>{LANG[x.lang] || x.lang}　{new Date(x.at).toLocaleString("ja-JP")}　自然 {x.ok.length}件</small>{x.fix.map((f, k) => <p key={k}><small>{f.key}</small><br /><del>{f.was}</del><br />{f.text}</p>)}</li>)}</ul></>}</>;
}
