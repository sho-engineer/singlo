// みんなに知らせる。絵を見せて、X・Facebook・ほかのアプリの投稿画面を開くだけ。投稿するかどうかは、本人が決める
import React, { useEffect, useRef, useState } from "react";
import { Download, Megaphone, Share2, X } from "lucide-react";
import { W, H, draw, headOf, linksOf, stock, wordsOf } from "./post";
import { nameOf, levelOf } from "./hero";
import { hit } from "./tally";

export function PostButton({ children, ...x }) {
  const [on, setOn] = useState(false);
  return <><button className="clipgo" onClick={() => setOn(true)}><Megaphone size={21} aria-hidden="true" />{children}</button>{on && <PostBox {...x} onClose={() => setOn(false)} />}</>;
}
export function PostBox({ kind, save, lv = levelOf(save.xp).level, ep = 1, song, onClose }) {
  const box = useRef(), pic = useRef(), art = useRef(null), [who, setWho] = useState(true), [out, setOut] = useState(null), [bad, setBad] = useState(false), name = nameOf(save), head = headOf(kind, { lv, ep }), say = wordsOf(kind, { lv, ep, song }), to = linksOf(say);
  useEffect(() => { const d = box.current; d.showModal(); hit("post"); return () => { d.open && d.close(); }; }, []);
  useEffect(() => {
    let on = true, url = "";
    (async () => {
      art.current ??= await stock({ ep, hero: save.hero, words: head + name + (song || "") }); if (!on) return;
      draw(pic.current.getContext("2d"), { a: art.current, head, name: who ? name : "", lv: kind === "level" ? 0 : lv, song });
      const blob = await new Promise((ok) => pic.current.toBlob(ok, "image/jpeg", 0.9)); if (!on || !blob) return;
      const file = new File([blob], "sabidorobou.jpg", { type: "image/jpeg" }); url = URL.createObjectURL(blob);
      setOut({ url, file, share: !!navigator.canShare?.({ files: [file] }) });
    })().catch(() => on && setBad(true));
    return () => { on = false; url && URL.revokeObjectURL(url); };
  }, [who]);
  async function send() { try { await navigator.share({ files: [out.file], text: say.text + "\n" + say.url }); hit("post:app"); } catch { /* やめたとき */ } }
  return (
    <dialog ref={box} className="clipbox postbox" aria-labelledby="postbox" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <button className="shut" aria-label="閉じる" onClick={onClose}><X size={24} /></button>
      {!bad && <div className="film"><canvas ref={pic} width={W} height={H} hidden={!!out} aria-hidden="true" />{out && <img src={out.url} width={W} height={H} alt={`${head}${song ? "　うた「" + song + "」" : ""}　${who ? name + "　" : ""}レベル${lv}`} />}</div>}
      <div className="side">
        <h2 id="postbox">みんなに知らせる</h2>
        {!bad && <label className="toend"><input type="checkbox" checked={who} onChange={(e) => setWho(e.target.checked)} /><span>名前を、絵にのせる</span></label>}
        <div className="acts">
          {out?.share && <button className="go" onClick={send}><Share2 size={20} />アプリをえらんで送る</button>}
          <div className="pair">
            <a className="plainbtn" href={to.x} target="_blank" rel="noopener noreferrer" onClick={() => hit("post:x")}><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M3 3h4.6l4.7 6.5L17.9 3h2.6l-7 8.2L21 21h-4.6l-5-6.9L5.4 21H2.8l7.4-8.6zM6.8 5l9.7 14h1.7L8.5 5z" fill="currentColor" /></svg>X に書く</a>
            <a className="plainbtn" href={to.fb} target="_blank" rel="noopener noreferrer" onClick={() => hit("post:fb")}><b className="f" aria-hidden="true">f</b>Facebook</a>
          </div>
          {out && <a className="plainbtn" href={out.url} download="sabidorobou.jpg" onClick={() => hit("post:save")}><Download size={20} />絵を保存する</a>}
        </div>
        <p className="fine">投稿する画面が開くだけです。<span className="nb">勝手に投稿はしません。</span><br />X と Facebook で絵もつけるときは、<span className="nb">先に絵を保存してください。</span></p>
      </div>
    </dialog>
  );
}
