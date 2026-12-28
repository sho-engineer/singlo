import React, { useEffect, useRef } from "react";
import { file } from "./queue.js";
export const art = file;
// 丸い顔
export const Face = ({ hero }) => <span className={"face " + hero}><img src={art(hero === "hero_f" ? "face_f" : hero)} alt="" /></span>;
// 題の下の、筆のはらい
export const Brush = () => <svg className="brush" viewBox="0 0 300 26" aria-hidden="true"><path d="M4 17C70 9 150 5 296 3c-70 5-130 9-190 17 52-5 98-7 150-8-50 4-92 7-128 13-18 1-22-2-8-5C74 20 40 21 4 17Z" /></svg>;
// 場所ごとの絵 [横長の画面用, 縦長の画面用（なければ横長の絵を切り取る）]
export const PAINT = {
  street: ["bg-street", "stage-shop"], shop: ["bg-street", "stage-shop"], shops: ["bg-shops"], roof: ["bg-rain", "stage-rain"], dawn: ["bg-dawn", "stage-dawn"], under: ["bg-under", "stage-under"], deep: ["bg-deep", "stage-deep"],
  room: ["bg-room"], dojo: ["bg-dojo"], counter: ["bg-counter"], home: ["bg-home"], store: ["bg-store"], class: ["bg-class"], music: ["bg-music"], hall: ["bg-hall"], bath: ["bg-bath"],
  cape: ["bg-cape"], beach: ["bg-beach"], "m-kitchen": ["bg-home"], "m-hill": ["bg-hill-day"], "m-phone": ["bg-phone"], "m-yard": ["bg-yard"], "cg-phone": ["cg-phone"], "cg-drum": ["cg-drum"], seat_f: ["cg-seat_f"], seat_m: ["cg-seat_m"],
};
// 縦長の画面か（styles の .backdrop と同じ境目）
export const tallScreen = () => matchMedia("(max-aspect-ratio: 9/10)").matches;
// pan = 縦長の画面で、絵の左右どこを見せるか（0〜100）
// 絵が届くまでの画面。すぐ届くときは見せない（0.45秒待ってから出す）
export const Coming = ({ to }) => <div className="coming" role="status"><img src={art("lolo")} alt="" /><p>{to && <b>{to}</b>}{to ? "へ向かっています" : "読み込んでいます"}</p></div>;
export function Backdrop({ name, pan }) {
  const [wide, tall] = PAINT[name] || PAINT.street;
  return (
    <div key={name} className={"backdrop bg-" + name} style={pan != null ? { "--pan": pan + "%" } : undefined} aria-hidden="true">
      <i className={tall ? "wide" : ""} style={{ backgroundImage: `url(${art(wide)})` }} />
      {tall && <i className="tall" style={{ backgroundImage: `url(${art(tall)})` }} />}
      <b className="grain" />
    </div>
  );
}
// 歌詞の幅（全角の文字数）。長い行は、1行に収まる大きさにする
export const widthOf = (t) => [...t].reduce((n, c) => n + (c >= "\u0100" || /[WM@%]/.test(c) ? 1.05 : /[A-Z]/.test(c) ? 0.8 : 0.62), 0);

// 折れてよい所（改行の印）で分けて、途中では折らせない
const bits = (t) => { const l = t.split("\n").filter(Boolean); return l.length < 2 ? t : l.map((x, i) => (x.trim() ? <span key={i} className="nb">{x}</span> : " ")); };
// 曲名やお題: 読点のあとと、「（」や、空白のある「〜」の前で折る
const halves = (t) => t.replace(/([、。！？!?])(?=[^、。！？!?\s）)」』])/g, "$1\n").replace(/[^\S\n]+(?=[〜~（(「])/g, "\n \n").replace(/(\S)(?=[（(「])/g, "$1\n");
// 敵の残りのうち、もう届いている分（さいごの一声でほどける）
export const heldOf = (held, hp) => (held > 0 && hp > 0 ? Math.min(100, (held / hp) * 100) : 0) + "%";
export const named = (t) => bits(halves(t));
// その中で、いちばん長い所の幅
export const longest = (t) => Math.max(...halves(t).split("\n").map(widthOf));
// 二つ以上の文: 文と文の間で折る
export const told = (t) => bits(t.replace(/([。！？])(?=[^。！？」』）\s])/g, "$1\n"));
// 曲名と歌手名の並び。押すと、その歌にする
export const Names = ({ list, onPick }) => (!!list.length && <ul className="names">{list.map((s) => <li key={s.title + s.artist}><button type="button" onClick={() => onPick(s)}><b style={{ "--n": widthOf(s.title) }}>{s.title}</b><small>{s.artist}</small></button></li>)}</ul>);
// 「漢字(かな)」と書いた歌詞を、ふりがなつきで出す
export const Ruby = ({ t }) => t.split(/([一-龠々]+\([ぁ-ん]+\))/).map((x, i) => { const m = x.match(/^(.+)\((.+)\)$/); return m ? <ruby key={i}>{m[1]}<rt>{m[2]}</rt></ruby> : x; });
// 板の中身。ここだけが動く。下につづきがあるときは、ボタンの上に小さな印が出る
// fit: 一画面に入りきるまで、板の中を4段階で詰める（飾りの文 → 字の大きさ → 歌詞の続き → 歌詞、の順に省く）。「調整」を開いている間は、そのまま
export function Roll({ children, fit }) {
  const box = useRef();
  useEffect(() => {
    const e = box.current, over = () => e.scrollHeight - e.clientHeight;
    const tighten = () => { const d = e.parentElement.dataset; if (!fit || e.querySelector("details[open], .finder")) return; delete d.tight; for (let t = 1; t < 5 && over() > 1; t++) d.tight = "1 2 3 4".slice(0, t * 2 - 1); };
    const see = () => e.toggleAttribute("data-more", over() - e.scrollTop > 16), size = new ResizeObserver(() => { tighten(); see(); }), look = () => { [e, ...e.children].forEach((c) => size.observe(c)); tighten(); see(); }, kids = new MutationObserver(look);
    look(); kids.observe(e, { childList: true, subtree: true }); e.addEventListener("scroll", see, { passive: true });
    return () => { size.disconnect(); kids.disconnect(); e.removeEventListener("scroll", see); };
  }, [fit]);
  return <div className="in" ref={box}>{children}</div>;
}
