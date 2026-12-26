// YouTube の公式プレーヤーと、動画さがし。プレーヤーの上には何も重ねない
import React, { useEffect, useRef, useState } from "react";
import { Search, Video, ExternalLink, Captions } from "lucide-react";
import { videoId } from "../youtube";
import { createPlayer } from "../ytplayer";
import { noTube } from "./tally";
export function YtPane({ id, player, onState, error, onError, onClose }) {
  const box = useRef();
  useEffect(() => {
    let p, gone = false;
    const fail = (m) => { noTube(); onError(m); };
    createPlayer(box.current, id, { onState, onError: fail }).then((x) => { p = x; if (gone) x?.destroy?.(); else player.current = x; }).catch(() => !gone && fail("YouTubeに接続できません。通信を確かめるか、「ほかの音」で歌ってください。"));
    return () => { gone = true; player.current = null; p?.destroy?.(); };
  }, []);
  return (
    <div className="yt-pane">
      <div className="yt-box" ref={box} />
      {error && <p className="error" role="alert">{error}</p>}
      {onClose && <div className="yt-under"><a href={"https://www.youtube.com/watch?v=" + id} target="_blank" rel="noopener">YouTubeで開く<ExternalLink size={14} /></a><button onClick={onClose}>別の動画にする</button></div>}
    </div>
  );
}
// first = 曲名の欄に書いたことば（本人が書いたもの）。検索のはじめの文字にする
const seen = new Map(); // この画面を開いているあいだに探した結果（同じ曲を、二度探しに行かない）
export function Finder({ first = "", onPick }) {
  const [q, setQ] = useState(first), [on, setOn] = useState(false), [busy, setBusy] = useState(false), [list, setList] = useState([]), [msg, setMsg] = useState("");
  const found = useRef(null);
  const code = videoId(q), web = "https://www.youtube.com/results?search_query=" + encodeURIComponent(q + " カラオケ");
  useEffect(() => { fetch("/api/youtube").then((r) => r.json()).then((x) => setOn(x.enabled === true)).catch(() => {}); }, []);
  useEffect(() => { if (list.length) found.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [list]); // 見つかった動画が、欄の下に隠れたままにならないように
  // 曲名が分かっているので、「YouTube」を押したら、もう探しはじめる（探すボタンを押す手間をなくす）
  useEffect(() => { if (on && first.trim() && !code) go(); }, [on]);
  async function go(e) {
    e?.preventDefault();
    if (code) return onPick(code);
    if (!q.trim()) return;
    if (/^https?:/i.test(q.trim())) return setMsg("動画1本の共有リンクを貼り付けてください。");
    if (!on) { window.open(web, "_blank", "noopener,noreferrer"); return setMsg("別のタブで検索しました。動画の共有リンクを、ここに貼り付けてください。"); }
    const key = q.trim(); if (seen.has(key)) return setList(seen.get(key));
    setBusy(true); setMsg(""); setList([]); if (matchMedia("(pointer: coarse)").matches) document.activeElement?.blur(); // スマホの文字入力の板をしまって、結果を見せる
    try {
      const r = await fetch("/api/youtube?q=" + encodeURIComponent(q.trim()));
      if (r.status === 429) { const why = (await r.json().catch(() => ({}))).error; return setMsg(why === "many" ? "続けてたくさん検索しました。少し待つか、YouTubeの共有リンクを貼り付けてください。" : "今日の検索は、いっぱいになりました。YouTubeの共有リンクを貼り付ければ、いつでも歌えます。"); }
      if (!r.ok) throw Error();
      const x = await r.json();
      setList(x); if (x.length) seen.set(key, x);
      if (!x.length) setMsg("再生できる動画が見つかりませんでした。");
    } catch { setMsg("検索できませんでした。YouTubeの共有リンクを貼り付けてください。"); } finally { setBusy(false); }
  }
  return (
    <div className="finder">
      <form onSubmit={go} ref={found}><label htmlFor="ytq">曲名、またはYouTubeの共有リンク</label><div><input id="ytq" type="search" value={q} maxLength={150} onChange={(e) => { setQ(e.target.value); setMsg(""); }} /><button className="go" disabled={busy || !q.trim()}>{code ? <Video size={18} /> : <Search size={18} />}{code ? "開く" : busy ? "検索中" : "検索"}</button></div></form>
      <p className="tip"><Captions size={20} aria-hidden="true" /><span>歌詞つきのカラオケ動画をえらぶと、見ながら歌えます。</span></p>
      {(msg || busy) && <p role="status">{msg || "動画をさがしています"}</p>}
      {!!list.length && <ul>{list.map((v) => <li key={v.id}><button onClick={() => onPick(v.id, v.sec)}><img src={v.image} alt="" /><span>{v.title}<small>{v.channel}・YouTube</small></span></button></li>)}</ul>}
      <p className="fine"><span className="nb">動画を開くとYouTubeに接続し、</span><span className="nb">次の規約とポリシーが適用されます。</span></p>
      <p className="fine ytrules"><a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube利用規約</a><a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Googleプライバシーポリシー</a></p>
    </div>
  );
}
