// 凪ヶ浦を歩く。左右に歩き、人と話し、施設に入り、落とし物を拾う
import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Menu, MessageCircle, DoorOpen, Search, X } from "lucide-react";
import { WIDTH, PLACES, PEOPLE, TAPES, LATER, lineOf, place, revive } from "./townmap";
import { puppet, sprite } from "./puppet";
import { art } from "./ui";
import { levelOf } from "./hero";

const INK = "#11162c";
const seed = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
function box(g, x, y, w, h, fill, line = 3) {
  g.fillStyle = fill;
  g.fillRect(x, y, w, h);
  if (line) { g.strokeStyle = INK; g.lineWidth = line; g.strokeRect(x, y, w, h); }
}
function text(g, s, x, y, size, color, stroke = 0) {
  g.font = `400 ${size}px "Dela Gothic One", "Noto Sans JP Variable", sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (stroke) { g.lineWidth = stroke; g.strokeStyle = INK; g.lineJoin = "round"; g.strokeText(s, x, y); }
  g.fillStyle = color;
  g.fillText(s, x, y);
}
function roof(g, x, y, w, color) {
  g.fillStyle = color;
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x - 24, y);
  g.lineTo(x + 22, y - 62);
  g.lineTo(x + w - 22, y - 62);
  g.lineTo(x + w + 24, y);
  g.closePath();
  g.fill();
  g.stroke();
  g.lineWidth = 1.5;
  for (let k = 1; k < w / 17; k++) { const u = k / (w / 17); g.beginPath(); g.moveTo(x + 22 + u * (w - 44), y - 62); g.lineTo(x - 24 + u * (w + 48), y); g.stroke(); }
  box(g, x - 28, y - 3, w + 56, 9, "#20263f", 2);
}
function house(g, p, lit, open) {
  const w = p.w, x = p.x - w / 2, h = 330, y = -h, wall = ["#5a3a30", "#4a4350", "#574a3c"][Math.floor(seed(p.x) * 3)];
  box(g, x, y, w, h, wall);
  g.fillStyle = "rgba(0,0,0,.16)";
  for (let k = 1; k < 9; k++) g.fillRect(x, y + k * 36, w, 3);
  // 二階の窓
  for (let k = 0, n = Math.max(1, Math.floor(w / 110)); k < n; k++) {
    const ww = 66, wx = x + ((k + 0.5) * w) / n - ww / 2, on = seed(p.x + k * 7) < lit;
    box(g, wx, y + 34, ww, 58, on ? "#ffcf74" : "#1c2442");
    g.strokeStyle = INK; g.lineWidth = 2;
    g.beginPath(); g.moveTo(wx + ww / 2, y + 34); g.lineTo(wx + ww / 2, y + 92); g.moveTo(wx, y + 63); g.lineTo(wx + ww, y + 63); g.stroke();
  }
  // 一階: 引き戸と、のれん
  box(g, x + 14, -178, w - 28, 178, open ? "#ffd98f" : "#262c49");
  g.strokeStyle = "#3b2620"; g.lineWidth = 5;
  for (let k = 1, n = Math.round(w / 52); k < n; k++) { g.beginPath(); g.moveTo(x + 14 + (k * (w - 28)) / n, -178); g.lineTo(x + 14 + (k * (w - 28)) / n, 0); g.stroke(); }
  g.fillStyle = "rgba(59,38,32,.9)"; g.fillRect(x + 14, -34, w - 28, 34);
  if (open) for (let k = 0, n = Math.round(w / 62); k < n; k++) box(g, x + 22 + (k * (w - 44)) / n, -178, (w - 50) / n, 50, p.color, 2);
  // 看板
  box(g, x + 8, -234, w - 16, 48, p.color || "#444", 4);
  text(g, p.sign, p.x, -209, Math.min(29, (w - 40) / p.sign.length), open ? "#ffe9c4" : "#9d94a0");
  roof(g, x, y, w, "#36405f");
  // 提灯
  if (open) for (const lx of [x - 6, x + w + 6]) {
    g.fillStyle = "rgba(255,170,80,.16)"; g.beginPath(); g.arc(lx, -150, 46, 0, 7); g.fill();
    g.fillStyle = "#e9672f"; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.ellipse(lx, -150, 15, 21, 0, 0, 7); g.fill(); g.stroke();
  }
}
function building(g, p, lit, open, t) {
  const x = p.x - p.w / 2;
  if (p.kind === "shop") return house(g, p, lit, open);
  if (p.kind === "library") {
    box(g, x, -300, p.w, 300, "#8b7f8f");
    for (let k = 0; k < 5; k++) box(g, x + 18 + k * ((p.w - 60) / 4), -230, 24, 210, "#b9abb0");
    box(g, p.x - 42, -150, 84, 150, "#ffd98f");
    g.fillStyle = "#6d6276"; g.strokeStyle = INK; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 18, -300); g.lineTo(p.x, -392); g.lineTo(x + p.w + 18, -300); g.closePath(); g.fill(); g.stroke();
    box(g, x + 30, -286, p.w - 60, 44, p.color); text(g, p.sign, p.x, -264, 25, "#ffe9c4");
    box(g, x - 14, -16, p.w + 28, 16, "#b9abb0");
  } else if (p.kind === "ware") {
    box(g, x, -260, p.w, 260, "#59606e");
    g.fillStyle = "rgba(0,0,0,.18)"; for (let k = 0; k < p.w / 14; k++) g.fillRect(x + k * 14, -260, 4, 260);
    box(g, p.x - 72, -190, 144, 190, "#7a3b28"); g.fillStyle = INK; g.beginPath(); g.arc(p.x, -110, 17, 0, 7); g.fill();
    g.fillStyle = "#7a3b28"; for (let k = -2; k <= 2; k++) g.fillRect(p.x - 13, -111 + k * 6, 26, 2);
    box(g, x - 10, -276, p.w + 20, 18, "#3c4356"); text(g, "凪ヶ浦　第三倉庫", p.x, -225, 20, "#d9d2c0");
  } else if (p.kind === "stage") {
    box(g, x, -34, p.w, 34, "#6b3f2a"); for (const s of [x + 8, x + p.w - 26]) box(g, s, -270, 18, 240, "#a93a1d");
    box(g, x - 16, -296, p.w + 32, 30, "#c23c17"); for (let k = 0; k < 9; k++) { const on = seed(k + 3) < lit; g.fillStyle = on ? "#ffcf74" : "#4b4458"; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(x + 28 + k * ((p.w - 56) / 8), -244 + Math.sin(k * 0.8) * 9, 11, 15, 0, 0, 7); g.fill(); g.stroke(); }
  } else if (p.kind === "gate") {
    for (let k = 0; k < 5; k++) box(g, x + k * 32, -112, 12, 112, "#c9a45e"); box(g, x - 8, -92, 160, 14, "#c23c17"); box(g, x - 8, -46, 160, 14, "#c23c17");
  } else if (p.kind === "bridge") {
    box(g, x - 60, -420, p.w + 400, 84, "#5b6276"); for (const s of [x, x + p.w - 60]) box(g, s, -338, 62, 338, "#6d7488");
    g.fillStyle = "rgba(255,216,122,.9)"; const tr = ((t * 260) % 2600) - 900; if (lit > 0.4) for (let k = 0; k < 7; k++) g.fillRect(x + tr + k * 48, -404, 30, 24);
  }
}
function pole(g, x, lit) {
  box(g, x - 5, -400, 10, 400, "#2a2f45", 2);
  for (const y of [-384, -360]) box(g, x - 38, y, 76, 6, "#2a2f45", 1.5);
  const on = seed(x) < lit + 0.15;
  box(g, x + 4, -300, 40, 6, "#2a2f45", 1.5);
  if (on) { const l = g.createRadialGradient(x + 42, -286, 4, x + 42, -210, 190); l.addColorStop(0, "rgba(255,215,130,.6)"); l.addColorStop(1, "rgba(255,190,100,0)"); g.fillStyle = l; g.beginPath(); g.moveTo(x + 32, -292); g.lineTo(x + 52, -292); g.lineTo(x + 160, 0); g.lineTo(x - 80, 0); g.fill(); }
  box(g, x + 30, -298, 24, 12, on ? "#ffe9b0" : "#555c74", 2);
}

export function Town({ save, goal, hint, won, party = [], onReach, onEnter, onMeet, onTape, onMove, onExit }) {
  const c = useRef(), st = useRef({ x: save.x ?? 1100, dir: 1, go: 0, to: null, walking: false });
  const [near, setNear] = useState(null), [talk, setTalk] = useState(null), [menu, setMenu] = useState(false);
  const live = useRef({}), quiet = matchMedia("(prefers-reduced-motion: reduce)").matches;
  live.current = { goal, won, talk, menu, save, near, party };
  const known = (p) => !p.after || save.flags?.includes(p.after);

  useEffect(() => {
    const g = c.current.getContext("2d"), bg = sprite("night"), day = sprite("port"), s = st.current;
    [save.hero, "lolo", ...PEOPLE.map((p) => p.id)].forEach(sprite);
    let raf, last = performance.now(), shown = "", saved = 0;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000, L = live.current;
      last = now;
      const d = Math.min(2, devicePixelRatio || 1), w = c.current.clientWidth, h = c.current.clientHeight;
      if (!w) return;
      if (c.current.width !== Math.round(w * d)) c.current.width = Math.round(w * d);
      if (c.current.height !== Math.round(h * d)) c.current.height = Math.round(h * d);
      // 歩く
      let dx = L.talk || L.menu ? 0 : s.go;
      if (!dx && s.to != null && !L.talk && !L.menu) { dx = Math.sign(s.to - s.x); if (Math.abs(s.to - s.x) < 8) { s.to = null; dx = 0; if (s.then) { const f = s.then; s.then = null; f(); } } }
      s.walking = !!dx;
      if (dx) { s.dir = dx; s.x = Math.max(20, Math.min(WIDTH - 40, s.x + dx * 300 * dt)); }
      if (dx && now - saved > 1500) { saved = now; onMove(Math.round(s.x)); }
      const k = Math.min(1.25, h / 760), H = 216 * k, vw = w / k, cam = Math.max(0, Math.min(WIDTH - vw, s.x - vw / 2)), foot = h * (h < 480 ? 0.75 : 0.8), lit = revive(L.won);
      g.setTransform(d, 0, 0, d, 0, 0);
      // 遠景: 港の夜。町が戻るほど、夜明けの色がにじむ
      const bh = Math.max(foot + 30, (w * 1.12 * 887) / 1774), bw = bh * 2, off = -(bw - w) * (cam / (WIDTH - vw || 1));
      g.fillStyle = "#0d1733"; g.fillRect(0, 0, w, h);
      if (bg.naturalWidth) g.drawImage(bg, off, foot + 24 - bh * 0.985, bw, bh);
      if (day.naturalWidth && L.won) { g.globalAlpha = L.won * 0.055; g.drawImage(day, off, foot + 24 - bh * 0.985, bw, bh); g.globalAlpha = 1; }
      // 灯台の光（止まっていない）
      if (!quiet) { const a = t * 0.5, lx = off + bw * 0.973, ly = foot + 24 - bh * 0.25; g.save(); g.globalCompositeOperation = "lighter"; g.translate(lx, ly); g.rotate(Math.sin(a) * 0.5 - Math.PI); const lg = g.createLinearGradient(0, 0, w * 0.8, 0); lg.addColorStop(0, "rgba(255,228,160,.4)"); lg.addColorStop(1, "rgba(255,228,160,0)"); g.fillStyle = lg; g.beginPath(); g.moveTo(0, -2); g.lineTo(w, -46); g.lineTo(w, 46); g.lineTo(0, 2); g.fill(); g.restore(); }
      // 地面
      const gr = g.createLinearGradient(0, foot, 0, h); gr.addColorStop(0, "#39415f"); gr.addColorStop(1, "#171d36"); g.fillStyle = gr; g.fillRect(0, foot - 6, w, h - foot + 6);
      g.save();
      g.translate(-cam * k, foot);
      g.scale(k, k);
      g.strokeStyle = "rgba(10,14,34,.55)"; g.lineWidth = 2;
      for (let x = Math.floor(cam / 90) * 90; x < cam + vw + 90; x += 90) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + (x - cam - vw / 2) * 0.35, 190); g.stroke(); }
      for (const y of [22, 70, 140]) { g.beginPath(); g.moveTo(cam, y); g.lineTo(cam + vw, y); g.stroke(); }
      const see = (x, m = 420) => x > cam - m && x < cam + vw + m;
      g.strokeStyle = "rgba(8,11,28,.8)"; g.lineWidth = 2;
      for (let x = 60; x < WIDTH; x += 480) if (see(x, 600)) for (const y of [-384, -360]) { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 240, y + 46, x + 480, y); g.stroke(); }
      for (const p of PLACES) if (p.kind !== "spot" && see(p.x, 700)) building(g, p, lit, !p.closed && known(p), t);
      for (let x = 60; x < WIDTH; x += 480) if (see(x)) pole(g, x, lit);
      // 落とし物
      TAPES.forEach((q, i) => { if (L.save.tapes?.includes(i) || !see(q.x)) return; const y = -10 + (quiet ? 0 : Math.sin(t * 3 + i) * 3); g.fillStyle = "rgba(255,190,90,.22)"; g.beginPath(); g.arc(q.x, y - 8, 26, 0, 7); g.fill(); box(g, q.x - 19, y - 20, 38, 24, "#d8c39a", 2.5); box(g, q.x - 13, y - 13, 26, 8, "#2a2230", 1.5); });
      // 人
      for (const p of PEOPLE) if (see(p.x)) puppet(g, p.id, p.x, 10, 216, { t: t + p.x, dir: s.x > p.x ? 1 : -1, still: quiet });
      if (L.goal) { const q = place(L.goal), y = -(q.kind === "spot" ? 250 : 430) + (quiet ? 0 : Math.sin(t * 4) * 8); g.fillStyle = "#ffd23a"; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(q.x - 20, y); g.lineTo(q.x + 20, y); g.lineTo(q.x, y + 28); g.closePath(); g.stroke(); g.fill(); }
      L.party.forEach((n, i) => puppet(g, n, s.x - s.dir * (70 + i * 60), 20, 210, { t, dir: s.dir, action: s.walking ? "walk" : "idle", still: quiet }));
      puppet(g, L.save.hero, s.x, 26, 222, { t, dir: s.dir, action: s.walking ? "walk" : "idle", still: quiet });
      if (L.save.flags?.includes("open")) puppet(g, "lolo", s.x - s.dir * 74, -92, 74, { t, dir: s.dir, still: quiet, alpha: 0.999 });
      // 濡れた地面の照り返しと雨
      g.restore();
      if (!quiet && L.won < 4) { g.strokeStyle = "rgba(205,218,255,.2)"; g.lineWidth = 1; g.beginPath(); for (let i = 0; i < w / 14; i++) { const x = (i * 97.3) % w, y = ((t * (560 + (i % 7) * 60) + i * 131) % (h + 40)) - 30; g.moveTo(x, y); g.lineTo(x - 3, y + 15); } g.stroke(); }
      // 近くにあるもの
      const tape = TAPES.findIndex((q, i) => !L.save.tapes?.includes(i) && Math.abs(q.x - s.x) < 66), man = PEOPLE.find((p) => Math.abs(p.x - s.x) < 72), pl = PLACES.find((p) => Math.abs(p.x - s.x) < Math.max(80, p.w * 0.42));
      const n = L.goal && pl?.id === L.goal ? { type: "goal", id: pl.id, name: pl.name } : tape >= 0 ? { type: "tape", id: tape, name: "テープ" } : man ? { type: "man", id: man.id, name: man.name } : pl ? { type: "place", id: pl.id, name: pl.name } : null;
      const key = JSON.stringify(n);
      if (key !== shown) { shown = key; setNear(n); }
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); onMove(Math.round(s.x)); };
  }, []);

  function act() {
    if (talk) return next();
    if (!near) return;
    const s = st.current;
    s.go = 0; s.to = null;
    if (near.type === "goal") return onReach();
    if (near.type === "tape") { const q = TAPES[near.id]; onTape(near.id); return setTalk({ name: q.label, lines: [`テープを拾った。「${q.label}」`, q.text], i: 0 }); }
    if (near.type === "man") { const p = PEOPLE.find((x) => x.id === near.id); onMeet(p.id); return setTalk({ who: p.id, name: p.name, lines: lineOf(p, won), i: 0 }); }
    const p = place(near.id);
    if (["karaoke", "dojo", "craft", "library"].includes(p.id) && known(p)) return onEnter(p.id);
    setTalk({ name: p.name, lines: [p.closed || (!known(p) ? "のれんの奥は、まだ暗い。" : p.text)], i: 0 });
  }
  const next = () => setTalk(talk.i + 1 < talk.lines.length ? { ...talk, i: talk.i + 1 } : null);
  useEffect(() => {
    const dirs = { ArrowLeft: -1, a: -1, ArrowRight: 1, d: 1 };
    const dn = (e) => {
      if (e.target.closest("input")) return;
      if (dirs[e.key]) { st.current.go = dirs[e.key]; st.current.to = null; e.preventDefault(); }
      if ((e.key === "Enter" || e.key === " " || e.key === "ArrowUp") && !e.repeat && !e.target.closest("button")) { e.preventDefault(); act(); }
    }, up = (e) => { if (dirs[e.key] === st.current.go) st.current.go = 0; };
    addEventListener("keydown", dn);
    addEventListener("keyup", up);
    return () => { removeEventListener("keydown", dn); removeEventListener("keyup", up); };
  });
  // 画面を押した場所まで歩く
  function tap(e) {
    if (talk) return next();
    const r = c.current.getBoundingClientRect(), k = Math.min(1.25, r.height / 760), vw = r.width / k, s = st.current;
    s.to = Math.max(20, Math.min(WIDTH - 40, Math.max(0, Math.min(WIDTH - vw, s.x - vw / 2)) + (e.clientX - r.left) / k));
    s.then = null;
  }
  const hold = (d) => ({ onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); st.current.to = null; st.current.go = d; }, onPointerUp: () => (st.current.go = 0), onPointerCancel: () => (st.current.go = 0), onContextMenu: (e) => e.preventDefault() });
  const { level } = levelOf(save.xp), Icon = near?.type === "man" ? MessageCircle : near?.type === "tape" ? Search : DoorOpen;
  return (
    <div className="rpg town">
      <canvas ref={c} onPointerDown={tap} role="img" aria-label="凪ヶ浦の町" />
      <div className="town-top">
        <button className="me-card" onClick={() => onEnter("status")}><span><img src={art(save.hero)} alt="" className={save.hero} /></span><b>{save.name || "ハル"}</b><small>Lv.{level}</small></button>
        <p className="goal">{hint}</p>
        <button aria-label="町の案内" onClick={() => setMenu(true)}><Menu /></button>
      </div>
      {talk ? (
        <div className="talkbox" onClick={next}><b className={"nm " + (talk.who || "")}>{talk.name}</b><p aria-live="polite">{talk.lines[talk.i]}</p><ChevronRight className="more" size={22} /></div>
      ) : (
        <div className="pad">
          <button aria-label="左へ歩く" {...hold(-1)}><ChevronLeft size={30} /></button>
          {near && <button className="go" onClick={act}><Icon size={20} />{near.type === "goal" ? "進む" : near.type === "man" ? "話す" : near.type === "tape" ? "拾う" : "調べる"}<small>{near.name}</small></button>}
          <button aria-label="右へ歩く" {...hold(1)}><ChevronRight size={30} /></button>
        </div>
      )}
      {menu && (
        <div className="veil" onClick={(e) => e.target === e.currentTarget && setMenu(false)}>
          <section className="slip guide" role="dialog" aria-label="町の案内">
            <button className="x" aria-label="閉じる" onClick={() => setMenu(false)}><X /></button>
            <h2>町の案内</h2>
            <div className="spots">
              {goal && <button className="go" onClick={() => { st.current.x = place(goal).x; setTalk(null); setMenu(false); }}>目的地へ<small>{place(goal).name}</small></button>}
              {PLACES.filter((p) => ["karaoke", "dojo", "craft", "library"].includes(p.id)).map((p) => <button key={p.id} disabled={!known(p)} onClick={() => { st.current.x = p.x; onEnter(p.id); }}>{known(p) ? p.name : "？？？"}</button>)}
              <button onClick={() => onEnter("status")}>装備と成長</button>
              <button onClick={onExit}>表紙へもどる</button>
            </div>
            <h3>準備中</h3>
            <ul>{LATER.map(([n, d]) => <li key={n}><b>{n}</b>{d}</li>)}</ul>
          </section>
        </div>
      )}
    </div>
  );
}
