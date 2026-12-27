// ひと休み: 歌っている途中で止めたとき・画面を離れて戻ったとき・マイクが切れたときの板
import React, { useEffect, useRef } from "react";
import { Mic, Play } from "lucide-react";
export const LEFT = "画面を離れたため、一時停止しました。";
// 画面を離れたとき（電話、別のアプリ、画面を消したとき）。聞くのも鳴らすのも、そこで止める
export function useAway(f) {
  const now = useRef(f); now.current = f;
  useEffect(() => { const h = () => document.hidden && now.current(); document.addEventListener("visibilitychange", h); return () => document.removeEventListener("visibilitychange", h); }, []);
}
// 歌の途中で、イヤホンが外れるなどしてマイクが切れたとき。自分で止めたときは呼ばれない
export const onCut = (stream, f) => stream.getAudioTracks().forEach((t) => t.addEventListener("ended", f, { once: true }));
// 動画に重ねないよう、戦いの絵の側に出す。cut = マイクが切れている（続きからは歌えない）
export function Rest({ cut, onGo, onAgain, onQuit, quit = "戦いをやめる" }) {
  return (
    <section className="slip loud halt" role="alertdialog" aria-labelledby="halt">
      <h2 id="halt">{cut ? "マイクが切れました" : "ひと休み"}</h2>
      {cut && <p>イヤホンかマイクをつなぎ直してください。</p>}
      <div className="acts">
        {cut ? <button className="go" autoFocus onClick={onAgain}><Mic size={20} />はじめから歌う</button> : <button className="go" autoFocus onClick={onGo}><Play size={20} />続ける</button>}
        {!cut && <button onClick={onAgain}>はじめからやり直す</button>}
        <button className="quietbtn" data-back="" onClick={onQuit}>{quit}</button>
      </div>
    </section>
  );
}
