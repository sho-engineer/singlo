import React from "react";
export const art = (name) => `/rpg/${name}.webp`;
// 丸い顔
export const Face = ({ hero }) => <span className={"face " + hero}><img src={art(hero === "hero_f" ? "face_f" : hero)} alt="" /></span>;
// 題の下の、筆のはらい
export const Brush = () => <svg className="brush" viewBox="0 0 300 26" aria-hidden="true"><path d="M4 17C70 9 150 5 296 3c-70 5-130 9-190 17 52-5 98-7 150-8-50 4-92 7-128 13-18 1-22-2-8-5C74 20 40 21 4 17Z" /></svg>;
// 場所ごとの絵 [横長の画面用, 縦長の画面用（なければ横長の絵を切り取る）]
export const PAINT = {
  street: ["bg-street", "stage-shop"], shop: ["bg-street", "stage-shop"], roof: ["bg-rain", "stage-rain"], dawn: ["bg-dawn", "stage-dawn"], under: ["bg-under", "stage-under"], deep: ["bg-deep", "stage-deep"],
  room: ["bg-room"], dojo: ["bg-dojo"], counter: ["bg-counter"], home: ["bg-home"], store: ["bg-store"], class: ["bg-class"], music: ["bg-music"], hall: ["bg-hall"], bath: ["bg-bath"],
  "m-kitchen": ["bg-home"], "m-hill": ["bg-hill-day"], "m-phone": ["bg-phone"], "m-yard": ["bg-yard"], seat_f: ["cg-seat_f"], seat_m: ["cg-seat_m"],
};
// pan = 縦長の画面で、絵の左右どこを見せるか（0〜100）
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
export const widthOf = (t) => [...t].reduce((n, c) => n + (c < "\u0100" ? 0.62 : 1.05), 0);

// 曲名と歌手名の並び。押すと、その歌にする
export const Names = ({ list, onPick }) => (!!list.length && <ul className="names">{list.map((s) => <li key={s.title + s.artist}><button type="button" onClick={() => onPick(s)}><b>{s.title}</b><small>{s.artist}</small></button></li>)}</ul>);
// 「漢字(かな)」と書いた歌詞を、ふりがなつきで出す
export const Ruby = ({ t }) => t.split(/([一-龠々]+\([ぁ-ん]+\))/).map((x, i) => { const m = x.match(/^(.+)\((.+)\)$/); return m ? <ruby key={i}>{m[1]}<rt>{m[2]}</rt></ruby> : x; });
