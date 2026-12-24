// YouTube の公式プレーヤーと、動画さがし。プレーヤーの上には何も重ねない
import React, { useEffect, useRef, useState } from "react";
import { Search, Video, ExternalLink, Captions } from "lucide-react";
import { videoId } from "../youtube";
import { createPlayer } from "../ytplayer";
export function YtPane({ id, player, onState, error, onError, onClose }) {
  const box = useRef();
  useEffect(() => {
    let p, gone = false;
    createPlayer(box.current, id, { onState, onError }).then((x) => { p = x; if (gone) x?.destroy?.(); else player.current = x; }).catch(() => !gone && onError("YouTubeに接続できません。通信を確かめるか、「ほかの音」で歌ってください。"));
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
export function Finder({ first = "", onPick }) {
  const [q, setQ] = useState(first), [on, setOn] = useState(false), [busy, setBusy] = useState(false), [list, setList] = useState([]), [msg, setMsg] = useState("");
  const found = useRef(null);
  const code = videoId(q), web = "https://www.youtube.com/results?search_query=" + encodeURIComponent(q + " カラオケ");
  useEffect(() => { fetch("/api/youtube").then((r) => r.json()).then((x) => setOn(x.enabled === true)).catch(() => {}); }, []);
  useEffect(() => { if (list.length) found.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [list]); // 見つかった動画が、欄の下に隠れたままにならないように
  async function go(e) {
    e.preventDefault();
    if (code) return onPick(code);
    if (!q.trim()) return;
    if (/^https?:/i.test(q.trim())) return setMsg("動画1本の共有リンクを貼り付けてください。");
    if (!on) { window.open(web, "_blank", "noopener,noreferrer"); return setMsg("別のタブで検索しました。動画の共有リンクを、ここに貼り付けてください。"); }
    setBusy(true); setMsg(""); setList([]);
    try {
      const r = await fetch("/api/youtube?q=" + encodeURIComponent(q.trim()));
      if (r.status === 429) return setMsg("検索が集中しているか、今日の検索枠を使いきりました。共有リンクなら、いつでも開けます。");
      if (!r.ok) throw Error();
      const x = await r.json();
      setList(x);
      if (!x.length) setMsg("再生できる動画が見つかりませんでした。");
    } catch { setMsg("検索できませんでした。YouTubeの共有リンクを貼り付けてください。"); } finally { setBusy(false); }
  }
  return (
    <div className="finder">
      <form onSubmit={go}><label htmlFor="ytq">曲名、またはYouTubeの共有リンク</label><div><input id="ytq" type="search" value={q} maxLength={150} onChange={(e) => { setQ(e.target.value); setMsg(""); }} /><button className="go" disabled={busy || !q.trim()}>{code ? <Video size={18} /> : <Search size={18} />}{code ? "開く" : busy ? "検索中" : "検索"}</button></div></form>
      <p className="tip" ref={found}><Captions size={20} aria-hidden="true" /><span>歌詞つきのカラオケ動画をえらぶと、見ながら歌えます。</span></p>
      {msg && <p role="status">{msg}</p>}
      {!!list.length && <ul>{list.map((v) => <li key={v.id}><button onClick={() => onPick(v.id, v.sec)}><img src={v.image} alt="" /><span>{v.title}<small>{v.channel}・YouTube</small></span></button></li>)}</ul>}
      <p className="fine">動画を開くとYouTubeに接続します。<a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube利用規約</a>と<a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Googleプライバシーポリシー</a>が適用されます。</p>
    </div>
  );
}
