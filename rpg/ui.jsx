import React from "react";
export const art = (name) => `/rpg/${name}.webp`;
// 丸い顔
export const Face = ({ hero }) => <span className={"face " + hero}><img src={art(hero === "hero_f" ? "face_f" : hero)} alt="" /></span>;
// 題の下の、筆のはらい
export const Brush = () => <svg className="brush" viewBox="0 0 300 26" aria-hidden="true"><path d="M4 17C70 9 150 5 296 3c-70 5-130 9-190 17 52-5 98-7 150-8-50 4-92 7-128 13-18 1-22-2-8-5C74 20 40 21 4 17Z" /></svg>;
// 舞台の背景。港町の昼と夜の絵に、店・道場などの内装を重ねる
export function Backdrop({ name }) {
  const paint = { street: "stage-shop", shop: "stage-shop", roof: "stage-rain", dawn: "stage-dawn" }[name];
  return (
    <div key={name} className={"backdrop bg-" + name} aria-hidden="true">
      <i style={{ backgroundImage: `url(${art(paint || "night")})` }} />
      {name === "room" && <div className="door">5</div>}
      {name === "dojo" && <div className="rising" />}
      <b className="grain" />
    </div>
  );
}
