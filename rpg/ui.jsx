import React from "react";
export const art = (name) => `/rpg/${name}.webp`;
// 舞台の背景。港町の昼と夜の絵に、店・道場などの内装を重ねる
export function Backdrop({ name }) {
  const day = name === "dawn";
  return (
    <div key={name} className={"backdrop bg-" + name} aria-hidden="true">
      <i style={{ backgroundImage: `url(${art(day ? "port" : "night")})` }} />
      {name === "shop" && <div className="sign"><small>カラオケ</small>夜明け</div>}
      {name === "room" && <div className="door">5</div>}
      {name === "dojo" && <div className="rising" />}
      <b className="grain" />
    </div>
  );
}
