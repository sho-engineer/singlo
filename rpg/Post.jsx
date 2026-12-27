// みんなに知らせる。絵を見せて、X・Facebook・LINE・ほかのアプリの投稿画面を開くだけ。投稿するかどうかは、本人が決める
import React, { useEffect, useRef, useState } from "react";
import { Check, Download, Link, Megaphone, MessageCircle, Share2, X } from "lucide-react";
import { W, H, draw, headOf, linksOf, stock, wordsOf } from "./post";
import { duelOf, nameIn } from "./letter";
import { nameOf, levelOf } from "./hero";
import { hit } from "./tally";

export function PostButton({ children, ...x }) {
  const [on, setOn] = useState(false);
  return <><button className="clipgo" onClick={() => setOn(true)}><Megaphone size={21} aria-hidden="true" />{children}</button>{on && <PostBox {...x} onClose={() => setOn(false)} />}</>;
}
export function PostBox({ kind, save, lv = levelOf(save.xp).level, ep = 1, song, foe, onClose }) {
  const box = useRef(), pic = useRef(), art = useRef(null), [who, setWho] = useState(true), [out, setOut] = useState(null), [bad, setBad] = useState(false), [copied, setCopied] = useState(null), name = nameOf(save), dare = kind === "duel", sub = dare ? `「${nameIn(foe)}」に勝った。` : "", head = headOf(kind, { lv, ep }), say = wordsOf(kind, { lv, ep, song, foe }), to = linksOf(say);
  useEffect(() => { const d = box.current; d.showModal(); hit("post"); dare && hit("duel:send"); return () => { d.open && d.close(); }; }, []);
  useEffect(() => {
    let on = true, url = "";
    (async () => {
      art.current ??= await stock({ ep, hero: save.hero, words: head + name + (song || "") + sub, foe: dare ? duelOf(foe).foeArt : null }); if (!on) return;
      draw(pic.current.getContext("2d"), { a: art.current, head, name: who ? name : "", lv: kind === "level" ? 0 : lv, song, sub });
      const blob = await new Promise((ok) => pic.current.toBlob(ok, "image/jpeg", 0.9)); if (!on || !blob) return;
      const file = new File([blob], "sabidorobou.jpg", { type: "image/jpeg" }); url = URL.createObjectURL(blob);
      setOut({ url, file, share: dare ? !!navigator.share : !!navigator.canShare?.({ files: [file] }) });
    })().catch(() => on && setBad(true));
    return () => { on = false; url && URL.revokeObjectURL(url); };
  }, [who]);
  // 挑戦状は、リンクが届かないと意味がない。絵といっしょだと、文が落ちるアプリがあるので、文とリンクだけを渡す（絵のかわりに、リンクのカードが出る）
  async function send() { try { await navigator.share(dare ? { text: say.text, url: say.url } : { files: [out.file], text: say.text + "\n" + say.url }); hit("post:app"); } catch { /* やめたとき */ } }
  async function copy() { hit("post:copy"); try { await navigator.clipboard.writeText(say.url); setCopied(true); } catch { setCopied(false); } }
  return (
    <dialog ref={box} className="clipbox postbox" aria-labelledby="postbox" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <button className="shut" aria-label="閉じる" onClick={onClose}><X size={24} /></button>
      {!bad && <div className="film"><canvas ref={pic} width={W} height={H} hidden={!!out} aria-hidden="true" />{out && <img src={out.url} width={W} height={H} alt={`${sub}${head}${song ? "　うた「" + song + "」" : ""}　${who ? name + "　" : ""}レベル${lv}`} />}</div>}
      <div className="side">
        <h2 id="postbox">{dare ? "挑戦状を送る" : "みんなに知らせる"}</h2>
        {dare && <p className="darenote">リンクを開いた人は、<span className="nb">すぐに同じ相手と戦えます。</span></p>}
        {!bad && <label className="toend"><input type="checkbox" checked={who} onChange={(e) => setWho(e.target.checked)} /><span>画像に名前を入れる</span></label>}
        <div className="acts">
          {out?.share && <button className="go" onClick={send}><Share2 size={20} />アプリを選んで送る</button>}
          <div className="pair">
            <a className="plainbtn" href={to.x} target="_blank" rel="noopener noreferrer" onClick={() => hit("post:x")}><svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M3 3h4.6l4.7 6.5L17.9 3h2.6l-7 8.2L21 21h-4.6l-5-6.9L5.4 21H2.8l7.4-8.6zM6.8 5l9.7 14h1.7L8.5 5z" fill="currentColor" /></svg>X に投稿</a>
            {dare ? <a className="plainbtn" href={to.line} target="_blank" rel="noopener noreferrer" onClick={() => hit("post:line")}><MessageCircle size={20} />LINE</a>
            : <a className="plainbtn" href={to.fb} target="_blank" rel="noopener noreferrer" onClick={() => hit("post:fb")}><b className="f" aria-hidden="true">f</b>Facebook</a>}
          </div>
          {dare && <button className="plainbtn" onClick={copy} aria-live="polite">{copied ? <Check size={20} /> : <Link size={20} />}{copied ? "コピーしました" : "リンクをコピー"}</button>}
          {copied === false && <p className="rawlink">{say.url}</p>}
          {out && <a className="plainbtn" href={out.url} download="sabidorobou.jpg" onClick={() => hit("post:save")}><Download size={20} />画像を保存</a>}
        </div>
        {dare ? <p className="fine">送信画面が開くだけで、<span className="nb">自動では送信されません。</span></p> : <p className="fine">投稿画面が開くだけで、<span className="nb">自動では投稿されません。</span><br /><span className="nb">画像を付けるには、</span><span className="nb">先に画像を保存してください。</span></p>}
      </div>
    </dialog>
  );
}
