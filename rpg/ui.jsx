import React from "react";
export const art = (name) => `/rpg/${name}.webp`;
// 丸い顔
export const Face = ({ hero }) => <span className={"face " + hero}><img src={art(hero)} alt="" /></span>;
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
