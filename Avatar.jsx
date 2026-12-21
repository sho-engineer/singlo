// マットな質感の 3D アバター（CSS の 3D 変形と陰影のみ。画像・外部ライブラリなし）。ドラッグで回転できる
import React, { useRef, useState } from "react";
export const AVATAR = {
  body: ["round", "tall", "chibi"],
  skin: ["#f6d7c3", "#e8b896", "#c68a62", "#8d5a3b"],
  hair: ["short", "bob", "long", "bun", "spiky"],
  hairColor: ["#1d1b2e", "#6b4a2f", "#c9a46b", "#b7a4ff", "#45f0c2"],
  outfit: ["tee", "hoodie", "jacket"],
  color: ["#45f0c2", "#b7a4ff", "#7657ff", "#ff9ec7", "#ffd27a"],
};
export const defaultAvatar = () => Object.fromEntries(Object.entries(AVATAR).map(([k, v]) => [k, v[0]]));
// 陰影: 光を左上に置いた柔らかい球面（つやを出さない）
const matte = (c) => `radial-gradient(circle at 34% 30%, color-mix(in srgb, ${c} 82%, white) 0%, ${c} 46%, color-mix(in srgb, ${c} 62%, #0b0d1c) 100%)`;
export function Avatar3D({ avatar, size = 160, outfitItem, spin = true }) {
  const a = { ...defaultAvatar(), ...(avatar || {}) };
  const [rot, setRot] = useState(-18);
  const drag = useRef(null);
  const tall = a.body === "tall" ? 1.15 : a.body === "chibi" ? 0.8 : 1;
  const s = size / 160;
  return (
    <div
      className={"avatar3d" + (spin ? " idle" : "")}
      style={{ width: size, height: size * 1.25 }}
      role="img"
      aria-label="アバター"
      onPointerDown={(e) => (drag.current = { x: e.clientX, r: rot })}
      onPointerMove={(e) => drag.current && setRot(drag.current.r + (e.clientX - drag.current.x) * 0.8)}
      onPointerUp={() => (drag.current = null)}
      onPointerLeave={() => (drag.current = null)}
    >
      <div className="av-stage" style={{ transform: `scale(${s}) rotateX(-8deg) rotateY(${rot}deg)` }}>
        <div className="av-shadow" />
        <div className="av-body" style={{ background: matte(a.color), height: 74 * tall, borderRadius: a.outfit === "jacket" ? "36px 36px 18px 18px" : "44px 44px 22px 22px" }}>
          {a.outfit === "hoodie" && <div className="av-hood" style={{ background: matte(a.color) }} />}
          {a.outfit === "jacket" && <div className="av-zip" />}
          {outfitItem === "star-pin" && <div className="av-pin">★</div>}
        </div>
        <div className="av-head" style={{ background: matte(a.skin), transform: `translateZ(10px) translateY(${a.body === "chibi" ? 6 : 0}px) scale(${a.body === "chibi" ? 1.15 : 1})` }}>
          <div className="av-eye l" />
          <div className="av-eye r" />
          <div className="av-cheek l" />
          <div className="av-cheek r" />
          <div className={"av-hair " + a.hair} style={{ background: matte(a.hairColor) }} />
          {a.hair === "bun" && <div className="av-bun" style={{ background: matte(a.hairColor) }} />}
          {outfitItem === "cap-mint" && <div className="av-cap" style={{ background: matte("#45f0c2") }} />}
          {outfitItem === "headset" && <div className="av-headset" />}
        </div>
      </div>
    </div>
  );
}
export function AvatarEditor({ value, onChange }) {
  const a = { ...defaultAvatar(), ...(value || {}) };
  const names = { body: "体型", skin: "肌", hair: "髪型", hairColor: "髪色", outfit: "服", color: "服の色" };
  return (
    <div className="avatar-editor">
      {Object.entries(AVATAR).map(([k, list]) => (
        <label key={k}>
          {names[k]}
          <div className="swatches">
            {list.map((v) => (
              <button
                key={v}
                aria-label={names[k] + " " + v}
                aria-pressed={a[k] === v}
                className={a[k] === v ? "on" : ""}
                style={v.startsWith("#") ? { background: v } : undefined}
                onClick={() => onChange({ ...a, [k]: v })}
              >
                {v.startsWith("#") ? "" : v}
              </button>
            ))}
          </div>
        </label>
      ))}
    </div>
  );
}
