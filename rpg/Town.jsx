// 凪ヶ浦を歩く。押した所へ歩き、人と話し、店に入り、道をえらんで次の場面へ行く
import React, { useEffect, useMemo, useRef, useState } from "react";
import { fonts } from "./later";
import { later, needed, seen } from "./queue";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Menu, Map as Chart, Backpack, Footprints, MessageCircle, DoorOpen, Search, X, BookOpen, UserRound, House, SlidersHorizontal, Bell, CassetteTape, Gift, MicVocal, Save } from "lucide-react";
import { townWord } from "./words";
import { townAi, townAsk } from "./aitalk";
import { cardOf } from "./cards";
import { loadSongs } from "./songbook";
import { FIELDS, PEOPLE, TAPES, VIEWS, fieldOf, links, roads, lineOf, moreOf, whereIs, bossAt, loloAt, place, revive, lampsAt, textAt } from "./townmap";
import { ERRANDS, XP, errandAt, stageOf, doing } from "./errands";
import { beside, clamp, gap, inside, route, stride, lens, tall, toward } from "./walk";
import { bring, puppet, sprite, walker, walkOf } from "./puppet";
import { callOf } from "./people";
import { Coming, Face, art } from "./ui";
import { still } from "./config";
import { amb } from "./amb";
import { levelOf, statsOf, nameOf, ITEMS } from "./hero";
import { paint, picOf, back } from "./street";
import { TownMap } from "./TownMap";
import { BOXES, OUT, outOf, outAt, boxOf, calm } from "./outside";
import { chest, ghost } from "./things";

