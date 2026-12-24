// 動く舞台。read() が返した値（敵の残り・舞台・声の大きさなど）を、毎回そのまま描く
import React, { useEffect, useRef } from "react";
import { Scene } from "./scene";
import { STEPS } from "./story";
// 好きな曲で戦うときの、敵の姿。物語で会ったものだけが出てくる
const LOOK = { wide: "foe-rope", swift: "foe-horn", guard: "foe-cymbal", twin: "foe-pair" };
export const foeLook = (id, save) => (STEPS.some((s) => s.foeArt === LOOK[id] && save.won?.[s.id]) ? LOOK[id] : "noise");
export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export function Stage({ read, api, names }) {
  const c = useRef(), f = useRef(read);
  f.current = read;
  useEffect(() => {
    const s = new Scene(c.current, names), quiet = still();
    if (api) api.current = s;
    let raf, last = 0;
    s.gone = f.current().dead ? 1 : 0;
    const loop = (now) => { raf = requestAnimationFrame(loop); if (now - last < (quiet ? 200 : 32)) return; last = now; s.draw(now, { still: quiet, ...f.current() }); };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); if (api) api.current = null; };
  }, []);
  return <canvas ref={c} aria-hidden="true" />;
}
