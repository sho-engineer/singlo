// 凪ヶ浦を歩く。絵の中の道を進み、人と話し、施設に入り、落とし物を拾う
import { fonts } from "./later";
import React, { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Menu, Map, Backpack, Footprints, MessageCircle, DoorOpen, Search, X, BookOpen, UserRound, House, SlidersHorizontal } from "lucide-react";
import { townWord } from "./words";
import { townAi, townAsk } from "./aitalk";
import { cardOf } from "./cards";
import { loadSongs } from "./songbook";
import { WIDTH, PLACES, PEOPLE, TAPES, DOORS, lineOf, place, revive, textAt } from "./townmap";
import { puppet, sprite } from "./puppet";
import { callOf } from "./people";
import { Face } from "./ui";
import { still } from "./config";
import { levelOf, statsOf, nameOf } from "./hero";
import { LAY, picNames, segment, view, ahead, back, mark } from "./street";
import { TownMap } from "./TownMap";

const INK = "#11162c", GOLD = "#f3cf86";
const REACH = 72;
// n = 町の進みの数（save.js の progress）、away = 物語の都合で、いま町にいない人、chapter = 次に進むものが町の中にないときの案内
export function Town({ save, n, rain, goal, hint, chapter, away = [], onReach, onEnter, onMeet, onTape, onMove, onExit }) {
  const c = useRef(), st = useRef({ x: save.x ?? 1100, dir: 1, go: 0, to: null, walking: false });
  const [near, setNear] = useState(null), [talk, setTalk] = useState(null), [menu, setMenu] = useState(false), [edge, setEdge] = useState({});
  const live = useRef({}), quiet = still();
  live.current = { goal, talk, menu, save, near };
  useEffect(() => { townAsk(save.last); }, []);
  const known = (p) => !p.after || save.flags?.includes(p.after), folk = PEOPLE.filter((p) => !away.includes(p.id));

  // 次に立ち止まる場所（人・場所・落とし物）
  const stops = () => [...PLACES, ...folk, ...TAPES.filter((_, i) => !live.current.save.tapes?.includes(i))].map((p) => p.x).sort((a, b) => a - b);
  const ahead1 = (d) => { const x = st.current.x, l = stops(); return d > 0 ? l.find((v) => v > x + 40) : l.findLast((v) => v < x - 40); };
  const walkTo = (d) => { const x = ahead1(d); if (x != null) { st.current.to = x; st.current.then = null; } };

  useEffect(() => {
    const g = c.current.getContext("2d"), s = st.current;
    ["back_" + save.hero.slice(-1), "lolo", ...picNames(innerWidth > innerHeight * 0.9 ? "wide" : "tall", !rain), ...folk.map((p) => p.id)].forEach(sprite);
    const dawn = n === 4, lit = revive(n);
    fonts().then(() => document.fonts?.load('400 40px "Yuji First", "Yuji Boku"', PLACES.map((p) => p.sign || "").join("") + "第三倉庫")).catch(() => {});
    let raf, last = performance.now(), shown = "", saved = 0, step = 0, face = s.dir, turned = 0, lx = 345;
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
      if (!dx && s.to != null && !L.talk && !L.menu) { dx = Math.sign(s.to - s.x); if (Math.abs(s.to - s.x) < 8) { s.to = null; dx = 0; } }
      s.walking = !!dx;
      if (dx) { s.dir = dx; s.x = Math.max(20, Math.min(WIDTH - 40, s.x + dx * 300 * dt)); step += dt * 8.5; }
      if (dx && now - saved > 1500) { saved = now; onMove(Math.round(s.x)); }
      if (face !== s.dir) { face = s.dir; turned = now; }
      // 絵の、どこを見せるか。横長の画面では、横長の絵を画面いっぱいに使う
      const lay = w > h * 0.9 ? "wide" : "tall", M = LAY[lay], k = Math.max(w / M.U, h / M.H), vis = h / k, wide = w / k, flip = s.dir < 0, side = flip ? -1 : 1,
        top = lay === "wide" ? M.H - vis : Math.max(0, Math.min(M.H - vis, 505 - vis * 0.5)), feet = Math.min(M.foot, top + vis * 0.95), H = Math.min(M.size, vis * (lay === "wide" ? 0.62 : 0.74)), hx = flip ? M.U - M.hero : M.hero, left = Math.max(0, Math.min(M.U - wide, hx + side * 90 - wide / 2));
      g.setTransform(d, 0, 0, d, 0, 0);
      g.fillStyle = "#0d1733";
      g.fillRect(0, 0, w, h);
      g.setTransform(d * k, 0, 0, d * k, -left * k * d, -top * k * d);
      const { i, u } = segment(s.x), v = flip ? 1 - u : u, j = i + s.dir, openAt = (m) => !PLACES[m].closed && known(PLACES[m]), look = { flip, lit, dawn, dry: !rain };
      view(g, lay, i, { ...look, zoom: 1 + v ** 2.2 * 0.3, open: openAt(i) });
      if (v > 0.82 && PLACES[j]) view(g, lay, j, { ...look, zoom: 1, alpha: (v - 0.82) / 0.18, open: openAt(j) });
      // 目的地のしるし
      const at = L.goal && place(L.goal), far = at && (at.x - s.x) * s.dir;
      if (at && PLACES[i].id === at.id) {
        const [mx, my] = mark(lay, i, flip, dawn), y = my + (quiet ? 0 : Math.sin(t * 3.4) * 7);
        for (const [r, f] of [[22, INK], [18, GOLD], [13, INK], [7, "#ffe28a"]]) { g.fillStyle = f; g.beginPath(); g.moveTo(mx, y - r * 1.2); g.lineTo(mx + r, y); g.lineTo(mx, y + r * 1.2); g.lineTo(mx - r, y); g.fill(); }
      }
      // 人と落とし物。遠いものから順に
      const seen = [...folk.map((p) => ({ p, d: (p.x - s.x) * s.dir })), ...TAPES.map((q, m) => ({ q, n: m, d: (q.x - s.x) * s.dir })).filter((e) => !L.save.tapes?.includes(e.n))].filter((e) => e.d > -105 && e.d < 1100).sort((a, b) => b.d - a.d);
      let crowd = false;
      for (const e of seen) {
        const a = ahead(lay, e.d, feet, flip, e.q ? -88 : M.side * Math.min(1, H / M.size) + 8);
        if (a.alpha <= 0) continue;
        g.globalAlpha = a.alpha;
        if (e.p) { if (Math.abs(e.d) < 190) crowd = true; puppet(g, e.p.id, a.x, a.y, H * 0.98 * a.s, { t: t + e.p.x, dir: flip ? 1 : -1, still: quiet, alpha: a.alpha }); }
        else {
          const z = a.s * 1.5, y = a.y - 12 * z + (quiet ? 0 : Math.sin(t * 3 + e.n) * 3), l = g.createRadialGradient(a.x, y, 2, a.x, y, 46 * z);
          l.addColorStop(0, "rgba(255,206,110,.75)"); l.addColorStop(1, "rgba(255,190,90,0)");
          g.fillStyle = l; g.fillRect(a.x - 50 * z, y - 50 * z, 100 * z, 100 * z);
          g.fillStyle = "#ead3a4"; g.strokeStyle = INK; g.lineWidth = 2.5 * z; g.beginPath(); g.roundRect(a.x - 20 * z, y - 13 * z, 40 * z, 26 * z, 4 * z); g.fill(); g.stroke();
          g.fillStyle = "#2a2230"; g.fillRect(a.x - 13 * z, y - 6 * z, 26 * z, 9 * z);
        }
        g.globalAlpha = 1;
      }
      // 主人公とロロ
      const q = H / 466;
      if (L.save.flags?.includes("open")) { const want = side * (crowd ? -118 : 138); lx += (want - lx) * (quiet ? 1 : 0.07); puppet(g, "lolo", hx + lx * q, feet - (crowd ? 330 : 205) * q, 142 * q, { t, dir: 1, still: quiet, alpha: 0.999 }); }
      back(g, L.save.hero, hx, feet, H, step, s.walking && !quiet);
      g.setTransform(d, 0, 0, d, 0, 0);
      // 振り返ったときの、まばたき
      const blink = 1 - (now - turned) / 320;
      if (turned && blink > 0) { g.fillStyle = `rgba(6,10,28,${blink})`; g.fillRect(0, 0, w, h); }
      const sh = g.createLinearGradient(0, 0, 0, 190); sh.addColorStop(0, "rgba(6,12,34,.8)"); sh.addColorStop(1, "rgba(6,12,34,0)"); g.fillStyle = sh; g.fillRect(0, 0, w, 190);
      if (!quiet && rain && !dawn) { g.strokeStyle = "rgba(205,218,255,.26)"; g.lineWidth = 1; g.beginPath(); for (let n = 0; n < w / 7; n++) { const x = (n * 97.3) % w, y = ((t * (620 + (n % 7) * 70) + n * 131) % (h + 40)) - 30; g.moveTo(x, y); g.lineTo(x - 3, y + 15); } g.stroke(); }
      // 近くにあるもの
      const tape = TAPES.findIndex((o, m) => !L.save.tapes?.includes(m) && Math.abs(o.x - s.x) < 66), man = folk.find((p) => Math.abs(p.x - s.x) < REACH), pl = PLACES.find((p) => Math.abs(p.x - s.x) < Math.max(80, p.w * 0.42));
      const it = L.goal && pl?.id === L.goal ? { type: "goal", id: pl.id, name: pl.name } : tape >= 0 ? { type: "tape", id: tape, name: "テープ" } : man ? { type: "man", id: man.id, name: callOf(man.id, L.save.flags) } : pl ? { type: "place", id: pl.id, name: pl.name } : null;
      const key = JSON.stringify([it, ahead1(-1) == null, ahead1(1) == null, Math.sign(far || 0) * s.dir]);
      if (key !== shown) { shown = key; setNear(it); setEdge({ l: ahead1(-1) == null, r: ahead1(1) == null, goal: far ? Math.sign(at.x - s.x) : 0 }); }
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
    if (near.type === "man") { const p = PEOPLE.find((x) => x.id === near.id); onMeet(p.id); const song = save.last, more = townWord(p.id, song, song && (loadSongs().find((x) => x.title === song.title)?.hue || cardOf(song)?.hue), n, townAi(p.id, song)); return setTalk({ who: p.id, name: near.name, lines: more ? [more, ...lineOf(p, n)] : lineOf(p, n), i: 0 }); }
    const p = place(near.id);
    if (DOORS.includes(p.id) && known(p)) return onEnter(p.id);
    setTalk({ name: p.name, lines: [p.closed || (!known(p) ? "のれんの奥は、まだ暗い。" : textAt(p, n))], i: 0 });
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
  // 絵を押す: 右側で先の場所へ、左側で前の場所へ
  function tap(e) {
    if (talk) return next();
    const r = c.current.getBoundingClientRect();
    walkTo(e.clientX - r.left < r.width * 0.36 ? -1 : 1);
  }
  // 矢印: 軽く押すと次の場所まで、押し続けるとその間だけ歩く
  const hold = (d) => ({
    onPointerDown: (e) => { e.currentTarget.setPointerCapture(e.pointerId); st.current.to = null; st.current.go = d; st.current.since = performance.now(); },
    onPointerUp: () => { st.current.go = 0; if (performance.now() - st.current.since < 260) walkTo(d); },
    onPointerCancel: () => (st.current.go = 0), onContextMenu: (e) => e.preventDefault(),
    onKeyDown: (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); walkTo(d); } },
  });
  const { level } = levelOf(save.xp), hp = statsOf(save.xp, save.equip).hp, Icon = near?.type === "man" ? MessageCircle : near?.type === "tape" ? Search : DoorOpen;
  return (
    <div className="rpg town">
      <canvas ref={c} onPointerDown={tap} role="img" aria-label="凪ヶ浦の町" />
      <div className="town-ui">
        <div className="town-top">
          <button className="me-card" aria-label={`${nameOf(save)} レベル${level} マイページ`} onClick={() => onEnter("status")}><Face hero={save.hero} /><span><b>{nameOf(save)}<small>Lv.{level}</small></b><small>HP<em>{hp}/{hp}</em></small><i /></span></button>
          <button className="ring" aria-label="メニュー" onClick={() => setMenu("menu")}><Menu /></button>
        </div>
        {hint && <p className="goal"><b aria-hidden="true">!</b>{hint}</p>}
        {!hint && chapter && !talk && (chapter.go ? <button className="goal next" onClick={chapter.go}><BookOpen size={20} />{chapter.text}<ChevronRight size={20} /></button> : <p className="goal quiet">{chapter.text}</p>)}
      {talk ? (
        <div className="talkbox" onClick={next}><b className={"nm " + (talk.who || "")}>{talk.name}</b><p aria-live="polite">{talk.lines[talk.i]}</p><ChevronRight className="more" size={22} /></div>
      ) : (
        <>
        <div className="walk">
          <button aria-label="左へ歩く" disabled={edge.l} className={edge.goal < 0 ? "to" : ""} {...hold(-1)}><ChevronLeft size={28} /></button>
          <button aria-label="右へ歩く" disabled={edge.r} className={edge.goal > 0 ? "to" : ""} {...hold(1)}><ChevronRight size={28} /></button>
        </div>
        <div className="pad">
          <button className="ring" aria-label="町の案内" onClick={() => setMenu("map")}><Map /></button>
          {near ? <button className="go act" onClick={act}><Icon size={24} /><span>{near.type === "goal" ? "進む" : near.type === "man" ? "話す" : near.type === "tape" ? "拾う" : DOORS.includes(near.id) ? "店に入る" : "調べる"}<small>{near.name}</small></span></button> : <button className="go" onClick={() => walkTo(edge.goal || st.current.dir)}><Footprints size={24} /><span>歩く</span></button>}
          <button className="ring" aria-label="持ち物" onClick={() => onEnter("status")}><Backpack /></button>
        </div>
        </>
      )}
      </div>
      {menu === "map" && <TownMap x={st.current.x} goal={goal} known={known} onClose={() => setMenu(false)} onGo={(p) => { st.current.x = p.x; setTalk(null); setMenu(false); if (DOORS.includes(p.id) && p.id !== goal) onEnter(p.id); }} />}
      {menu === "menu" && (
        <div className="veil" onClick={(e) => e.target === e.currentTarget && setMenu(false)}>
          <section className="slip guide" role="dialog" aria-label="メニュー">
            <button className="x" aria-label="閉じる" onClick={() => setMenu(false)}><X /></button>
            <h2>メニュー</h2>
            <div className="spots">
              <button onClick={() => onEnter("status")}><UserRound size={20} />マイページ</button>
              <button onClick={() => setMenu("map")}><Map size={20} />町の案内</button>
              <button onClick={() => onEnter("settings")}><SlidersHorizontal size={20} />設定</button>
              <button onClick={onExit}><House size={20} />表紙へもどる</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