const THING = ["tape", "bell", "box", "foe"], SIDE = { l: "左", r: "右", u: "奥", d: "手前" }, WAIT = 7000 /* 立ち止まってから、ロロが道を教えるまで */, INK = "#11162c", GOLD = "#f3cf86", ARROW = { l: ChevronLeft, r: ChevronRight, u: ChevronUp, d: ChevronDown };
const VERB = { goal: "進む", man: "話す", tape: "拾う", exit: "行く", door: "入る", spot: "調べる", bell: "たどる", box: "開ける", foe: "歌う" }, ICON = { goal: DoorOpen, man: MessageCircle, tape: Search, exit: Footprints, door: DoorOpen, spot: Search, bell: Bell, box: Gift, foe: MicVocal };
const RANK = { goal: 0, foe: 1, man: 1, tape: 2, bell: 2, box: 2, door: 3, spot: 3, exit: 4 };
// n = 町の進みの数（save.js の progress）、away = 物語の都合で、いま町にいない人、task = いまのミッション（go = すること、say = ロロのひとこと）、brief = いま受けたところか、chapter = 次に進むものが町の中にないときの案内、news = もどってきたとき、はじめに出すせりふ
export function Town({ save, n, rain, tune, goal, task, brief, chapter, away = [], news = null, onBoard, onTold, onBox, onFoe, onReach, onEnter, onMeet, onTape, onMove, onErrand, onExit }) {
  const dawn = n === 4, quiet = still(), start = FIELDS[save.where[0]] && save.where.slice(1).every(Number.isFinite) ? save.where : ["karaoke", 800, 790];
  const [fid, setFid] = useState(start[0]), [near, setNear] = useState(null), [talk, setTalk] = useState(news && { i: 0, lines: news }), [menu, setMenu] = useState(task && brief ? "task" : false), [led, setLed] = useState(false), [tip, setTip] = useState(""), [fading, setFading] = useState(false), [moved, setMoved] = useState(!!save.where[0]), [won, setWon] = useState(null);
  const c = useRef(), tags = useRef(), box = useRef(), live = useRef({}), said = useRef({});
  const field = useMemo(() => fieldOf(fid, dawn), [fid, dawn]);
  const st = useRef(null);
  if (!st.current) st.current = { field, pos: clamp(field.floor, [start[1], start[2]]), way: [], then: null, key: [0, 0], face: "back", dir: 1, step: 0, cam: null, fade: 1, spots: new Map(), roam: new Map(), safe: performance.now() + 2500, rest: performance.now(), first: performance.now() + 2500 /* はじめの案内 */ };
  useEffect(() => { onTold?.(); }, []);
  const known = (x) => !x.after || !!save.flags?.includes(x.after), mate = !!save.flags?.includes("wake"), song = save.last?.title || "あの歌", you = nameOf(save);
  const fill = (s) => s.replaceAll("{name}", you).replaceAll("{song}", song);
  // 町の外のノイズ。しばらくすると、また出てくる
  const [up, setUp] = useState(() => outAt(fid, save.won));
  useEffect(() => { setUp(outAt(fid, save.won)); if (!field.wild) return; const id = setInterval(() => setUp(outAt(fid, save.won)), 1000); return () => clearInterval(id); }, [fid]);
  // いまの場面にあるもの。同じ名前（key）で、札・動き・試験がつながる
  const items = useMemo(() => {
    const to = goal && place(goal).field, lead = to && toward(roads, fid, to), list = [];
    for (const s of field.spots) {
      if (s.only && s.id !== goal) continue;
      if (s.hide && !known(s)) continue;
      const g = s.id === goal && fid === to, go = s.go && known(s);
      list.push({ key: "spot:" + s.id, type: g ? "goal" : go || s.view ? "door" : s.who ? "man" : "spot", id: s.id, name: (!known(s) && s.veil) || s.name, pos: s.pos, at: s.at, spot: s, lead: go && lead === s.go });
    }
    for (const e of field.exits) if (known(e)) list.push({ key: "exit:" + e.to, type: "exit", id: e.to, name: FIELDS[fid].room ? "外へ" : FIELDS[e.to].name, pos: e.pos, dir: e.dir, at: e.at, lead: lead === e.to });
    for (const p of PEOPLE) { const [f, x, y] = whereIs(p, n) || []; if (f === fid && known(p) && !away.includes(p.id)) list.push({ key: "man:" + p.id, type: "man", id: p.id, name: callOf(p.id, save.flags), pos: field.on(x, y), person: p }); }
    TAPES.forEach((q, i) => { if (q.at[0] === fid && !save.tapes.includes(i)) list.push({ key: "tape:" + i, type: "tape", id: i, name: "落とし物", pos: field.on(q.at[1], q.at[2]) }); });
    for (const b of BOXES) if (b.at[0] === fid && !save.boxes.includes(b.id)) list.push({ key: "box:" + b.id, type: "box", id: b.id, name: "小さな箱", pos: field.on(b.at[1], b.at[2]) });
    if (up) { const id = up, x = OUT.find((o) => o.id === id), home = field.on(x.at[1], x.at[2]); list.push({ key: "foe:" + id, type: "foe", id, name: outOf(id, save).enemy, foe: outOf(id, save), home, pos: st.current.roam.get(id) || home }); }
    for (const e of ERRANDS) { const s = e.steps[stageOf(e, save)]; if (s?.only?.[0] === fid) list.push({ key: "spot:bell", type: "bell", id: "bell", name: "鈴の音", pos: field.on(s.only[1], s.only[2]) }); }
    for (const x of list) { x.errand = errandAt(x.type === "man" && x.person ? "man:" + x.id : `spot:${fid}:${x.id}`, save, n); if (x.id === "boss" && x.type === "man") x.errand ||= errandAt("man:shihan", save, n); }
    return list;
  }, [field, n, goal, save.tapes, save.errands, save.boxes, save.flags?.length, away.join(), up]);
  // 背景と主人公がそろうまで、幕を下ろしておく
  const front = [picOf(field, !rain || field.room), "back_" + save.hero.slice(-1), save.hero === "hero_f" ? "hero_f2" : "hero_m"], [here, setHere] = useState(() => front.every(seen)), [far, setFar] = useState(null);
  useEffect(() => { if (here) return; let off; needed(front.map((x) => bring(x, "high"))).then(() => off || setHere(true)); return () => { off = true; }; }, []);
  // 目的地までの道（場面の並び）と、いまの場面での次の一歩
  const way = useMemo(() => { const l = [fid], to = goal && place(goal).field; while (to && l.at(-1) !== to && l.length < 14) l.push(toward(roads, l.at(-1), to)); return l; }, [fid, goal]);
  const aim = items.find((x) => x.type === "goal") || items.find((x) => x.lead), dest = goal && place(goal).name, out = aim?.type === "exit", step1 = !aim ? "" : aim.type === "goal" ? `「${aim.name}」へ` : !out ? `「${aim.name}」の中へ` : field.room ? "外へ" : `${SIDE[aim.dir]}の「${aim.name}」へ`,
    route1 = !aim ? "" : aim.type === "goal" ? `「${aim.name}」のしるしが、目的地だよ。` : !out ? `${dest}は、「${aim.name}」の中だよ。` : field.room ? "いったん、外へ出よう。" : aim.name === dest || way.length === 2 ? `${dest}は、${SIDE[aim.dir]}の道の先だよ。` : `${dest}は、${SIDE[aim.dir]}の「${aim.name}」の先だよ。`;
  live.current = { items, talk, menu, tip, save, near, aim, led, dist: way.length, goal, fading: fading || !here, on: live.current.on };
  useEffect(() => { live.current.on = true; return () => { live.current.on = false; }; }, []);
  useEffect(() => { townAsk(save.last); }, []);
  useEffect(() => { st.current.field = field; for (const id of links(field.id)) later(() => bring(picOf(fieldOf(id, dawn), !rain || FIELDS[id].room), "low")); }, [field, rain]); // となりの場面の絵は、先に読んでおく

  // 場所の曲。町の外は夜の道の曲、道場は道場の曲。ノイズのそばでは、張りつめる。音のない浜では、曲も鳴らない
  const close = !!(near?.startsWith?.("foe:") || talk?.foe), music = field.id === "beach" ? null : close ? "dread" : field.wild ? "night" : field.id === "dojo" ? "dojo" : tune;
  useEffect(() => { amb.scene(field.air, rain && !field.room, music); if (field.wild) amb.warm(["dread"]); }, [field, rain, music]);
  const save1 = () => { const s = st.current; onMove([s.field.id, Math.round(s.pos[0]), Math.round(s.pos[1])]); };
  // 場面を移る。来た道の側から入る
  function travel(to, spot) {
    const s = st.current, from = s.field.id;
    if (live.current.fading) return;
    live.current.fading = true;
    setFading(true); setNear(null); s.key = [0, 0]; s.held = true; s.way = []; s.then = null; s.finger = null;
    const f = fieldOf(to, dawn), door = f.exits.find((e) => e.to === from), mark = f.spots.find((x) => (spot ? x.id === spot : x.go === from));
    const img = needed([bring(picOf(f, !rain || f.room), "high")]);
    if (!spot && FIELDS[from].room !== FIELDS[to].room) amb.se([to, from].includes("counter") ? "door" : "click");
    // 次の絵が届いてから、幕を開ける
    const enter = async () => {
      setFar(f.name); await img; if (!live.current.on) return; setFar(null);
      s.field = f; s.cam = null; s.safe = performance.now() + 1500; // 来てすぐは、おそわれない
      s.pos = (spot && mark?.pos) || door?.pos || mark?.pos || clamp(f.floor, [f.w / 2, 860]);
      const d = spot ? "d" : door?.dir || "u";
      s.face = d === "u" ? "front" : d === "d" ? "back" : "front"; s.dir = d === "l" ? 1 : d === "r" ? -1 : s.dir;
      // 入口から、一歩だけ中へ
      if (!spot) s.way = route(f.floor, s.pos, [s.pos[0] + (d === "l" ? 90 : d === "r" ? -90 : 0), s.pos[1] + (d === "u" ? 30 : d === "d" ? -45 : 0)]);
      s.rest = s.came = performance.now(); { const L = live.current, dst = L.goal && place(L.goal).field; let k = 1, at = to; while (dst && at !== dst && k < 14) { at = toward(roads, at, dst); k++; } s.astray = dst && k > L.dist && !L.led ? s.rest + 9000 : 0; }
      setFid(to); setFading(false); save1();
    };
    setTimeout(enter, quiet ? 0 : 230);
  }
  // ロロの案内: 目的地まで、場面をまたいで先に立って歩く。自分で歩きだしたら、そこでやめる
  useEffect(() => { onBoard?.(!!menu); return () => onBoard?.(false); }, [menu]);
  function guide() { if (!aim || talk || fading) return; setLed(true); setMenu(false); goTo(aim); }
  useEffect(() => { if (!led || fading || !here) return; const id = setTimeout(() => { const L = live.current; if (L.led && L.aim && !L.talk && !L.menu) goTo(L.aim); }, quiet ? 60 : 420); return () => clearTimeout(id); }, [fid, fading, here]);
  // 迷っていそうなとき（立ち止まったまま・目的地から遠ざかったとき）は、ロロのほうから道を教える
  useEffect(() => { const id = setInterval(() => { const s = st.current, L = live.current, now = performance.now(); if (L.talk || L.menu || L.fading) { if (!L.fading) s.rest = now; return setTip(""); } if (now - (s.came || 0) < 2300) return setTip(""); if (L.led) return setTip("led"); if (s.going) { s.rest = now; s.first = 0; } setTip(now < s.astray ? "back" : (s.first && now > s.first) || now - s.rest > WAIT ? "rest" : ""); }, 250); return () => clearInterval(id); }, []);
  // 押したものへ歩いていって、着いたら話す・入る・調べる
  function goTo(it) {
    const s = st.current, H = tall(s.field.size, it.pos[1]);
    setMoved(true); setTalk(null);
    // 人のとなり（来た側。床がせまければ、反対側）に立つ
    const side = Math.sign(s.pos[0] - it.pos[0]) || -1, both = [side, -side].map((d) => clamp(s.field.floor, [it.pos[0] + d * H * 0.46, it.pos[1] + 5])), wide = (q) => Math.abs(q[0] - it.pos[0]) > H * 0.28, clear = (q) => !items.some((o) => o.person && o !== it && Math.abs(o.pos[0] - q[0]) < H * 0.36 && Math.abs(o.pos[1] - q[1]) < 90), to = it.person ? both.find((q) => wide(q) && clear(q)) || both.find(wide) || both[0] : it.pos; // となりの人の前に、立たない
    s.finger = null;
    s.way = gap(s.pos, to) < 6 ? [] : route(s.field.floor, s.pos, to); s.then = it.key;
  }
  function meet(it) {
    const s = st.current, L = live.current, save = L.save;
    s.way = []; s.then = null; s.key = [0, 0];
    if (it.type === "exit") return travel(it.id);
    if (it.type === "goal") return onReach();
    setLed(false); save1();
    if (Math.abs(it.pos[0] - s.pos[0]) > 12) s.dir = Math.sign(it.pos[0] - s.pos[0]);
    if (it.type === "tape") { const q = TAPES[it.id]; onTape(it.id); amb.se("tape"); return setTalk({ i: 0, lines: [["", `テープを拾った。「${q.label}」`], ["", q.text]] }); }
    if (it.type === "box") return openBox(it);
    if (it.type === "foe") { s.dir = s.pos[0] - s.view.x < tall(s.field.size, s.pos[1]) * 0.7 ? 1 : (s.pos[0] - s.view.x) * s.view.k > c.current.clientWidth - tall(s.field.size, s.pos[1]) * s.view.k * 0.7 ? -1 : Math.sign(it.pos[0] - s.pos[0]) || 1; s.face = "front"; return setTalk({ i: 0, foe: true, lines: [["", `${it.name}が道をふさいだ。　目安 Lv.${it.foe.rec}`], ["lolo", `聴きたいのは……「${it.foe.theme}」、だって。`]], asks: [["歌う", () => onFoe(it.id)], ["離れる", () => { calm(it.id, 20); s.roam.delete(it.id); setUp(""); setTalk(null); }]] }); }
    const [e, step] = it.errand || [], said1 = said.current;
    if (it.type === "man") s.face = "front";
    // 寄り道。弁当は、わたすかどうかを選べる
    if (e && step.any) return setTalk({ i: 0, lines: [["", `${it.name}に弁当を渡す？`]], asks: [["渡す", () => run(e, step)], ["やめておく", () => chat(it)]] });
    if (e) return run(e, step, it.type === "man" && !save.met.includes(it.id) ? first(it) : []);
    if (it.type === "man") return chat(it);
    if (it.spot?.go && known(it.spot)) return travel(it.spot.go);
    if (it.spot?.view) return onEnter(it.spot.view);
    said1[it.key] = 1;
    setTalk({ i: 0, title: it.name, lines: [["", it.spot?.text ? textAt(it.spot, n) : it.id === "dojo" ? "階段の下は、まだ暗い。" : "のれんの奥は、まだ暗い。"]] });
  }
  const run = (e, step, before = []) => { step.se && amb.se(step.se); setTalk({ i: 0, lines: [...before, ...step.lines], errand: e, asks: step.ask?.map(([a, reply]) => [a, () => setTalk({ i: 0, lines: reply, errand: e })]) }); };
  // 宝箱。はじめて見つけたときは、ロロがわけを話す
  function openBox(it) {
    const b = boxOf(it.id), left = BOXES.length - save.boxes.length - 1, what = [`夜光貨 ${b.coin}枚`, b.item && `「${ITEMS[b.item].name}」`].filter(Boolean).join("と、");
    amb.se("box"); onBox(it.id);
    setTalk({ i: 0, found: true, lines: [...(save.boxes.length ? [] : [[mate ? "lolo" : "", "夜祭りの、見つけっこの箱だ。町の人がね、見つけた人のためにかくすんだよ。"]]), ["", `「${b.note}」　――${b.by}`], ["", `${what}が入っていた。　${left ? `あと${left}箱` : "ぜんぶ見つけた！"}`]] });
  }
  // はじめて話すときは、その話のせりふ。もう一度なら、暮らしのひとこと
  function first(it) {
    const song = live.current.save.last, p = it.person, more = p && townWord(p.id, song, song && (loadSongs().find((x) => x.title === song.title)?.hue || cardOf(song)?.hue), n, townAi(p.id, song)), who = p ? p.id : "shihan";
    if (p) onMeet(p.id);
    said.current[it.key] = 1;
    return [...(more ? [more] : []), ...(p ? lineOf(p, n) : bossAt(n))].map((t) => [who, t]);
  }
  function chat(it) {
    const k = said.current[it.key];
    if (!k) return setTalk({ i: 0, lines: first(it) });
    const list = it.person ? moreOf(it.person, n) : bossAt(n);
    said.current[it.key] = k + 1;
    setTalk({ i: 0, lines: [[it.person ? it.id : "shihan", list[(k - 1) % list.length]]] });
  }
  const lolo = () => { const say = loloAt(fid, n); setTalk({ i: 0, lines: [say && ["lolo", say], task && ["lolo", route1]].filter(Boolean), asks: task && [["案内してもらう", () => { setTalk(null); setLed(true); goTo(aim); }], ["自分で歩く", () => setTalk(null)]] }); };
  function next() {
    if (talk.i + 1 < talk.lines.length) return setTalk({ ...talk, i: talk.i + 1 });
    if (talk.asks) return;
    if (talk.errand) { const e = talk.errand, k = stageOf(e, save) + 1, done = k >= e.steps.length; onErrand(e.id, k, done ? XP : 0); if (done) { setWon(e.name); amb.se("done"); } }
    setTalk(null);
  }
  useEffect(() => { if (!won) return; const id = setTimeout(() => setWon(null), 4200); return () => clearTimeout(id); }, [won]);
  const act = () => { if (talk) return next(); const it = near && items.find((x) => x.key === near); if (it) meet(it); else if (mate) lolo(); };

  // ── 絵と動き ──
  useEffect(() => {
    const g = c.current.getContext("2d"), s = st.current, lit = revive(n), hero = save.hero === "hero_f" ? "hero_f2" : "hero_m";
    ["back_" + save.hero.slice(-1), hero, "lolo", "lolo_joy", ...walkOf(hero), "chest", "tape"].forEach((x) => sprite(x));
    fonts().then(() => document.fonts?.load('400 40px "Yuji First"', Object.values(FIELDS).map((f) => (f.sign || "") + f.name).join("") + "楽器工房豆腐")).catch(() => {});
    let raf, last = performance.now(), seen = "", stuck = 0, lx = 0, ly = 0.52, solid = [], talked = false, solidAt = 0, tick = 0;
    const world = (cx, cy) => { const r = c.current.getBoundingClientRect(), v = s.view; return [v.x + (cx - r.left) / v.k, v.y + (cy - r.top) / v.k]; };
    s.world = world;
    const frame = (now) => {
      if (!c.current) return; // 町を離れたあと
      raf = requestAnimationFrame(frame); tick++;
      const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000, L = live.current, f = s.field, w = c.current.clientWidth, h = c.current.clientHeight, d = Math.min(2, devicePixelRatio || 1);
      last = now;
      if (!w) return;
      if (c.current.width !== Math.round(w * d)) c.current.width = Math.round(w * d);
      if (c.current.height !== Math.round(h * d)) c.current.height = Math.round(h * d);
      // 歩く
      const H = tall(f.size, s.pos[1]), was = s.pos, busy = L.talk || L.menu || L.fading, v = 1.1 * H * dt;
      if (!busy) {
        const [kx, ky] = s.key;
        if (kx || ky) { const m = Math.hypot(kx, ky); s.way = []; s.then = null; s.pos = clamp(f.floor, [s.pos[0] + (kx / m) * v, s.pos[1] + ((ky / m) * v) / 2]);
          // 道のはしまで来て、まだ同じ方へ歩いていたら、次の場面へ
          if (gap(was, s.pos) < v * 0.5) { const off = (x) => [Math.abs(x.pos[0] - s.pos[0]), Math.abs(x.pos[1] - s.pos[1])], e = L.items.filter((x) => { if (x.type !== "exit" || !{ l: kx < 0, r: kx > 0, u: ky < 0, d: ky > 0 }[x.dir]) return false; const [a, b] = off(x); return "lr".includes(x.dir) ? a < 70 && b < 110 : a < H * 0.5 && b < 30; }).sort((a, b) => off(a)[0] - off(b)[0])[0]; if (e) travel(e.id); } }
        else {
          if (s.finger && now - s.finger.t > 200 && tick % 5 === 0) { s.then = null; s.way = route(f.floor, s.pos, world(s.finger.x, s.finger.y)); }
          [s.pos, s.way] = stride(s.pos, s.way, v);
          if (!s.way.length && s.then) { const it = L.items.find((x) => x.key === s.then); s.then = null; if (it) meet1.current(it); }
        }
      }
      // 町の外のノイズ: うろうろして、近づくと、ゆっくり寄ってくる。ふれたら、戦うかどうかをえらぶ
      for (const x of L.items) if (x.foe && L.talk?.foe) { const T = tall(f.size, s.pos[1]), to = [s.pos[0] + s.dir * T * 0.56, s.pos[1] + 4], u = quiet ? 1 : Math.min(1, dt * 7); x.pos = [x.pos[0] + (to[0] - x.pos[0]) * u, x.pos[1] + (to[1] - x.pos[1]) * u]; } // 向かい合う
      else if (x.foe && !busy && !quiet) {
        const T = tall(f.size, x.pos[1]), near = gap(x.pos, s.pos), hunt = near < T * 1.5 && now > s.safe, q = x.home[0] * 0.7, to = hunt ? s.pos : [x.home[0] + Math.sin(t * 0.45 + q) * 95, x.home[1] + Math.cos(t * 0.33 + q) * 14];
        x.pos = clamp(f.floor, stride(x.pos, [to], v * (hunt ? 0.42 : 0.22))[0]); s.roam.set(x.id, x.pos);
        if (hunt && near < T * 0.42 && !L.fading) { meet1.current(x); break; }
      }
      const mx = s.pos[0] - was[0], my = (s.pos[1] - was[1]) * 2, going = (s.going = Math.hypot(mx, my) > v * 0.12 && !busy);
      stuck = going ? 0 : stuck + dt;
      if (going) { s.step += dt * 13; if (Math.abs(mx) > Math.abs(my) * 0.25) s.dir = Math.sign(mx); s.face = my < -Math.abs(mx) * 0.35 ? "back" : "front"; if (s.pending !== true) s.pending = true; }
      else if (s.pending && stuck > 0.3) { s.pending = false; save1(); }
      // 絵のどこを見せるか（ノイズと向かい合うときは、ふたりのまん中）
      const [k, foot] = lens(w, h, f.w), vw = w / k, vh = h / k, mid = L.talk?.foe ? s.dir * tall(f.size, s.pos[1]) * 0.28 : 0, tx = Math.max(0, Math.min(f.w - vw, s.pos[0] + mid - vw / 2)), ty = Math.max(0, Math.min(1024 - vh, s.pos[1] - vh * foot));
      s.cam = s.cam && !quiet ? [s.cam[0] + (tx - s.cam[0]) * Math.min(1, dt * 7), s.cam[1] + (ty - s.cam[1]) * Math.min(1, dt * 7)] : [tx, ty];
      const [cx, cy] = s.cam;
      s.view = { x: cx, y: cy, k };
      g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = "#0d1733"; g.fillRect(0, 0, w, h);
      g.setTransform(d * k, 0, 0, d * k, -cx * k * d, -cy * k * d);
      paint(g, f, { dry: !rain || f.room, lit, lamps: lampsAt(n), t: quiet ? 0 : t });
      // 押した所のしるし
      if (s.ring && now - s.ring.t < 520) { const u = (now - s.ring.t) / 520, r = tall(f.size, s.ring.p[1]) * (0.05 + 0.09 * u); g.strokeStyle = `rgba(243,207,134,${0.9 * (1 - u)})`; g.lineWidth = 4; g.beginPath(); g.ellipse(s.ring.p[0], s.ring.p[1], r, r * 0.34, 0, 0, 7); g.stroke(); }
      // 目的地のしるし
      const aim = L.items.find((x) => x.type === "goal" || x.lead);
      if (aim) { const [x, y0] = aim.pos, y = y0 + (quiet ? 0 : Math.sin(t * 3.4) * 5) - 12, r = tall(f.size, y0) * 0.05; for (const [z, q] of [[1.3, INK], [1.05, GOLD], [0.72, INK], [0.4, "#ffe28a"]]) { g.fillStyle = q; g.beginPath(); g.moveTo(x, y - r * z * 1.25); g.lineTo(x + r * z, y); g.lineTo(x, y + r * z * 1.25); g.lineTo(x - r * z, y); g.fill(); } }
      // 人・落とし物・主人公。奥にいるものから順に。ノイズと向かい合うとき、ロロはノイズの上へ飛ぶ（うしろだと、画面の外に出る）
      const cast = [...L.items.filter((x) => x.person || THING.includes(x.type)), ...BOXES.filter((b) => b.at[0] === f.id && L.save.boxes.includes(b.id)).map((b) => ({ type: "box", open: true, pos: f.on(b.at[1], b.at[2]) })), { me: true, pos: s.pos }].sort((a, b) => a.pos[1] - b.pos[1] || (a.me ? 1 : -1));
      let by = null; // いちばん近くにいる人との、横の距離
      for (const e of cast) {
        const [x, y] = e.pos, T = tall(f.size, y);
        if (e.person) { if (Math.abs(x - s.pos[0]) < Math.abs(by ?? T)) by = x - s.pos[0]; puppet(g, e.id, x, y, T, { t: t + x, dir: Math.sign(s.pos[0] - x) || 1, still: quiet }); }
        else if (e.foe) { ghost(g, e.foe.foeArt, x, y, T, quiet ? 0 : t + x, s.pos[0] < x ? -1 : 1); }
        else if (e.type === "box") chest(g, x, y, T / 340, e.open, quiet ? 0 : t + x);
        else if (e.me) {
          if (mate) { const foe = !!L.talk?.foe, want = foe ? s.dir * 0.54 : beside(0.4 * (by !== null ? -Math.sign(by) || 1 : s.face === "back" ? 1 : -s.dir), x - cx, vw, T); lx += (want - lx) * (quiet ? 1 : 0.07); ly += ((foe ? 0.94 : 0.52) - ly) * (quiet ? 1 : 0.07); puppet(g, "lolo", x + lx * T, y - T * ly, T * 0.3, { t, dir: 1, still: quiet, alpha: 0.999, mood: L.talk?.found ? "lolo_joy" : "" }); }
          if (s.face === "back") back(g, save.hero, x, y, T, s.step, going && !quiet); else if (!going || quiet || !walker(g, hero, x, y, T, s.step, s.dir)) puppet(g, hero, x, y, T, { t: going ? s.step / 18 : t, dir: s.dir, action: going && !quiet ? "walk" : "idle", still: quiet });
        } else {
          const z = T / 340, yy = y - 16 * z + (quiet ? 0 : Math.sin(t * 3 + x) * 3), l = g.createRadialGradient(x, yy, 2, x, yy, 62 * z), bell = e.type === "bell";
          l.addColorStop(0, bell ? "rgba(150,240,220,.7)" : "rgba(255,206,110,.75)"); l.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = l; g.fillRect(x - 64 * z, yy - 64 * z, 128 * z, 128 * z);
          if (!bell) { const i = sprite("tape"), q = 62 * z; if (i.naturalWidth) g.drawImage(i, x - q / 2, yy - q * 0.35, q, (q * i.naturalHeight) / i.naturalWidth); }
        }
      }
      g.setTransform(d, 0, 0, d, 0, 0);
      const sh = g.createLinearGradient(0, 0, 0, 190); sh.addColorStop(0, "rgba(6,12,34,.8)"); sh.addColorStop(1, "rgba(6,12,34,0)"); g.fillStyle = sh; g.fillRect(0, 0, w, 190);
      if (!quiet && rain && !dawn && !f.room && !f.roof) { g.strokeStyle = "rgba(205,218,255,.26)"; g.lineWidth = 1; g.beginPath(); for (let n = 0; n < w / 7; n++) { const x = (n * 97.3) % w, y = ((t * (620 + (n % 7) * 70) + n * 131) % (h + 40)) - 30; g.moveTo(x, y); g.lineTo(x - 3, y + 15); } g.stroke(); }
      // 場面の移りかわり
      s.fade = quiet ? 0 : Math.max(0, Math.min(1, s.fade + (L.fading ? dt / 0.2 : -dt / 0.28)));
      if (s.fade) { g.fillStyle = `rgba(6,10,28,${s.fade})`; g.fillRect(0, 0, w, h); }
      // 近くにあるもの
      const it = L.fading ? null : L.items.map((x) => [x, gap(x.pos, s.pos)]).filter(([x, q]) => q < Math.max(74, tall(f.size, x.pos[1]) * (x.person || x.foe ? 0.66 : x.type === "exit" ? 0.3 : 0.42))).sort((a, b) => RANK[a[0].type] - RANK[b[0].type] || a[1] - b[1])[0]?.[0].key || null;
      if (it !== seen) { seen = it; setNear(it); }
      // 札: 人の頭の上・入口・道のさき。画面の外のものは、はしに寄せて矢印にする。重なるときは、上へずらす
      if (!!L.talk !== talked) { talked = !!L.talk; solidAt = 0; s.spots.clear(); } // 話しおわったら、待たずに置き直す
      if (now - solidAt > 400) { solidAt = now; const o = c.current.getBoundingClientRect();
        // 名前とミッションの札（と「手に入れた」の知らせ）が、立っている人の顔や体にかかるときは、横の空いた所へよける。横長の画面だけ（縦長では、頭より上にある）。場所の名前が出ている間は、重なるので動かさない
        if (w > h) {
          const cards = [...box.current.querySelectorAll(".me-card, .goal")].map((x) => { const r = x.getBoundingClientRect(), m = parseFloat(getComputedStyle(x).translate) || 0; return [r.left - o.left - m, r.top - o.top, r.right - o.left - m, r.bottom - o.top]; }).filter((r) => r[2] > r[0]), wide = Math.max(0, ...cards.map((r) => r[2]));
          const folk = [[...s.pos, 0.17], ...L.items.filter((x) => x.person || x.foe).map((x) => [...x.pos, x.foe ? 0.3 : 0.17])].map(([x, y, q]) => { const T = tall(f.size, y) * k, X = (x - cx) * k, Y = (y - cy) * k; return [X - T * q, Y - T, X + T * q, Y - T * 0.36]; });
          const hit = (d) => cards.reduce((n, [a, b, c, e]) => folk.reduce((m, [p, q, r, t]) => m + Math.max(0, Math.min(c + d, r) - Math.max(a + d, p) - 4) * Math.max(0, Math.min(e, t) - Math.max(b, q) - 4), n), 0);
          const titled = box.current.querySelector(".placard")?.getAnimations?.().length > 0; let best = 0, low = titled ? 0 : hit(0); if (low && s.dodge && !hit(s.dodge)) best = s.dodge; else for (let d = 20; low && d + wide < w - 84; d += 20) { const n = hit(d); if (n < low * 0.7) { low = n; best = d; } }
          if (best !== s.dodge) { s.dodge = best; box.current.parentElement.style.setProperty("--dodge", best + "px"); }
        } else if (s.dodge) { s.dodge = 0; box.current.parentElement.style.removeProperty("--dodge"); }
        solid = [...box.current.querySelectorAll(".me-card, .town-top .ring, .goal, .howto, .found, .pad > *")].map((x) => { const r = x.getBoundingClientRect(); return [r.left - o.left - 4, r.top - o.top - 4, r.right - o.left + 4, r.bottom - o.top + 4]; }); const q = box.current.querySelector(".placard"), r = q && +getComputedStyle(q).opacity > 0.2 && document.createRange(); s.sign = null; if (r) { r.selectNodeContents(q); const z = r.getBoundingClientRect(); s.sign = [z.left - o.left - 4, z.top - o.top - 2, z.right - o.left + 4, z.bottom - o.top + 2]; } }
      const face = (x, y, H, q) => { const X = (x - cx) * k, Y = (y - cy) * k, T = H * k; return [X - T * q, Y - T - 2, X + T * q, Y - T * 0.6]; }; // 顔に札をかけない（主人公は、立ち止まっているとき）
      const taken = [...solid, ...L.items.filter((x) => x.person).map((x) => face(...x.pos, tall(f.size, x.pos[1]), 0.12)), ...(s.way.length || s.finger || s.key[0] || s.key[1] ? [] : [face(...s.pos, tall(f.size, s.pos[1]), 0.13)])], byKey = new Map([...tags.current.children].map((x) => [x.dataset.key, x]));
      const still = !(s.way.length || s.finger || s.key[0] || s.key[1]), body = (x, y, H, q, top = 1, foot = 0) => [(x - cx) * k - H * k * q, (y - cy) * k - H * k * top, (x - cx) * k + H * k * q, (y - cy) * k - H * k * foot]; // 道の札は、立っている人の体やロロにも重ねない
      const bodies = [...L.items.filter((x) => x.person).map((x) => body(...x.pos, tall(f.size, x.pos[1]), 0.2)), ...L.items.filter((x) => x.type === "box" || x.type === "tape").map((x) => body(...x.pos, tall(f.size, x.pos[1]), 0.16, 0.26)), ...(still ? [body(...s.pos, tall(f.size, s.pos[1]), 0.2)] : []), ...(still && mate ? [body(s.pos[0] + lx * tall(f.size, s.pos[1]), s.pos[1], tall(f.size, s.pos[1]), 0.13, 0.84, 0.46)] : [])];
      const folk = L.items.filter((x) => x.person).map((x) => body(...x.pos, tall(f.size, x.pos[1]), 0.21));
      for (const x of [...L.items].sort((a, b) => (a.key === seen ? -1 : b.key === seen ? 1 : RANK[a.type] - RANK[b.type]))) {
        const el = byKey.get(x.key);
        if (!el) continue;
        const T = tall(f.size, x.pos[1]), far = !(f.room || x.type === "exit" || x.type === "door" || x.type === "goal" || x.lead || x.errand), [ax, ay] = x.person || x.foe ? [x.pos[0], x.pos[1] - T - 24 / k] : x.at || (x.type === "exit" ? { d: [x.pos[0], 912], u: [x.pos[0], x.pos[1] - T * 0.75], l: [x.pos[0], x.pos[1] - T * 0.5], r: [x.pos[0], x.pos[1] - T * 0.5] }[x.dir] : [x.pos[0], x.pos[1] - T * (x.type === "box" ? 0.36 : 0.3)]);
        const W = el.offsetWidth, Q = el.offsetHeight, px = (ax - cx) * k, py = (ay - cy) * k, off = px < -W * 0.2 ? -1 : px > w + W * 0.2 ? 1 : 0, X0 = Math.max(W / 2 + 8, Math.min(w - W / 2 - 8, px)), gone = (off && far) || (x.type === "box" && gap(x.pos, s.pos) > T * 1.3) || (L.tip && w < 360 && h < 620 && !x.person && !x.lead && !/goal|exit|foe/.test(x.type)), show = (m) => { if (el.dataset.off !== m) el.dataset.off = m; }; // 宝箱の札は、近くまで行ってから。とても小さい画面では、ロロが道を教えている間、行き先のほかの札をしまう
        if (gone) { show("far"); el.style.transform = `translate(${(X0 - W / 2).toFixed(1)}px, ${Math.max(8, Math.min(h - Q - 10, py - Q / 2)).toFixed(1)}px)`; continue; }
        let X = X0, Y = Math.max(Q / 2 + 8, Math.min(h - Q / 2 - 10, py)); const Y0 = Y;
        const wall = x.key === seen && s.sign ? [...taken, s.sign] : taken, hit = (y) => wall.find(([a, b, c, d]) => X + W / 2 > a && X - W / 2 < c && y + Q / 2 > b && y - Q / 2 < d);
        let set = false; if (x.type === "exit" && /[lr]/.test(x.dir)) { const free = (y) => y > Q / 2 + 6 && y < h - Q / 2 - 8 && ![...taken, ...bodies].some(([a, b, c, d]) => X + W / 2 > a && X - W / 2 < c && y + Q / 2 > b && y - Q / 2 < d); for (let m = 0; m < 300; m += 6) { const y = free(Y + m) ? Y + m : free(Y - m) ? Y - m : null; if (y !== null) { Y = y; set = true; break; } } }
        for (let m = 0, dir = -1, q; m < 14 && (q = hit(Y)); m++) { Y = dir < 0 ? q[1] - Q / 2 - 1 : q[3] + Q / 2 + 1; if (Y < Q / 2 + 6) { dir = 1; Y = q[3] + Q / 2 + 1; } }
        // 上下にずらすだけでは置けないときや、遠くまで飛んでしまうとき（低い画面）は、もとの場所にいちばん近い空きを、横にも探す
        if (hit(Y) || Y > h - Q / 2 - 6 || (!set && Math.abs(Y - Y0) > 96)) { let best = null; for (let v = Q / 2 + 8; v < h - Q / 2 - 8; v += 8) for (let u = W / 2 + 8; u <= w - W / 2 - 8; u += 12) { const over = ([a, b, c, d]) => u + W / 2 > a && u - W / 2 < c && v + Q / 2 > b && v - Q / 2 < d, z = Math.hypot(u - X0, v - Y0) + (bodies.some(over) ? 60 : 0); if ((!best || z < best[0]) && !wall.some(over)) best = [z, u, v]; } if (best) [, X, Y] = best; }
        // 立っている人・主人公・ロロの体にかかる札は、すぐ近く（なにの札か分かる所）で、いちばんかからない所へよける
        if (!x.person && !x.foe) {
          const lap = (u, v) => bodies.reduce((n, [a, b, c, d]) => { const m = Math.min(u + W / 2, c) - Math.max(u - W / 2, a); return m > 2 && v + Q / 2 > b + 2 && v - Q / 2 < d - 2 ? n + m : n; }, 0), now0 = lap(X, Y);
          if (now0) { const R = x.key === seen || (x.type === "exit" && !set) || (x.type === "door" && h < 360) ? 126 : 62; let best = [2 * now0, X, Y]; for (let v = R > 62 ? -96 : -48; v <= (R > 62 ? 96 : 48); v += 8) for (let u = -R; u <= R; u += 6) { const far = Math.hypot(u, v), m = X + u, n = Y + v; if (far > R || far >= best[0] || m - W / 2 < 8 || m + W / 2 > w - 8 || n - Q / 2 < 8 || n + Q / 2 > h - 8 || wall.some(([a, b, c, d]) => m + W / 2 > a && m - W / 2 < c && n + Q / 2 > b && n - Q / 2 < d)) continue; const z = far + 2 * lap(m, n); if (z < best[0] - 1) best = [z, m, n]; } [, X, Y] = best; }
          if (now0 && x.key !== seen && !x.lead && /spot|tape|box/.test(x.type) && lap(X, Y) > 24) { show("far"); el.style.transform = `translate(${(X - W / 2).toFixed(1)}px, ${(Y - Q / 2).toFixed(1)}px)`; continue; } // どこへ置いても人にかかる小物の札は、主人公が動くまでしまう
        }
        // 人の体に、はしだけがかかる札は、横へ少しよける
        if (!x.person && !x.foe) for (const [a, b, c, d] of folk) { if (X + W / 2 <= a || X - W / 2 >= c || Y + Q / 2 <= b || Y - Q / 2 >= d) continue; const l = X + W / 2 - a, r = c - X + W / 2, go = l < r ? -l - 2 : r + 2, was = X; if (Math.abs(go) > 44) continue; X += go; if (X - W / 2 < 6 || X + W / 2 > w - 6 || hit(Y)) X = was; }
        const [a1, b1, c1, d1] = (x.key !== seen && s.sign) || []; show(X + W / 2 > a1 && X - W / 2 < c1 && Y + Q / 2 > b1 && Y - Q / 2 < d1 ? "far" : String(off)); // 地名が出ている間は、そこにかかる札を待たせる
        taken.push([X - W / 2, Y - Q / 2, X + W / 2, Y + Q / 2]);
        const old = s.spots.get(x.key), same = old && old.f === f.id && !quiet, u = Math.min(1, dt * 12), y = same ? old.y + (Y - old.y) * u : Y, slip = same ? old.slip + (X - X0 - old.slip) * u : X - X0;
        s.spots.set(x.key, { y, slip, f: f.id });
        el.style.transform = `translate(${(X0 + slip - W / 2).toFixed(1)}px, ${(y - Q / 2).toFixed(1)}px)`;
      }
    };
    raf = requestAnimationFrame(frame);
    const home = box.current.parentElement;
    return () => { cancelAnimationFrame(raf); home.style.removeProperty("--dodge"); s.dodge = 0; save1(); };
  }, [n, save.hero, mate, rain]);
  const meet1 = useRef(); meet1.current = meet;

  // キーボード: 矢印か WASD で歩き、Enter で話す・入る
  useEffect(() => {
    const dirs = { ArrowLeft: [0, -1], a: [0, -1], ArrowRight: [0, 1], d: [0, 1], ArrowUp: [1, -1], w: [1, -1], ArrowDown: [1, 1], s: [1, 1] };
    const dn = (e) => {
      if (e.target.closest("input") || menu) return;
      const m = dirs[e.key];
      if (!e.repeat) st.current.held = false;
      if (m && st.current.held) return e.preventDefault(); // 場面が変わったら、いちど指を離すまで歩かない（行ったり来たりしないように）
      if (m) { st.current.key[m[0]] = m[1]; setMoved(true); setLed(false); e.preventDefault(); }
      if ((e.key === "Enter" || e.key === " ") && !e.repeat && !e.target.closest("button")) { e.preventDefault(); act(); }
    }, up = (e) => { const m = dirs[e.key]; if (m && st.current.key[m[0]] === m[1]) st.current.key[m[0]] = 0; }, lose = () => { st.current.key = [0, 0]; st.current.finger = null; };
    addEventListener("keydown", dn); addEventListener("keyup", up); addEventListener("blur", lose);
    return () => { removeEventListener("keydown", dn); removeEventListener("keyup", up); removeEventListener("blur", lose); };
  });
  // 絵を押す: そこへ歩く。人を押したら、話しに行く。押したまま動かすと、ついてくる
  const press = (e) => {
    if (talk) return next();
    const s = st.current, p = s.world(e.clientX, e.clientY), man = items.find((x) => { const T = tall(s.field.size, x.pos[1]); const big = x.person || x.foe; return (big || THING.includes(x.type)) && Math.abs(p[0] - x.pos[0]) < T * (big ? 0.2 : 0.14) && p[1] < x.pos[1] + 12 && p[1] > x.pos[1] - T * (big ? 1.02 : 0.2); });
    // 床の外（戸や棚）を押したら、そこを調べに行く
    const door = !inside(s.field.floor, p) && items.filter((x) => !x.person && x.type !== "exit" && x.at).map((x) => [x, Math.min(Math.hypot(p[0] - x.at[0], p[1] - x.at[1]), Math.hypot(p[0] - x.pos[0], p[1] - x.pos[1] + tall(s.field.size, x.pos[1]) * 0.5))]).filter(([x, q]) => q < tall(s.field.size, x.pos[1]) * 0.42).sort((a, b) => a[1] - b[1])[0]?.[0];
    setMoved(true); setLed(false);
    if (man || door) return goTo(man || door);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    s.key = [0, 0]; s.then = null; s.way = route(s.field.floor, s.pos, p); s.finger = { x: e.clientX, y: e.clientY, t: performance.now() }; s.ring = { p: clamp(s.field.floor, p), t: performance.now() };
  };
  const drag = (e) => { const f = st.current.finger; if (f) { f.x = e.clientX; f.y = e.clientY; } }, lift = () => { st.current.finger = null; };

  const { level } = levelOf(save.xp), hp = statsOf(save.xp, save.equip).hp, one = near && items.find((x) => x.key === near), Icon = one ? ICON[one.type] : MessageCircle, line = talk?.lines[talk.i], last = talk && talk.i + 1 >= talk.lines.length, side = doing(save, n);
  const called = (who) => (who === "me" ? you : who === "shop" ? "八百屋" : who ? callOf(who, save.flags) : talk.title);
  return (
    <div className={"rpg town" + (fading || !here ? " is-fading" : "")} ref={box}>
      {(far || !here) && <Coming to={far || field.name} />}
      <canvas ref={c} onPointerDown={press} onPointerMove={drag} onPointerUp={lift} onPointerCancel={lift} role="img" aria-label={`${field.name}。押した場所へ歩きます`} />
      <div className={"tags" + (talk ? " is-talking" : "")} ref={tags} role="group" aria-label="ここにいる人と、行ける場所">
        {items.map((x) => { const A = x.type === "exit" ? ARROW[x.dir] : x.type === "man" ? null : x.type === "tape" ? CassetteTape : ICON[x.type]; return (
          <button key={x.key} data-key={x.key} data-off="0" className={"tag t-" + x.type + (x.lead || x.type === "goal" ? " lead" : "") + (x.errand ? " favor" : "") + (x.key === near ? " on" : "")} aria-label={x.name === "外へ" ? "外へ出る" : x.name.endsWith("する") ? x.name : x.name + { exit: "へ行く", man: "と話す", door: "に入る", goal: "へ進む", tape: "を拾う", spot: "を調べる", bell: "をたどる", box: "を開ける", foe: "と歌で戦う" }[x.type]} onClick={() => { setLed(false); goTo(x); }}>
            {A && <A size={16} />}<span>{x.name}</span></button>); })}
      </div>
      <div className="town-ui">
        <div className="town-top">
          <button className="me-card" aria-label={`${you} レベル${level} マイページ`} onClick={() => onEnter("status")}><Face hero={save.hero} /><span><b><bdi>{you}</bdi><small>Lv.{level}</small></b><small>HP<em>{hp}/{hp}</em></small><i /></span></button>
          <button className="ring" aria-label="メニュー" onClick={() => setMenu("menu")}><Menu /></button>
        </div>
        {task && <button className="goal task" disabled={!!talk} aria-label={`ミッション。${task.go}。押すと、ロロが案内します`} onClick={guide}><b aria-hidden="true">!</b><span><small>ミッション</small>{task.go}{step1 && <em>{step1}<ChevronRight size={15} aria-hidden="true" /></em>}</span></button>}
        {!task && chapter && !talk && (chapter.go ? <button className="goal next" onClick={chapter.go}><BookOpen size={20} />{chapter.text}<ChevronRight size={20} /></button> : <p className="goal quiet">{chapter.text}</p>)}
        <p className={"placard" + (talk ? " hush" : "")} key={fid} role="status">{field.name}</p>
        {won && <p className="found" role="status">寄り道「{won}」を終えた　経験値 +{XP}</p>}
        {tip && !talk && mate && (task && aim ? <button className="howto lolotip" onClick={guide} disabled={tip === "led"}><img src={art("lolo")} alt="ロロ" /><span role="status">{tip === "led" ? "こっちだよ。ついてきて！" : <>{!moved ? <span className="walkword">行きたい場所を押すと、歩けるよ。</span> : tip === "back" ? <span className="walkword">目的地から、はなれてるよ。</span> : ""}{route1}</>}{tip !== "led" && <em>案内してもらう</em>}</span></button>
          : !moved ? <p className="howto lolotip"><img src={art("lolo")} alt="ロロ" /><span>行きたい場所を押すと、歩けるよ。</span></p> : chapter?.go && tip === "rest" ? <p className="howto lolotip"><img src={art("lolo")} alt="ロロ" /><span>上の<span className="nb">「{chapter.text}」を</span>押すと、<span className="nb">話が進むよ。</span></span></p> : null)}
        {talk ? (
          <>
            {last && talk.asks && <div className={"asks" + (talk.foe ? " duo" : "")}>{talk.asks.map(([a, f]) => <button key={a} onClick={f}>{a}</button>)}</div>}
            <div className={"talkbox" + (line[0] ? " by-" + line[0] : " narr")} onClick={next}>{called(line[0]) && <b className={"nm " + line[0]}>{called(line[0])}</b>}<p aria-live="polite">{fill(line[1])}</p>{!(last && talk.asks) && <ChevronRight className="more" size={22} />}</div>
          </>
        ) : (
          <div className="pad">
            <button className="ring" aria-label="町の案内" onClick={() => setMenu("map")}><Chart /></button>
            {(one || mate) && <button className="go act" onClick={act}><Icon size={24} /><span>{one ? VERB[one.type] : "話す"}<small>{one ? one.name : "ロロ"}</small></span></button>}
            <button className="ring" aria-label="持ち物" onClick={() => onEnter("status")}><Backpack /></button>
          </div>
        )}
      </div>
      {menu === "map" && <TownMap at={fid} goal={goal} known={known} onClose={() => setMenu(false)} onGo={(p) => { setTalk(null); setMenu(false); if (VIEWS[p.id] && p.id !== goal) return onEnter(VIEWS[p.id]); travel(p.field, p.id); }} />}
      {menu === "task" && (
        <div className="veil" onClick={(e) => e.target === e.currentTarget && setMenu(false)}>
          <section className="slip guide mission" role="dialog" aria-label="次のミッション">
            <small>次のミッション</small>
            <h2>{task.go}</h2>
            <p className="lolosay"><img src={art("lolo")} alt="ロロ" /><span>{task.say}</span></p>
            {way.length > 1 && <ol className="mway" aria-label="道順">{way.map((f, i) => <li key={f}>{i === 0 && <small>現在地</small>}{i === way.length - 1 && <small>目的地</small>}{FIELDS[f].name}</li>)}</ol>}
            <p className="fine">寄り道をしてもかまいません。迷ったときは、ロロが案内します。</p>
            <button className="go" autoFocus onClick={() => { st.current.first = performance.now() + 1500; setMenu(false); }}><Footprints size={21} />出発する</button>
          </section>
        </div>
      )}
      {menu === "menu" && (
        <div className="veil" onClick={(e) => e.target === e.currentTarget && setMenu(false)}>
          <section className="slip guide" role="dialog" aria-label="メニュー">
            <button className="x" aria-label="閉じる" onClick={() => setMenu(false)}><X /></button>
            <h2>メニュー</h2>
            {side.length > 0 && <ul className="sides" aria-label="寄り道">{side.map((e) => <li key={e.id}><b>{e.name}</b>{e.hint}</li>)}</ul>}
            <div className="spots">
              <button onClick={() => onEnter("save")}><Save size={20} />セーブ</button>
              <button onClick={() => onEnter("status")}><UserRound size={20} />マイページ</button>
              <button onClick={() => setMenu("map")}><Chart size={20} />町の案内</button>
              <button onClick={() => onEnter("settings")}><SlidersHorizontal size={20} />設定</button>
              <button onClick={onExit}><House size={20} />表紙へ戻る</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
