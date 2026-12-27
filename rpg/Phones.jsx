// イヤホンを使うか。はじめて歌う前に一度だけ聞き、あとは「調整」で変えられる
import React, { useState } from "react";
import { Headphones, SlidersHorizontal, Speaker } from "lucide-react";
const KEY = "rpgPhones", read = () => { try { return localStorage[KEY] ? localStorage[KEY] === "1" : null; } catch { return null; } };
export function usePhones() {
  const [on, set] = useState(read), [next, setNext] = useState(null);
  const pick = (v) => { set(v); try { localStorage[KEY] = v ? "1" : "0"; } catch { /* 残せない端末では、次も聞く */ } };
  return {
    on: on === true, pick,
    word: on == null ? "" : on ? "イヤホンあり" : "イヤホンなし",
    before: (sing) => (on == null ? setNext(() => sing) : sing(on)), // まだ答えていなければ、聞いてから歌う
    ask: next && { yes: (v) => { setNext(null); pick(v); next(v); }, no: () => setNext(null) },
  };
}
// 歌う前の板の代わりに出す。動画にはかぶせない
export const AskPhones = ({ ask }) => (
  <section className="slip split askphones" role="group" aria-labelledby="askphones">
    <Headphones size={38} aria-hidden="true" />
    <h2 id="askphones">イヤホンを<wbr />使いますか？</h2>
    <p>使うと伴奏がマイクに入らず、<span className="nb">声を正確に測れます。</span></p>
    <div className="acts"><button className="go" onClick={() => ask.yes(true)}><Headphones size={20} />使う</button><button onClick={() => ask.yes(false)}><Speaker size={19} /><span>使わない<small>音は小さめにしてください</small></span></button><button className="quietbtn" onClick={ask.no}>戻る</button></div>
  </section>
);
// 細かい設定は、たたんでおく。line = いまの設定
export const Adjust = ({ line, phones, note, children }) => (
  <details className="sabiat" onToggle={(e) => e.currentTarget.open && e.currentTarget.scrollIntoView({ block: "nearest" })}><summary><SlidersHorizontal size={17} aria-hidden="true" /><i>{line}{typeof line === "string" && line && phones.word ? "・" : ""}{line && typeof line !== "string" ? "" : phones.word}</i><span>調整</span></summary>
    {children}
    <label className="phones"><input type="checkbox" checked={phones.on} onChange={(e) => phones.pick(e.target.checked)} /><Headphones size={18} aria-hidden="true" /><span>イヤホンを使う{note && <small>{note}</small>}</span></label>
  </details>
);
