import "./zero.css"; import "./first.css";
import { World, depth, still, mixCam } from "./world.js";
import DEPTHS from "./depths.js";
import * as P from "./paint.js";
import { T, LANG, TEXT, STATIONS, setLang, fit, fill, wording, heroName, CAPTIONS, ITEMS, CLOCK, TAPES, SKILLS } from "./content.js";
import * as C from "./count.js"; import { dial } from "./dial.js"; import { notebook, setTab } from "./note.js";
import { watch, phrase, even, later } from "./wrap.js";
import { Voice } from "./voice.js";
import { Sound } from "./sound.js";
import { steady } from "../rpg/tz.js"; import { typing } from "../rpg/typing.js"; steady(); typing();

const $ = (s) => document.querySelector(s), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, lerp = (a, b, t) => a + (b - a) * t;
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const files = import.meta.glob("./img/*", { eager: true, query: "?url", import: "default" }), url = (n) => files[`./img/${n}.webp`] || files[`./img/${n}.png`];
const END = 18, ROOM = [8.9, 13.6], TITLE = 17.4;

// ---- 見つけたものは、カメラの位置とは別に、この端末の中だけに残す
const KEY = "sabi-zero", blank = () => ({ found: [], tapes: [], lit: false, met: false, again: false, guided: false, quiet: false, hero: "f" });
const ask = new URLSearchParams(location.search), LK = "sabi-zero-lang"; let kept = null; try { kept = localStorage.getItem(LK); } catch { /* 同上 */ } const WEB = /^http/.test(location.protocol), PATH = /^\/(?:([a-z]{2})(?:\/(?:index\.html)?)?)?$/, inUrl = WEB && location.pathname.match(PATH)?.[1]; setLang(fit(ask.get("lang")) || fit(inUrl) || fit(kept) || (navigator.languages || [navigator.language]).map(fit).find(Boolean) || "en");
let mem = blank(); try { mem = { ...blank(), ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch { /* 保存できない端末でも遊べる */ }
if (mem.lit || mem.met) mem.again = true;
if (/^[mf]$/.test(ask.get("hero"))) mem.hero = ask.get("hero");
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* 同上 */ } };
const find = (id) => { C.hit("item"); C.hit("item:" + id); if (!mem.found.includes(id)) { mem.found.push(id); save(); } };

const gl = $("#gl"), ink = $("#ink"), g = ink.getContext("2d"), world = new World(gl), sound = new Sound(), still0 = matchMedia("(prefers-reduced-motion: reduce)");
const s = { p: 0, q: 0, look: 0, look2: 0, a: 0, item: null, f: 0, auto: null, stack: [], ch: -1, tv: { on: false, ch: -1, ep: 0, at: 0 }, tape: null, slot: 0, flip: 0, flipTo: 0, lit: mem.lit ? 1 : 0, g: 0, level: 0, awake: mem.met ? 1 : 0, idle: 0, call: null, pan: 0 };
let W = 1, H = 1, U = 600, dpr = 1, t = 0, calm = still0.matches || world.soft, drawn = ""; still0.addEventListener?.("change", (e) => (calm = e.matches || world.soft));
const portrait = () => H > W, vis = () => { const k = world.unit(W, H); return [W / k, H / k]; };

// ---- 絵の点の奥行き
const grid = {}; for (const k in DEPTHS) grid[k] = Uint8Array.from(atob(DEPTHS[k]), (c) => c.charCodeAt(0));
const Zat = (scene, x, y) => depth(scene, grid[scene][clamp(Math.floor(y / 16), 0, 63) * 96 + clamp(Math.floor(x / 16), 0, 95)] / 255);
const CK = { x: 795.5, y: 192.5 }, Zc = Zat("room", 795, 192), Ztv = Zat("room", 738, 425), Zd = Zat("room", 760, 712), Zp = Zat("room", 1040, 60), Zs = Zat("room", 1235, 330), Zw = Zat("room", 560, 380);
// [左, 上, 右, 下, 奥行き]。押せる範囲は、絵と同じ place() で毎フレーム置き直す
const SPOT = { tag: [0, 0, 0, 0, 1], clock: [672, 48, 918, 316, Zc], window: [536, 185, 636, 490, Zw], tv: [668, 366, 826, 546, Ztv], photo: [972, 186, 1098, 280, Zp], lolo: [868, 296, 1030, 500, 2.3], deck: [555, 648, 1000, 930, Zd], note: [366, 768, 548, 872, Zat("room", 455, 822)], remote: [1040, 716, 1156, 782, Zat("room", 1098, 748)], dojo: [1150, 118, 1322, 645, Zs] };

// ---- カメラ
function route(scene, p) {
  if (scene === "dawn" || scene === "rain") { if (p > 16) return { ...still(), z: .04, f: 1 + .05 * smooth(16.9, 18, p) }; const k = smooth(-.6, 5.6, p); return { ...still(), z: .1 * k, f: 1 + .24 * k }; } // 絵ぜんたいが、そろって近づく（手前の水面だけが迫らないように、前進はわずか）
  if (scene === "street") {
    const [vw] = vis(), sign = world.aim(674, 350, Zat("street", 700, 330), 1.5, 0, .12, .62), door = world.aim(712, 540, Zat("street", 712, 540), Math.max(4, vw * 2.4), 0, 0, .5); let c = { ...still(), z: -.04 };
    c = mixCam(c, sign, smooth(4.9, 6.7, p)); c = mixCam(c, door, smooth(6.5, 8.0, p) ** 1.3); return c;
  }
  const lolo = world.aim(952, 400, 2.3, 1.42, 0, portrait() ? .16 : .1, .5); let c = { ...still(), z: lerp(-.22, portrait() ? .1 : -.06, smooth(7.8, 9.9, p)) + .05 * smooth(9.9, 11.9, p) }; c = mixCam(c, lolo, smooth(11.8, 12.6, p) * (1 - smooth(13.7, 14.6, p))); return c;
}
const LOOK = () => { const [vw] = vis(); return clamp(1.34 - vw / 2, .06, .82); };
// 物に寄るときは、立ち位置を正面にそろえて、望遠だけで寄る。前へ進むと、手前のランプや窓わくの裏（描いていない所）が見えて、絵が裂ける。絵の外も映さない
const front = (x, y, Z, k, ox = 0, oy = 0) => { const c = world.gaze(still(), x, y, Z, k, ox, oy), [vw, vh] = vis(), mx = Math.max(0, 1.5 * c.f - vw / 2 - .02), my = Math.max(0, c.f - vh / 2 - .02); return { ...c, vx: clamp(c.vx, -mx, mx), vy: clamp(c.vy, -my, my) }; };
function focus(id, from = still()) {
  const [vw, vh] = vis(), up = portrait(), side = up ? 0 : -vw * .2, m = Math.min(vw, vh);
  if (id === "clock") { const k = .8 * m / .47 * (1 + smooth(.25, .5, s.f) * 1.5); return front(CK.x, CK.y, Zc, k, 0, Math.max(0, vh / 2 - .35 * k)); }
  if (id === "tv" || id === "remote") return front(738, 428, Ztv, (up ? vw * .94 : Math.min(vw * .5, vh * .95)) / .3, up ? 0 : -vw * .23, up ? vh * .2 : 0);
  if (id === "deck") return s.tape ? world.gaze(from, 756, 706, Zd, (up ? vw * .96 : vw * .46) / .42, side, up ? vh * .16 : 0) : world.gaze(from, 778, 780, Zd, (up ? vw * .97 : Math.min(vw * .5, vh)) / .88, side, up ? vh * .2 : 0);
  if (id === "note") return world.gaze(from, 455, 818, SPOT.note[4], (up ? vw * .96 : vw * .44) / .52, side, up ? vh * .3 : 0);
  if (id === "photo") return front(1035, 233, Zp, 2.2, side, up ? .18 : 0);
  if (id === "window") return front(556, 330, Zw, 2 + s.a * 1.2);
  if (id === "dojo") return front(1236, 330 + 120 * s.f, Zs, lerp(vh / .92, vh / .2, s.f));
  return still();
}

// ---- 道のり。スクロール量がそのままカメラの位置になる
const road = $("#road"); let lastW = 0;
function size() {
  const w = innerWidth, h = $("#stage").clientHeight || innerHeight, keep = s.p; W = w; H = h; if (w !== lastW) { const oldU = lastW && U; U = Math.max(430, Math.min(760, innerHeight * .86)); lastW = w; road.style.height = END * U + innerHeight + "px"; if (!locked()) scrollTo(0, keep * U); else saved = saved / (oldU || U) * U; }
  bar(); const cap = Math.min(devicePixelRatio || 1, W > 900 ? 1.6 : 2.2) * quality; dpr = cap; world.resize(Math.round(W * cap), Math.round(H * cap)); const k = Math.min(2, devicePixelRatio || 1); ink.width = W * k; ink.height = H * k; g.setTransform(k, 0, 0, k, 0, 0);
}
let quality = world.soft ? .6 : 1, slow = 0, saved = 0;
// 画面いっぱいの絵のうち、ブラウザのバーに隠れている高さ。文字とボタンは、その分だけ上に置く
function bar() { if (/^TEXTAREA$/.test(document.activeElement?.tagName)) return; const v = window.visualViewport, h = $("#stage").clientHeight, see = Math.min(innerHeight, v && v.scale < 1.02 ? v.height + v.offsetTop : innerHeight); document.documentElement.style.setProperty("--bar", Math.max(0, Math.round(h - see)) + "px"); }
for (const k of ["resize", "scroll"]) window.visualViewport?.addEventListener(k, bar); addEventListener("scroll", bar, { passive: true });
const locked = () => s.stack.length > 0;
addEventListener("resize", () => size()); addEventListener("scroll", () => { if (locked() || s.closing) { if (Math.abs(scrollY - saved) > 1) scrollTo(0, saved); return; } s.p = clamp(scrollY / U, 0, END); s.idle = 0; if (s.p > .25 && !mem.guided) { mem.guided = true; save(); } }, { passive: true });
if ("scrollRestoration" in history) history.scrollRestoration = "manual"; history.replaceState({ z: 0 }, "", address());
let veiling = 0;
function goTo(p, then) { const v = $("#load"), id = ++veiling; v.classList.add("cut"); v.classList.remove("off"); setTimeout(() => { if (id !== veiling) return; s.item = null; s.a = s.f = 0; s.closing = false; s.look = s.look2 = 0; scrollTo(0, p * U); s.p = s.q = p; C.hop(); setTimeout(() => { v.classList.add("off"); then?.(); }, 80); }, calm ? 30 : 420); }

// ---- 調べる / 一つ前へ戻る。深さは stack だけが持ち、ブラウザの履歴と1対1にする
function open(kind, id, from) { if (s.closing) return; if (!locked()) { saved = scrollY; s.keep = { look: s.look, el: from }; } else s.stack.at(-1).el = from; s.stack.push({ kind, id }); history.pushState({ z: s.stack.length }, ""); document.documentElement.classList.add("locked"); $("#spots").inert = true; enter(kind, id); }
const back = () => { if (locked()) history.back(); };
addEventListener("popstate", () => history.replaceState(history.state, "", address())); addEventListener("popstate", (e) => { const z = e.state?.z || 0; if (z > s.stack.length) return history.back(); while (s.stack.length > z) leave(s.stack.pop()); });
function enter(kind, id) {
  if (kind === "menu") return menu();
  if (kind === "tape") { s.tape = TAPES.find((x) => x[0] === id); s.slotTo = 1; sound.hit("tape"); if (!mem.tapes.includes(id)) { mem.tapes.push(id); save(); } return panel("deck"); }
  s.item = id; s.f = 0; s.pan = 0; s.auto = id === "clock" ? { to: .4, sec: 3.6, wait: .8 } : id === "dojo" ? { to: 1, sec: 2.8, wait: .5 } : null; sound.hit("click"); if (id !== "clock") find(id);
  if (id === "tv") { s.tv = { on: false, ch: -1, ep: 0, at: t }; } if (id === "remote") s.tv = { on: true, ch: -1, ep: 0, at: t }; panel(id);
}
function leave(x) {
  if (x.kind === "menu") { $("#menu").hidden = true; }
  else if (x.kind === "tape") { s.slotTo = 0; sound.hit("tape"); const old = s.tape; setTimeout(() => { if (s.tape === old && !s.slotTo) s.tape = null; }, 500); s.stack.length ? panel("deck") : 0; }
  else { s.auto = null; s.tv.on = false; s.closing = true; $("#panel").classList.remove("on"); }
  if (!s.stack.length) { document.documentElement.classList.remove("locked"); $("#spots").inert = false; scrollTo(0, saved); s.look = s.keep?.look ?? s.look; s.refocus = s.keep?.el; }
  else setTimeout(() => ($("#panel").querySelector(`[data-tape="${x.id}"]`))?.focus({ preventScroll: true }), 30);
}
const ICON = { back: '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>', on: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11"/></svg>', off: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9zM17 9.5l5 5M22 9.5l-5 5"/></svg>', list: '<svg viewBox="0 0 24 24"><path d="M5 7h14M5 12h14M5 17h9"/></svg>' };
const FACE = { hero: [10, 0], lolo: [1], shihan: [2], riku: [3], ai: [4], twins: [5, 6], noboru: [7], mio: [8], mute: [9] };
function panel(id) {
  const box = $("#panel"); box.innerHTML = ""; const b = el("button", "back", ICON.back + "<span>" + (s.tape && s.slotTo ? T.ui.eject : T.ui.back) + "</span>"); b.onclick = back; box.append(b); const card = el("div", "card"); card.tabIndex = -1;
  if (id === "deck" && s.slotTo && s.tape) {
    const [tid, img] = s.tape, [, raw, , role, line, text] = T.tapes[tid], name = fill(raw, { x: heroName(mem.hero) }); if (img) { const w = el("div", "who" + (tid === "lolo" ? " lolo" : img.includes(",") ? " two" : "")); for (const i of img.split(",")) { const m = new Image(); m.src = url(i); m.alt = name; if (tid === "hero") m.dataset.hero = i.slice(-1); w.append(m); } box.append(w); }
    card.innerHTML = tid === "blank" ? `<h2>${name}</h2><p class="line">${line}</p><p>${text}</p>` : `<p class="kick">${T.deck.head}</p><h2${tid === "hero" ? " data-name" : ""}>${name}</h2><p class="sub">${role}</p><p class="line">${line}</p><p>${text}</p>`; const r = el("div", "row"), e = el("button", "btn", T.deck.stop); e.onclick = back; r.append(e); if (tid === "hero") card.append(heroPick()); card.append(r); box.append(card); paintHero();
  } else if (id === "deck") {
    card.classList.add("cast"); card.append(el("p", "kick", T.items.deck[0]), el("h2", "", T.deck.head), el("p", "sub", T.deck.help)); const r = el("div", "rack"); for (const x of TAPES) { const got = mem.tapes.includes(x[0]), f = FACE[x[0]], w = T.tapes[x[0]].map((v) => fill(v, { x: heroName(mem.hero) })), role = x[0] === "hero" ? T.deck.hero : w[3]; const k = el("button", "tape" + (got ? " got" : ""), `<span class="face">${f ? f.map((n) => `<i style="--n:${n}"></i>`).join("") : "？"}</span><span class="nm"><b>${w[2]}</b>${role && !/^[?？]/.test(role) ? `<small>${role}</small>` : ""}</span>`); k.style.setProperty("--c", x[2]); k.dataset.tape = x[0]; k.setAttribute("aria-label", `${w[2]}${got ? ` (${T.ui.heard})` : ""}`); k.onclick = () => { if (!s.slotTo) open("tape", x[0], k); }; r.append(k); } card.append(r); box.append(card);
  } else if (id === "tv") {
    const h = el("h2", "", T.ch[0][0]), p = el("p", "sub", T.ch[0][1]), r = el("div", "row"); const set = (i) => { s.tv = { on: true, ch: i, ep: 0, at: t }; sound.hit("power"); h.textContent = T.ch[i][0]; p.textContent = T.ch[i][1]; [...r.children].forEach((x, k) => x.setAttribute("aria-pressed", k === i)); }; T.ch.forEach((c, i) => { const q = el("button", "btn", c[0]); q.onclick = () => set(i); r.append(q); }); setTimeout(() => { if (s.item === "tv" && r.isConnected && !s.tv?.on) { s.tv = { on: true, ch: 0, ep: 0, at: t }; sound.hit("power"); } }, calm ? 30 : 700); [...r.children].forEach((x, k) => x.setAttribute("aria-pressed", k === 0)); h.setAttribute("aria-live", "polite"); card.append(el("p", "kick", T.tv.kick), h, p, r, el("p", "sub", T.tv.note)); box.append(card);
  } else if (id === "remote") {
    const h = el("h2", "", T.remote.head), p = el("p", "sub", T.remote.help), pad = el("div", "pad"); p.setAttribute("aria-live", "polite"); const mark = (i) => [...pad.children].forEach((x, k) => x.setAttribute("aria-pressed", k === i)); T.eps.forEach((e, i) => { const k = el("button", "", "0" + (i + 1)); k.setAttribute("aria-label", `0${i + 1} ${e[0]}`); k.onclick = () => { s.tv = { on: true, ch: -1, ep: i + 1, at: t }; sound.hit("click"); h.textContent = `${fill(T.remote.ep, { n: i + 1 })}${/ja|zh/.test(LANG) ? " " : ": "}${e[0]}`; p.innerHTML = `${fill(T.remote.place, { x: e[1] })}<br>${e[2]}`; mark(i); }; pad.append(k); });
    const n = el("button", "more", "07〜"); n.setAttribute("aria-label", T.remote.more[0]); n.onclick = () => { s.tv = { on: true, ch: -1, ep: 7, at: t }; sound.hit("click"); h.textContent = T.remote.more[0]; p.textContent = T.remote.more[1]; mark(6); }; pad.append(n); const d = el("button", "del", T.remote.clear); d.onclick = () => { s.tv = { on: true, ch: -1, ep: 0, at: t }; sound.hit("power"); h.textContent = T.remote.head; p.textContent = T.remote.help; mark(-1); }; pad.append(d); card.append(el("p", "kick", T.items.remote[0]), h, p, pad); box.append(card);
  } else if (id === "photo") {
    const w = el("div", "shot"), d = el("div"), m = new Image(); m.src = url("photo"); m.alt = T.photo.alt; m.draggable = false; d.append(m); const who = [[13, -60], [28, -35], [43, -12], [57, 12], [72, 34], [86, 58]].map(([x, a], i) => { const z = el("span", "", T.photo.names[i]); z.style.left = x + "%"; z.style.bottom = "8%"; z.a = a; d.append(z); return z; }); w.append(d); w.tabIndex = 0; w.setAttribute("role", "slider"); w.setAttribute("aria-label", T.photo.tilt); w.setAttribute("aria-valuemin", -70); w.setAttribute("aria-valuemax", 70);
    let a = -70; const tilt = (v, y = 0) => { a = clamp(v, -70, 70); d.style.setProperty("--ry", a * .24 + "deg"); d.style.setProperty("--rx", clamp(y, -30, 30) * -.2 + "deg"); d.style.setProperty("--g", -a); w.setAttribute("aria-valuenow", Math.round(a)); who.forEach((z) => z.classList.toggle("on", Math.abs(z.a - a) < 17)); }; tilt(-70); w.onpointerdown = (e) => { w.setPointerCapture(e.pointerId); const x = e.clientX, y = e.clientY, a0 = a; w.onpointermove = (v) => tilt(a0 + (v.clientX - x) * .55, v.clientY - y); }; w.onpointerup = w.onpointercancel = () => (w.onpointermove = null); w.onkeydown = (e) => { const k = { ArrowLeft: -12, ArrowRight: 12 }[e.key]; if (k) { tilt(a + k); e.preventDefault(); } };
    card.append(el("p", "kick", T.items.photo[0]), el("h2", "", T.photo.head), el("p", "", T.photo.help), el("p", "sub", T.photo.text)); box.append(w, card);
  } else if (id === "window") { card.classList.add("sea"); card.style.background = "none"; card.style.pointerEvents = "none"; const p = el("p", "seen", "<span></span>"); p.firstChild.textContent = s.lit > .5 ? T.window.lit : T.window.dark; card.append(p); box.append(card); }
  else if (id === "note") { notebook(card); box.append(card); }
  else if (id === "dojo") {
    const m = el("div", "who"); const i = new Image(); i.src = url("shihan"); i.alt = T.tapes.shihan[1]; m.append(i); box.append(m); card.append(el("p", "kick", T.dojo.kick), el("h2", "", T.dojo.head), el("p", "line", T.tapes.shihan[4])); const k = el("div", "skills"); for (const [i, f] of SKILLS.entries()) { const [n, d] = T.skills[i]; let q = ""; for (let x = 0; x <= 100; x += 2) q += `${x ? "L" : "M"}${x * 1.3 + 2} ${15 - f(x / 100) * 11}`; k.append(el("div", "", `<b>${n}</b><svg viewBox="0 0 136 30" preserveAspectRatio="none" aria-hidden="true"><path d="${q}"/></svg>${d}`)); } card.append(k); box.append(card);
  }
  setTimeout(() => (card.querySelector("button") || b).focus({ preventScroll: true }), calm ? 30 : 650);
}

// ---- 調査中の指・ホイール。1回の動作につき1つだけ戻る。残りの勢いは飲みこむ
const G = { end: 0, live: false, used: false, up: 0, top: true, hold: false };
const holds = (e) => { const c = e.target.closest?.(".sheet,.card,#menu"); return c && c.scrollHeight > c.clientHeight + 2 ? c : null; };
const progress = () => !!s.item && (s.item === "clock" || s.item === "dojo") && s.stack.at(-1)?.kind === "item";
function begin(e) { G.live = true; G.used = !locked(); G.up = G.down = 0; const c = holds(e); G.low = (!c || c.scrollTop + c.clientHeight >= c.scrollHeight - 2) && (!progress() || s.f >= 1); G.top = (!c || c.scrollTop <= 0) && (!progress() || s.f <= .001 || s.item === "dojo" && s.f >= .999 && false); }
function push(d, e) { // d > 0 = 先へ、d < 0 = 戻る
  if (G.used) return true; const c = holds(e); if (/^TEXTAREA$/.test(document.activeElement?.tagName) && d < 0 && !(c?.scrollTop > 0)) return true; // 書いている途中は、はらっても閉じない
  const end = !c || c.scrollTop + c.clientHeight >= c.scrollHeight - 2; if (d > 0 && G.low && end && (!progress() || s.f >= 1)) { G.down += d; if (G.down > 70 && !/^TEXTAREA$/.test(document.activeElement?.tagName)) { G.used = true; back(); } return true; } // 一番下から、もう一度下へ = 店に戻る
  if (progress()) { if (d) s.auto = null; if (s.f > 0 || d > 0) { if (c && (d > 0 ? c.scrollTop + c.clientHeight < c.scrollHeight - 1 : c.scrollTop > 0)) return false; s.f = clamp(s.f + d / (Math.min(H, 800) * 1.9)); return true; } }
  else if (c && (d > 0 || c.scrollTop > 0)) return false;
  if (d < 0) { G.up -= d; if (G.top && G.up > 34) { G.used = true; back(); } } return true;
}
addEventListener("wheel", (e) => { const now = e.timeStamp; if (now - G.end > 170) begin(e); G.end = now; if (!locked() && s.closing) { G.tail = G.used = true; return e.preventDefault(); } if (G.used && !locked()) { if (G.tail) e.preventDefault(); return; } if (!locked()) return; G.tail = true; if (push(e.deltaY * (e.deltaMode === 1 ? 24 : e.deltaMode === 2 ? H : 1), e)) e.preventDefault(); }, { passive: false });
setInterval(() => { if (!locked() && performance.now() - G.end > 170) G.tail = false; }, 90);
let ty = 0; const stage = $("#stage");
addEventListener("touchstart", (e) => { if (e.touches.length > 1) return; begin(e); G.began = locked(); ty = e.touches[0].clientY; }, { passive: true });
addEventListener("touchmove", (e) => { if (e.touches.length > 1 || e.target.closest?.(".shot")) return; const y = e.touches[0].clientY, d = ty - y; ty = y; if (!G.began && !s.closing) return; if (!locked() || push(d * 1.5, e)) e.cancelable && e.preventDefault(); }, { passive: false });
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && locked()) { e.preventDefault(); return back(); } if (e.target.closest?.("textarea")) return; const v = { ArrowDown: 1, ArrowUp: -1, PageDown: 2.4, PageUp: -2.4 }[e.key] ?? (e.key === " " && !e.target.closest?.("button,a,summary,.shot") ? (e.shiftKey ? -2.4 : 2.4) : 0);
  if (v && locked()) { const c = $("#menu").hidden ? $(".sheet") || $(".card") : $("#menu"); if (progress()) { s.auto = null; if (v < 0 && s.f <= 0 || v > 0 && s.f >= 1) { if (!e.repeat) back(); } else s.f = clamp(s.f + v * .07); } else if (c && c.scrollHeight > c.clientHeight + 2 && (v > 0 || c.scrollTop > 0)) c.scrollBy(0, v * 60); else if (v < 0 && !e.repeat) back(); return e.preventDefault(); }
  if (v) { e.preventDefault(); return scrollBy({ top: v * U * .22, behavior: calm ? "auto" : "smooth" }); }
  const x = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (x && !e.target.closest?.(".shot")) { if (locked()) { if (s.item === "window") s.pan = clamp(s.pan + x * .16, -.8, .8); } else if (inRoom()) s.look = clamp(s.look + x * .2, -LOOK(), LOOK()); s.idle = 0; }
});
// 左右のドラッグ = 視線。縦のスクロールは pan-y に任せ、動かしたあとの指離れでは何も押さない
const inRoom = () => s.q > ROOM[0] && s.q < 11.9; let drag = null, moved = false;
stage.addEventListener("pointerdown", (e) => { moved = false; if (e.button || e.target.closest(".card,.shot,.back,.dial,#title,#lend")) return; drag = { x: e.clientX, id: e.pointerId, look: s.look, pan: s.pan }; });
addEventListener("pointermove", (e) => { if (!drag || e.pointerId !== drag.id) return; const d = e.clientX - drag.x; if (Math.abs(d) > 8) { moved = true; stage.classList.add("drag"); } if (!moved) return; const k = d / world.unit(W, H) * .95; s.idle = 0; if (locked()) { if (s.item === "window") s.pan = clamp(drag.pan - k, -.8, .8); } else if (inRoom()) s.look = clamp(drag.look - k, -LOOK(), LOOK()); });
const drop = () => { drag = null; stage.classList.remove("drag"); }; addEventListener("pointerup", drop); addEventListener("pointercancel", drop);
stage.addEventListener("click", (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);

// ---- 押せる物
const spots = {}; let lines = 0;
for (const id of ["tag", "clock", "window", "tv", "photo", "lolo", "deck", "note", "remote", "dojo"]) {
  const b = el("button", id === "tag" ? "under" : ["remote", "deck", "note"].includes(id) ? "over" : "", "<i></i>"); b.dataset.id = id; b.style.visibility = "hidden"; $("#spots").append(b); spots[id] = b;
  b.onclick = () => { s.idle = 0; if (id === "tag") { s.flipTo = s.flipTo ? 0 : 1; b.setAttribute("aria-label", `${T.items.tag[0]}: ${s.flipTo ? T.ui.shut : T.ui.open}`); sound.hit("click"); if (LANG !== "ja") say(s.flipTo ? T.ui.shut : T.ui.open, 2.4); return find("tag"); } if (id === "lolo") { s.awake = 1; C.hit("item"); C.hit("item:lolo"); mem.met = true; save(); s.poke = t; return talk(mem.lit && !lines ? T.loloLit : mem.again && !lines ? T.loloAgain : T.lolo[(lines - (mem.again || mem.lit ? 1 : 0) + T.lolo.length) % T.lolo.length], lines++); } open("item", id, b); };
  b.onfocus = () => { if (id !== "tag" && !locked() && b.matches(":focus-visible")) s.look = clamp(((SPOT[id][0] + SPOT[id][2]) / 2 / 512 - 1.5) * .8, -LOOK(), LOOK()); };
}
// 画面の外にも物があるときだけ、左右に矢印を出す
const turn = [-1, 1].map((d) => { const b = el("button", d < 0 ? "l" : "r", `<svg viewBox="0 0 24 24"><path d="${d < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}"/></svg>`); b.hidden = true; b.onclick = () => { s.look = clamp(s.look + d * LOOK() * .6, -LOOK(), LOOK()); s.idle = 0; }; $("#turn").append(b); return b; });
// 進み方の案内。はじめは大きく、そのあとは止まったときだけ小さく
const cue = $("#cue"), cueText = cue.querySelector("b"); let cueF = 0;
function guide(q, on, room) {
  if (s.f !== cueF) { cueF = s.f; s.idle = 0; } let x = "", c = "";
  if (on) { if (s.item === "clock" && !s.auto && s.f > .38 && s.f < .9 && s.idle > 1.2) x = T.cue.past; else if (s.item === "clock" && s.f >= 1) x = T.cue.home; }
  else if (s.item || hintT > 0) x = "";
  else if (q < .3) { x = T.cue.start; c = "big"; }
  else if (room) { if (mem.found.some((i) => i !== "tag")) x = s.idle > 1.5 ? T.cue.next : ""; else { x = T.cue.tap; c = "tap"; } }
  else if (q < 2.4 || (q < 15.6 && s.idle > 2)) { x = T.cue.walk; c = "both"; }
  cue.classList.toggle("on", !!x); if (x) { if (cueText.textContent !== x) cueText.textContent = x; cue.classList.toggle("big", c === "big"); cue.classList.toggle("tap", c === "tap"); cue.classList.toggle("both", c === "both"); }
}
let hintT = 0; const hint = $("#hint"); function say(text, sec = 3.4) { if (hint.textContent !== text) hint.textContent = text; hint.classList.add("on"); hintT = sec; }

// 名札の置き場所: 台詞・案内・矢印・ほかの名札と重なるときは上下にずらし、空きが無ければしまう
const ORDER = ["tag", "lolo", "clock", "deck", "note", "tv", "window", "photo", "remote", "dojo"];
function tidy() {
  const vis = ORDER.map((id) => spots[id]).filter((b) => b.style.visibility === "visible"); if (!vis.length) return; const used = [[W - (tools.offsetWidth + 16), 0, W, 50]], put = (e, c) => { const r = e.getBoundingClientRect(); if (r.width) used.push([r.left - c, r.top - c, r.right + c, r.bottom + c]); };
  for (const t of turn) if (!t.hidden) put(t, 3); if (box.on) used.push([box.x - 4, box.y - 16, box.x + box.w + 4, box.y + box.h + 12]); for (const c of caps) if (c.p.o > .05) put(c.p.firstChild, 0); if (cue.classList.contains("on")) put(cueText, 3); if (hintT > 0) put(hint, 3); if (spots.lolo.body && vis.includes(spots.lolo)) used.push(spots.lolo.body);
  for (const b of vis) { if (b.classList.contains("cut")) continue; const half = b.half || 60, [cx, y] = b.at, free = (dx, dy) => { const l = cx + dx - half, r = cx + dx + half, t = y + dy, d = t + 34; return l > 2 && r < W - 2 && t > 2 && d < H - 2 && !used.some((u) => l < u[2] && r > u[0] && t < u[3] && d > u[1]); }; let go = null;
    for (const dy of [0, b.dy || 0, -22, 22, -40, 40, -58, 58]) { for (const dx of [0, b.ddx || 0, 24, -24, 52, -52]) if (free(dx, dy)) { go = [dx, dy]; break; } if (go) break; }
    b.classList.toggle("hush", !go); if (!go) continue; [b.ddx, b.dy] = go; used.push([cx + go[0] - half - 3, y + go[1] - 3, cx + go[0] + half + 3, y + go[1] + 37]); b.style.setProperty("--dx", (cx - b.mid).toFixed(1) + "px"); b.firstChild.style.translate = `${go[0]}px ${go[1]}px`; }
}
// ロロの吹き出し。しっぽはいつもロロを指し、視線を動かすとついてくる
const bub = $("#bubble"), box = { on: false }; let talkT = 0, talkS = "";
function talk(text) { talkS = text; talkT = Math.max(4.2, text.length * (/ja|zh/.test(LANG) ? .16 : .075)); hintT = 0; hint.classList.remove("on"); }
function speech(cam, q, room, dt) {
  if (!cam) return;
  if (talkT > 0) talkT -= dt; if (s.item || !room || s.stack.length) talkT = 0;
  const c = s.item ? null : caps.find((c) => c.talk && q > c.a && q < c.b), text = talkT > 0 ? talkS : c ? c.text : "", r = SPOT.lolo, a = world.place(cam, r[0], r[1], r[4], W, H), b = world.place(cam, r[2], r[3], r[4], W, H), x = (a.x + b.x) / 2; box.on = !!text && x > 8 && x < W - 8;
  bub.classList.toggle("on", box.on); if (!box.on) return; const words = text.replace(/^[「“"]|[」”"]$/g, ""), key = words + LANG + W;
  if (box.key !== key) { box.key = key; bub.firstChild.textContent = T.tapes.lolo[2]; bub.lastChild.textContent = words; phrase(bub.lastChild); even(bub.lastChild); bub.classList.remove("pop"); box.w = bub.offsetWidth; box.h = bub.offsetHeight; bub.classList.add("pop"); }
  const top = a.y - box.h - 12, up = top > 54, left = !up && x > W * .62; box.x = up ? clamp(x - box.w * .5, 10, W - box.w - 10) : left ? Math.max(10, a.x - box.w - 16) : Math.min(W - box.w - 10, b.x + 16); box.y = up ? top : clamp(a.y + (b.y - a.y) * .35 - box.h / 2, 54, H - box.h - 60);
  bub.dataset.tail = up ? "down" : left ? "right" : "left"; bub.style.setProperty("--tail", (up ? clamp(x - box.x, 26, box.w - 26) : clamp(a.y + (b.y - a.y) * .35 - box.y, 24, box.h - 20)).toFixed(1) + "px"); bub.style.translate = `${box.x.toFixed(1)}px ${box.y.toFixed(1)}px`;
}

// ---- 声を貸す
const lend = $("#lend"); let mode = "idle", heard = 0, spent = 0, holding = 0;
const voice = new Voice((v) => { if (v.ended) return stopVoice(T.lend.lost); spent += v.real; s.level += ((v.on ? v.level : 0) - s.level) * .35; if (v.on) heard += v.dt; if (heard >= 2) return done(); if (spent >= 10) stopVoice(T.lend.more); });
function lendView(msg = "") { lend.innerHTML = ""; const ready = mode === "idle", h = el("h2", "", mode === "done" ? T.lend.done : mode === "mic" ? T.lend.sing : T.lend.ask), m = el("p", "msg", mode === "done" ? T.lend.doneText : msg); m.setAttribute("role", "status"); lend.append(h, m);
  if (mode !== "done") { const r = el("div", "row"); if (mode === "mic") { const c = el("button", "btn", T.lend.stop); c.onclick = () => stopVoice(); r.append(c); } else { const a = el("button", "btn main", T.lend.voice); a.onclick = mic; const b = el("button", "btn hold", T.lend.hold); hold(b); r.append(a, b); } lend.append(r, el("div", "bar", "<i></i>")); if (ready) { const one = el("button", "link", T.lend.tap); one.onclick = () => { mode = "auto"; heard = 0; }; lend.append(one, el("p", "", T.lend.note)); } } }
async function mic() { if (mode !== "idle") return; mode = "mic"; heard = spent = 0; lendView(T.lend.wait); try { if ((await voice.start()) && mode === "mic") lend.querySelector(".msg").textContent = T.lend.hear; } catch (e) { if (mode === "mic") stopVoice(e.name === "NotAllowedError" ? T.lend.denied : T.lend.none); } }
function stopVoice(msg = "") { voice.stop(); if (mode === "done") return; mode = "idle"; heard = 0; lendView(msg); }
function hold(b) { const on = (e) => { if (e.type === "keydown" && (e.repeat || !/^( |Enter)$/.test(e.key))) return; e.preventDefault(); if (e.pointerId) b.setPointerCapture?.(e.pointerId); mode = "hold"; heard = 0; holding = 1; }, off = () => { if (mode !== "hold") return; holding = 0; mode = "idle"; heard = 0; lend.querySelector(".msg").textContent = T.lend.moreHold; }; b.addEventListener("pointerdown", on); b.addEventListener("keydown", on); for (const k of ["pointerup", "pointercancel", "keyup", "blur"]) b.addEventListener(k, off); b.oncontextmenu = (e) => e.preventDefault(); }
function done() { C.hit("lit"); C.hit("lit:" + (mode === "mic" ? "mic" : mode === "auto" ? "tap" : "hold"), "how"); voice.stop(); mode = "done"; heard = 2; holding = 0; s.level = 0; s.flash = 1; mem.lit = true; save(); sound.hit("tape"); lendView(); titleView(); }
function resetLend() { if (mode === "mic") stopVoice(); if (mode !== "idle" || heard) { voice.stop(); mode = "idle"; heard = 0; holding = 0; lendView(); } }

// ---- 題名
const title = $("#title");
function titleView() { const own = LANG === "ja"; title.innerHTML = `<h1>${T.name}</h1>${own ? "" : '<p class="orig" lang="ja">サビどろぼう</p>'}<p class="tag">${T.tagline}</p>`; const r = el("div", "row"); for (const [n, f] of [[T.end.shop, () => goTo(10.4)], [T.end.again, () => goTo(0)], [T.end.memo, (e) => open("menu", "memo", e.currentTarget)], [T.end.note, () => write(0)]]) { const b = el("button", "btn", n); b.onclick = f; r.append(b); } title.append(r, el("small", "", mem.lit ? T.end.lit : T.end.dark), el("small", "", T.end.about)); }
const write = (tab) => { setTab(tab); goTo(10.4, () => open("item", "note", spots.note)); };

// ことばごとに住所を分ける（/ が日本語、/en/ など。/ja/ で開いた人は /ja/ のまま）。アドレス欄をそのまま送れば、その言葉の画像と題名が出る
function address() { if (!WEB || !PATH.test(location.pathname)) return location.href; const q = new URLSearchParams(location.search); q.delete("lang"); const t = String(q).replace(/=(?=&|$)/g, ""); return (LANG === "ja" && inUrl !== "ja" ? "/" : `/${LANG}/`) + (t && "?" + t) + location.hash; }
// ---- 主人公の姿。冒頭・目次・主人公のテープのどこで変えても、全部の場面に効く
function heroPick() { const d = el("div", "hpick"); d.setAttribute("role", "group"); d.append(el("small")); for (const h of ["m", "f"]) { const b = el("button", "btn"); b.dataset.pick = h; b.onclick = () => { mem.hero = h; save(); sound.hit("click"); paintHero(); }; d.append(b); } fillHero(d); return d; }
function fillHero(d) { d.setAttribute("aria-label", T.hero.pick); d.firstChild.textContent = T.hero.pick; for (const b of d.querySelectorAll("button")) { b.textContent = T.hero[b.dataset.pick]; b.setAttribute("aria-pressed", b.dataset.pick === mem.hero); } }
function paintHero() { document.querySelectorAll(".hpick").forEach(fillHero); document.querySelectorAll("[data-hero]").forEach((i) => i.classList.toggle("off", i.dataset.hero !== mem.hero)); const h = $("#panel [data-name]"); if (h) h.textContent = fill(T.tapes.hero[1], { x: heroName(mem.hero) }); caption(0); }

// ---- 目次（いつでも開ける）
const CH = [.6, 3.0, 4.3, 6.8, 8.25, 10.4, 12.6, 15.2, 16.2, 18];
function menu() {
  const m = $("#menu"); m.hidden = false; m.innerHTML = ""; const b = el("button", "back", ICON.back + "<span>" + T.ui.close + "</span>"); b.style.position = "fixed"; b.onclick = back; m.append(b); const go = (p, f) => { back(); setTimeout(() => goTo(p, f), 60); }; const list = (h, rows) => { const u = el("ul"); for (const [n, note, f] of rows) { const l = el("li"), k = el("button", "", `<span>${n}</span><small>${note}</small>`); k.onclick = f; l.append(k); u.append(l); } m.append(el("h2", "", h), u); };
  const D = dial(tune); m.append(D, heroPick()); const M = T.menu; list(T.note.head, T.note.tabs.map((n, i) => [n, "", () => { back(); setTimeout(() => write(i), 60); }])); list(M.found, [...ITEMS.filter((id) => id !== "note").map((id) => [T.items[id][0], mem.found.includes(id) ? M.got : T.items[id][2], () => go(id === "tag" ? 8.25 : 10.4, () => { if (id !== "tag") open("item", id, spots[id]); })]), [M.tapes, fill(M.count, { n: mem.tapes.length, m: TAPES.length }), () => go(10.4, () => open("item", "deck", spots.deck))], [M.light, mem.lit ? M.lit : M.not, () => go(16.2)]]); list(M.scenes, CH.map((p, i) => [M.ch[i], "", () => go(p)]));
  const o = [[calm ? M.calmOff : M.calm, calm ? M.calmOn : "", () => { calm = !calm; menu(); }], [M.wipe, "", () => { if (confirm(M.wipeAsk)) { mem = { ...blank(), quiet: mem.quiet, hero: mem.hero }; save(); s.lit = 0; s.awake = 0; lines = 0; resetLend(); titleView(); menu(); } }]]; list(M.set, o); const pr = el("p", "fine"), pa = el("a", "", M.rules); pa.href = "/privacy/" + (LANG === "ja" ? "" : "?lang=en"); pr.append(M.privacy + " ", pa); m.append(pr); m.scrollTop = 0; b.focus({ preventScroll: true });
}
const tools = $("#tools"), bs = el("button"), bm = el("button", "", ICON.list), bk = el("button"); const setS = () => { bs.innerHTML = sound.on ? ICON.on : ICON.off; bs.setAttribute("aria-label", sound.on ? T.ui.soundOff : T.ui.soundOn); bs.setAttribute("aria-pressed", sound.on); }; sound.on = !mem.quiet; bs.onclick = () => { sound.toggle(); mem.quiet = !sound.on; if (mem.quiet) C.hit("mute"); save(); setS(); }; bm.onclick = () => { if (!locked()) open("menu", "menu", bm); }; bk.onclick = () => { C.hit("skip"); if (locked()) { history.go(-s.stack.length); setTimeout(() => goTo(END), 120); } else goTo(END); }; tools.append(bk, bs, bm);
document.addEventListener("visibilitychange", () => { if (document.hidden) { if (mode !== "done") stopVoice(); sound.hide(); } else { sound.show(); last = performance.now(); } }); addEventListener("pagehide", () => voice.stop());

// ---- 字幕
const caps = CAPTIONS.map(([a, b, c]) => { const p = el("p", c, "<span></span>"); $("#caps").append(p); return { a, b, p, talk: c === "talk" }; }), memo = CLOCK.map((a, i) => { const p = el("p", "clock", "<span></span>"); $("#caps").append(p); return { a, b: CLOCK[i + 1] ?? 1.2, p }; });
const fade = (p, o) => { const v = o < .01 ? 0 : o; if (p.o !== v) { p.style.opacity = v; p.style.visibility = v ? "visible" : "hidden"; p.o = v; } };

// ---- 言葉。ラジオの針を動かすと、画面の言葉がその場で入れかわる
const radio = $("#radio"), first = dial(tune); radio.append(first, heroPick());
const measure = () => { for (const id in spots) spots[id].half = spots[id].firstChild.offsetWidth / 2; };
function caption(i) { const c = caps[i]; c.text = wording(T.caps[i], mem.hero); const [a, ...z] = c.text.split("\n"); if (c.p.className === "place") c.p.firstChild.replaceChildren(el("b", "", a), z.join("\n")); else c.p.firstChild.textContent = c.talk ? "" : c.text; }
function speak() {
  document.documentElement.lang = STATIONS.find((x) => x[0] === LANG)[2]; document.title = T.meta.title; $("#load p").textContent = T.ep0; caps.forEach((_, i) => caption(i)); memo.forEach((c, i) => (c.p.firstChild.textContent = T.clock[i]));
  for (const id in spots) { const [n, tag] = T.items[id]; spots[id].firstChild.textContent = tag; spots[id].setAttribute("aria-label", id === "lolo" ? tag : fill(T.ui.look, { x: n, y: tag })); } turn[0].setAttribute("aria-label", T.ui.left); turn[1].setAttribute("aria-label", T.ui.right); stage.setAttribute("aria-label", T.meta.title); tools.setAttribute("aria-label", T.ui.index); radio.setAttribute("aria-label", T.dial.label);
  bk.textContent = T.ui.skip; bk.setAttribute("aria-label", T.ui.skipAria); bm.setAttribute("aria-label", T.ui.index); setS(); hintT = talkT = 0; hint.classList.remove("on"); lendView(); titleView(); first.paint(); paintHero(); measure(); document.fonts?.ready.then(measure);
}
let tuning = 0; function tune(l) { setLang(l); history.replaceState(history.state, "", address()); C.hit("tune"); try { localStorage.setItem(LK, LANG); } catch { /* 同上 */ } sound.hit("tune"); speak(); document.documentElement.classList.add("tuning"); clearTimeout(tuning); tuning = setTimeout(() => document.documentElement.classList.remove("tuning"), 420); if (!$("#menu").hidden) { menu(); $("#menu .dial [aria-pressed=true]").focus({ preventScroll: true }); } }
// 音は、はじめから鳴らす。ブラウザの決まりで、最初に触れるまでは鳴らせない
const wake = () => sound.wake(); for (const k of ["pointerup", "touchend", "keydown", "click"]) addEventListener(k, wake, { passive: true, capture: true });

// ---- 動く絵の板
const cc = P.canvas(512, 512), cv = P.canvas(640, 460), cr = P.canvas(480, 260), ct = P.canvas(320, 260); const pics = {}; const img = (n) => pics[n];
let tick = 0, before = "";
function props(dt) {
  const e = smooth(.06, .44, s.item === "clock" ? s.f : 0), near = s.item === "clock" ? s.a : 0, w = (t % 4.6), jump = !calm && (w < .32 || (near > .05 && e < .01)) ? Math.sin(t * 52) * 2.6 : 0; const hour = 128.5 - 92 * e, minute = 102 - 1104 * e, second = 206 + jump - 2600 * e, key = [hour, minute, second].map((v) => v.toFixed(2)).join();
  if (key !== before) { P.hands(cc, { hour, minute, second }); world.put("hands", cc, 1); before = key; }
  if (s.tv.on || s.tvWas) { P.tv(cv, s.tv, t, img, mem.hero); world.put("tv", cv, 1); s.tvWas = s.tv.on; }
  s.slot += ((s.slotTo || 0) - s.slot) * Math.min(1, dt * 7); if (s.slot > .01 || s.slotWas) { if (s.slot > .9) s.turn = (s.turn || 0) + dt * 2.4; P.reels(cr, { tape: s.tape, turn: s.turn || 0, slot: s.slot }); world.put("reels", cr, 1); s.slotWas = s.slot > .01; }
  if (Math.abs(s.flip - s.flipTo) > .002 || !world.has("tag")) { s.flip += (s.flipTo - s.flip) * Math.min(1, dt * 8); if (Math.abs(s.flip - s.flipTo) < .01) s.flip = s.flipTo; P.tag(ct, s.flip); world.put("tag", ct, 1); }
}
const DOOR = () => (portrait() ? 1080 : 1480), openD = () => smooth(8.55, 9.7, s.q), TAGX = () => 768 - (portrait() ? 128 : 190);
function roomSprites(dim) {
  const off = s.item && s.item !== "photo" ? s.a : 0, dh = DOOR(), dw = dh / 2, o = openD(), bob = calm ? 0 : Math.sin(t * 1.5) * 5 * s.awake, look = s.call && SPOT[s.call] ? clamp(((SPOT[s.call][0] + SPOT[s.call][2]) / 2 - 950) / 600, -.4, .3) * .35 : 0; s.tiltL = lerp(s.tiltL || 0, look + (t - (s.poke || -9) < .5 ? Math.sin(t * 24) * .07 : 0), .08);
  const L = 1 + s.level * .5;
  return [{ t: "clock", x: 796, y: 182.5, w: 272, Z: Zc, dim, warm: warm() }, { t: "hands", x: CK.x, y: CK.y, w: 206, Z: Zc, dim }, { t: "tv", x: 743, y: 425, w: 128, h: 95, Z: Ztv }, { t: "reels", x: 756, y: 712, w: 104, h: 57, Z: Zd }, { t: "photo", x: 1035, y: 233, w: 118, Z: Zp, dim: dim * .8, rot: -.03, tint: [1, .9, .78] }, { t: "note", x: 455, y: 822, w: 250, Z: SPOT.note[4], dim }, { t: "remote", x: 1098, y: 750, w: 112, Z: SPOT.remote[4], dim: dim * .9 },
    { t: "lolo-off", x: 950, y: 396 + bob, w: 166, Z: 2.3, dim: dim * .82, rot: s.tiltL, a: s.awake > .98 ? 0 : 1 - off * .85 }, { t: "lolo", x: 950, y: 396 + bob, w: 166, Z: 2.3, dim: dim * L, rot: s.tiltL, a: s.awake * (1 - off * .85) },
    { t: "door-l", x: 768 - dw / 2 - o * dw * 1.08, y: 512, w: dw, h: dh, Z: 1, a: s.q < 9.9 ? 1 : 0, dim: .92 }, { t: "door-r", x: 768 + dw / 2 + o * dw * 1.08, y: 512, w: dw, h: dh, Z: 1, a: s.q < 9.9 ? 1 : 0, dim: .92 }, { t: "tag", x: TAGX() - o * dw * 1.08, y: 455, w: portrait() ? 150 : 176, Z: 1, a: s.q < 9.9 ? 1 : 0, rot: calm ? 0 : Math.sin(t * 1.1) * .018 }];
}
const warm = (room = true) => lerp(room ? .84 : .66, 1.2, s.lit) + s.level * .35;
const pair = (a, z = 0) => { const w = portrait() ? 452 : 600; return [{ t: mem.hero === "m" && pics.pair_m ? "pair_m" : "pair", x: 768 - (portrait() ? 0 : 20), y: 838 - w * .27 + (calm ? 0 : Math.sin(t * 2.3) * 2.5), w, Z: 1.5, a, rot: calm ? 0 : Math.sin(t * 1.15) * .008 }, { t: "wall", x: 768, y: 960, w: 2300, h: 300, Z: 1.38, a: 1 - z, dim: 1 }]; };

// ---- 描く
let last = performance.now(), callT = 0;
function draw(now) {
  requestAnimationFrame(draw); if (document.hidden) return;
  // だれも触っていない間は、1秒30コマで足りる（電池と熱のため）。動かしている間は、端末のいちばんなめらかな速さで
  const rest = s.p === s.q && !s.item && !s.auto && !locked() && mode === "idle" && s.idle > 1.2 && Math.abs(s.look - s.look2) < .001; if (rest && now - last < 30) return;
  const raw = (now - last) / 1000, dt = Math.min(.12, raw); last = now; if (calm) t += dt * .35; else t += dt;
  if (raw < 1.5 && !rest) { slow = slow * .94 + raw * .06; if (++tick > (slow > .07 ? 24 : 120) && slow > .045 && quality > (slow > .07 ? .42 : .62)) { quality *= slow > .07 ? .7 : .82; tick = 0; size(); } }
  const q0 = s.q; s.q += (s.p - s.q) * (calm ? 1 : 1 - Math.exp(-dt * 15)); s.un = mode === "done" ? Math.min(1, (s.un || 0) + dt / (calm ? .8 : 2.8)) : 0;
  // ミュートの場面は、はやく送っても通り過ぎない（見えてから先へ）。声を届けている間と、ほどけている間は、そこで待つ
  if (s.q > q0 && s.q > 13.9 && q0 < 16.6) { const lo = Math.max(q0, 13.9); if (mode !== "idle" && s.un < 1) s.q = Math.min(s.q, 16.6); else if (mode === "idle" && !calm) s.q = Math.min(s.q, lo + dt * (lo > 15.7 ? .5 : 1.2)); }
  if (Math.abs(s.p - s.q) < .0004) s.q = s.p; if (!inRoom() && !locked()) s.look *= .9; s.look2 += (s.look - s.look2) * Math.min(1, dt * 14);
  const q = s.q, on = s.stack.some((x) => x.kind === "item"); if (s.auto) { if (s.auto.wait > 0) s.auto.wait -= dt; else { s.f = Math.min(s.auto.to, s.f + dt * s.auto.to / (calm ? .3 : s.auto.sec)); if (s.f >= s.auto.to) s.auto = null; } }
  if (!on && s.item) { s.f = Math.max(0, s.f - dt * (calm ? 9 : 1.5)); } const goal = on ? 1 : s.item && s.f > .22 ? 1 : 0; s.a = calm ? goal : clamp(s.a + Math.sign(goal - s.a) * dt / .85 * (Math.abs(goal - s.a) > dt / .85 ? 1 : 0) + (Math.abs(goal - s.a) <= dt / .85 ? goal - s.a : 0)); if (!s.a && !on && s.item) { s.item = null; s.f = 0; } s.closing = !on && !!s.item;
  const a = s.a * s.a * (3 - 2 * s.a); s.lit += ((mem.lit ? 1 : 0) - s.lit) * Math.min(1, dt * 1.1); s.flash = Math.max(0, (s.flash || 0) - dt * .8); if (q > 12.3 && !mem.met) { mem.met = true; save(); } s.awake += (((mem.met && (q > 12.15 || mem.again || s.poke)) ? 1 : 0) - s.awake) * Math.min(1, dt * 5);
  if (mode === "hold" || mode === "auto") { heard += Math.min(.3, raw); s.level += (.7 - s.level) * .1; if (heard >= 2) done(); } else if (mode !== "mic") s.level *= .9; s.g += ((mode === "done" ? 1 : clamp(heard / 2)) - s.g) * Math.min(1, dt * 7); if (mode !== "idle" && mode !== "done" && (q < 15.6 || q > 17.05)) stopVoice(); if (mode === "done" && q < 13.4) resetLend();
  props(dt);
  if (on && s.item === "clock" && s.f >= 1 && !s.auto && s.stack.length === 1) { if ((s.rest = (s.rest || 0) + dt) > 3.2) { s.rest = 0; back(); } } else s.rest = 0; // 記憶の終わりまで来たら、読み終えるころに店へ戻る
  // 場面
  let A = "dawn", B = null, mix = 0, sp = [], sb = [], memo1 = null; const o = { warm: warm(q > 7.8) }; const base = (n) => route(n, q); const last1 = q > 16;
  let tint = [1, 1, 1], sat = 1, expo = 1, vig = .5, flash = s.flash * .5, camB = null, camA = null, lateLit = mem.lit;
  if (q < 4.72) { const m = smooth(2.3, 3.05, q); A = "dawn"; B = "rain"; mix = m; sp = pair(1 - smooth(2.2, 2.75, q)); sb = pair(0, smooth(4.2, 4.7, q)).map((x) => ({ ...x, dim: .32, tint: [.7, .85, 1.3] })); sat = 1 - .6 * smooth(2.0, 2.4, q) * (1 - m); }
  else if (q < 5.25) { A = "rain"; B = "street"; mix = smooth(4.72, 5.2, q); sp = pair(0, 1); }
  else if (q < 7.62) A = "street"; else if (q < 8.02) { A = "street"; B = "room"; mix = smooth(7.62, 8, q); }
  else if (q < 16.9) A = "room"; else if (q < TITLE) { A = "room"; B = lateLit ? "dawn" : "rain"; mix = smooth(16.9, TITLE, q); } else A = lateLit ? "dawn" : "rain";
  camA = base(A); if (B) camB = base(B); const dim = lerp(.5, 1, openD()) * lerp(1, .66, smooth(13.9, 14.8, q) * (1 - s.g)); if (A === "room") sp = roomSprites(dim); if (B === "room") sb = roomSprites(dim);
  if (last1 && q > 16.9) { const e = smooth(16.9, TITLE, q); if (lateLit) { tint = [lerp(1, .74, e), lerp(1, .78, e), lerp(1, 1.02, e)]; expo = lerp(1, .92, e); } else expo = lerp(1, .8, e); }
  let hole = null;
  if (s.item && A === "room") {
    const f = focus(s.item, camA); camA = mixCam(camA, f, a); camA.vx += s.look2 * (1 - a);
    if (s.item === "clock" && s.f > .05) { const c = world.place(camA, CK.x, CK.y, Zc), grow = 1 + smooth(.34, .52, s.f) * 3.4; hole = { x: c.x, y: c.y, r: 104 * c.k * grow, a: smooth(.1, .32, s.f) }; world.scene(2, "dawn", { ...still(), z: .5 - .56 * smooth(.2, 1, s.f), y: -.05 }, pair(1), { warm: 1 }); vig = .6; sat = lerp(1, .84, smooth(.5, .9, s.f)); flash += smooth(.88, 1, s.f) * .34; }
    if (s.item === "window") { B = "rain"; mix = smooth(.55, 1, s.a); const m = Math.max(0, 1.12 * 1.5 - vis()[0] / 2 - .04); camB = { ...still(), z: .1, vx: clamp(s.pan, -m, m), f: 1.12 }; sb = []; }
    if (s.item === "dojo") { B = "dojo"; mix = smooth(.42, .72, s.f); const st = calm ? 0 : Math.abs(Math.sin(s.f * 21)) * .03 * (1 - s.f); camA.y += st; camB = { ...still(), z: -.1 + .26 * s.f, y: st }; sb = []; }
  } else if (A === "room") camA.vx = s.look2;
  if (!world.has(A) || (B && mix > .001 && !world.has(B))) $("#load").classList.remove("off"); else if (wait && !$("#load").classList.contains("cut")) { $("#load").classList.add("off"); wait = false; }
  // 動きをおさえた見せ方では、変わったときだけ描き直す
  const now1 = calm ? JSON.stringify([A, B, mix, camA, camB, sp, sb, hole, dim, o, tint, sat, expo, vig, flash], (_, v) => (typeof v === "number" ? +v.toFixed(4) : v)) : ""; if (world.stale(now1) || !calm || now1 !== drawn) { drawn = now1;
  world.flatMix = mix; world.scene(0, A, camA, sp, { ...o, dim: A === "room" ? dim : 1, warm: A === "dawn" ? 1 : o.warm }); if (B && mix > .001) world.scene(1, B, camB, sb, { warm: B === "dawn" || B === "dojo" ? 1 : o.warm, dim: B === "room" ? dim : 1 });
  world.show({ mix: B ? mix : 0, mem: hole, time: calm ? 0 : t, sat, tint, expo, vig, flash, grain: .03 }); }
  // 手前: 雨・波形・テープ
  g.clearRect(0, 0, W, H); const k = W / world.w, out = q < 3.05 ? smooth(2.3, 3.05, q) : q < 8 ? 1 - smooth(7.6, 8, q) : q < 16.9 ? 0 : (lateLit ? .12 : 1) * smooth(16.9, TITLE, q); P.rain(g, W, H, t, Math.max(out, s.item === "window" ? mix : 0));
  if (q < 3) { const amp = smooth(0, .4, q + .3) * (1 - smooth(2.7, 3, q)); if (amp > .01) { g.globalAlpha = amp; P.wave(g, W, H, H * (portrait() ? .33 : .3), t, H * .028 * (1 + smooth(1.4, 2.1, q)), smooth(2.12, 2.4, q)); g.globalAlpha = 1; } }
  if (hole && s.f < .62) P.glass(g, { x: hole.x * k, y: hole.y * k }, 104 * world.place(camA, CK.x, CK.y, Zc).k * k, s.f * 5 + (calm ? 0 : t * .012), smooth(.04, .14, s.f) * (1 - smooth(.4, .56, s.f)));
  const rib = smooth(13.75, 14.9, q) * (1 - smooth(16.6, 17.3, q)); P.tapes(g, W, H, t, rib * (1 - s.g) * lerp(1, .74, smooth(15.6, 16, q))); { const mu = smooth(14, 14.8, q) * (1 - smooth(16.65, 17.1, q)); P.mute(g, pics.mute, W, H, t, mu, s.g, s.un, calm); P.tapes(g, W, H, t, rib * (1 - s.g), 1); } if (s.level > .03 && q > 15) P.wave(g, W, H, H * .46, t * 1.6, H * .11 * s.level, 0, "255,214,150");
  // 押せる範囲
  const room = q > ROOM[0] + .5 && q < ROOM[1] && !s.item, cam = A === "room" ? camA : null;
  for (const id in spots) { const b = spots[id]; let r = SPOT[id], ok = !!cam && (id === "tag" ? q > 7.95 && q < 9.1 && !s.item : room && (id !== "remote" || true)); if (id === "tag") { const x = TAGX() - openD() * DOOR() / 2 * 1.08, w = portrait() ? 75 : 88; r = [x - w, 380, x + w, 545, 1]; }
    if (ok) { const p1 = world.place(cam, r[0], r[1], r[4], W, H), p2 = world.place(cam, r[2], r[3], r[4], W, H); let w = p2.x - p1.x, h = p2.y - p1.y, x = p1.x, y = p1.y; if (w < 44) { x -= (44 - w) / 2; w = 44; } if (h < 44) { y -= (44 - h) / 2; h = 44; } b.style.cssText = `visibility:visible;transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px);width:${w.toFixed(1)}px;height:${h.toFixed(1)}px`; b.mid = x + w / 2; if (id === "lolo") b.body = [x + w * .16, y, x + w * .84, y + h * .8]; const l = Math.max(x, 0), rr = Math.min(x + w, W), half = b.half || 60; b.classList.toggle("cut", rr - l < 26); b.classList.toggle("got", mem.found.includes(id) || (id === "lolo" && lines > 0)); b.at = [clamp((l + rr) / 2, half + 6, W - half - 6), b.className.includes("over") ? y - 34 : y + h - 40]; } else if (b.style.visibility !== "hidden") b.style.visibility = "hidden"; }
  turn[0].hidden = !(room && !locked() && s.look > -LOOK() * .9 && Object.values(spots).some((b) => b.mid < 20 && b !== spots.tag)); turn[1].hidden = !(room && !locked() && s.look < LOOK() * .9 && Object.values(spots).some((b) => b.mid > W - 20 && b !== spots.tag));
  tidy();
  if (s.refocus && !s.item && !locked()) { const e = s.refocus; s.refocus = null; if (e.isConnected && e.style.visibility !== "hidden") e.focus({ preventScroll: true }); }
  // ヒント: 数秒止まったら、まだ見ていない物を1つだけ光らせる
  s.idle += dt; if (room && !locked() && s.idle > 4.2) { if (!s.call) { const c = ["clock", "deck", "note", "photo", "tv", "window", "dojo", "remote"].find((i) => !mem.found.includes(i) && spots[i].mid > 24 && spots[i].mid < W - 24); if (c) { s.call = c; spots[c].classList.add("call"); say(T.call[c], 4.5); callT = 6; } } } else if (s.idle < 1 && s.call) { spots[s.call].classList.remove("call"); s.call = null; } if (s.call && (callT -= dt) < 0) { spots[s.call].classList.remove("call"); s.call = null; s.idle = -4; }
  if (hintT > 0 && (hintT -= dt) <= 0) hint.classList.remove("on"); if (hintT > .01 && ((q > .3 && q < 1) || q > ROOM[1] || on)) hintT = .01;
  radio.style.opacity = 1 - smooth(.1, .3, q); radio.style.visibility = q < .3 && !on ? "visible" : "hidden";
  C.walk(q, dt); guide(q, on, room); speech(cam, q, room, dt);
  caps.forEach((c) => fade(c.p, s.item || c.talk ? 0 : smooth(c.a, c.a + .22, q) * (1 - smooth(c.b - .22, c.b, q)))); const inM = s.item === "clock" && on; memo.forEach((c) => fade(c.p, inM ? smooth(c.a - .05, c.a + .02, s.f) * (1 - smooth(c.b - .07, c.b - .03, s.f)) : 0)); if (inM && s.f > .9) find("clock");
  const show = on && s.a > .86 && (s.item !== "dojo" || s.f > .8); $("#panel").classList.toggle("on", show || (on && s.item === "clock" && s.a > .5)); const lv = q > 15.75 && q < 16.95 && !s.item; if (lend.hidden === lv) { lend.hidden = !lv; if (lv) { if (mem.lit && mode === "idle" && !heard) lendView(T.lend.again); else lendView(); } } const bar = lend.querySelector(".bar i"); if (bar) bar.style.transform = `scaleX(${clamp(heard / 2)})`;
  const tl = q > TITLE - .15; if (title.hidden === tl) { title.hidden = !tl; if (tl) titleView(); } title.style.opacity = smooth(TITLE - .15, TITLE + .3, q); bk.hidden = q > TITLE - .2; stage.classList.toggle("look", inRoom() && !locked());
  sound.frame({ song: q < 2.12 && !on ? .5 : inM && s.f > .4 && s.f < .86 ? .4 : mode === "done" || (q > 16.9 && mem.lit) ? .5 : 0, rain: q < 2.3 ? 0 : (q > 16.9 && mem.lit) || (inM && s.f > .4) ? .014 : .055 * (q > 2.3 && q < 3 ? smooth(2.3, 3, q) : 1), muffle: q > 8 && q < 16.9 && s.item !== "window" });
}

// ---- 読みこみ: はじめの場面（小さな絵で先に出す）→ はじめの場面のきれいな絵 → 雨 → 町 → 店 の順に先読みする
// あとから来る絵は、手の空いた時に1枚ずつ渡す（まとめて渡すと、動きが止まる）
const rest = () => new Promise((r) => setTimeout(r)), idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 500 }) : setTimeout(r, 24)));
let wait = true; const quick = world.quick();
async function load(n, file = n, calmly) {
  if (calmly && world.soft && world.has(n)) return; // 軽い描き方では、小さな絵のままで足りる
  const i = new Image(), src = url(file), come = new Promise((r) => { i.onload = () => r(1); i.onerror = () => r(0); }); let flat = null;
  // 絵の展開は裏側で済ませ、広げ終わったもの（flat）を渡す。できない端末では、これまでどおり絵のまま渡す
  if ((await quick) && !(calmly && world.soft)) try { const b = await (await fetch(src)).blob(); flat = await createImageBitmap(b, world.spread(n)); i.src = URL.createObjectURL(b); } catch { flat = null; }
  if (!flat) i.src = src;
  if (!(await come)) return; if (!flat) await i.decode?.().catch(() => 0); if (calmly) await idle(); pics[n] = i; world.put(n, i, 0, flat);
}
async function start() {
  // 待つのは、最初に見える字だけの小さな書体（使う字の範囲が書いてあるもの）だけ。大きな書体は、必要になった時に読まれる
  const names = { zh: ["Mashan Zero", "Song Zero", "Shippori Zero"], th: ["Charm Zero", "Thai Zero", "Shippori Zero"] }[LANG] || ["Yuji Zero", "Shippori Zero"], small = [...(document.fonts || [])].filter((f) => names.includes(f.family.replace(/["']/g, "")) && !/^U\+0+-10FFFF$/i.test(f.unicodeRange));
  const we = mem.hero === "m" ? "pair_m" : "pair", need = [["dawn-d"], ["dawn", "dawn-s"], [we, we + "-s"], ["wall"]]; let n = 0; const come = Promise.all([...need.map((x) => load(...x).then(() => $("#load").style.setProperty("--n", ++n / need.length))), ...small.map((f) => f.load().catch(() => 0))]);
  C.begin(() => LANG); // 絵を待たずに数え始める（読みこみの途中で帰った人・ゲームへ進んだ人を、数えもらさない）
  // はじめの支度は、少しずつ区切って進める（まとめると、画面が止まる）
  await rest(); for (const f of [() => world.ok && world.boot(), size, () => scrollTo(0, 0), speak, watch]) { f(); await rest(); } await come; for (const [x] of need) { world.need([x]); await rest(); }
  requestAnimationFrame(draw); await new Promise((r) => setTimeout(r, 60)); document.body.classList.remove("early"); later();
  for (const k of [["dawn", we], ["rain-d", "rain"], ["street-d", "street-bg", "street"], ["door-l", "door-r", "room-d", "room-bg", "room", "clock", "photo", "remote", "note", "lolo-off", "lolo"], ["mute", "dojo-d", "dojo", "noise", "sing_f", "hero_m", "hero_f", mem.hero === "m" ? "pair" : "pair_m"]]) await Promise.all(k.map((x) => load(x, x, 1))); ready = true; if (ask.get("note")) write({ say: 0, ask: 1, pen: 2 }[ask.get("note")] ?? 0);
}
let ready = false; start();
// 動作確認用（?check のときだけ）
if (new URLSearchParams(location.search).has("check")) window.__zero = { s, U: () => U, mem: () => mem, ready: () => ready, voice, mode: () => mode, place: (id) => { const b = spots[id]?.getBoundingClientRect(); return b && { x: b.x, y: b.y, w: b.width, h: b.height, on: spots[id].style.visibility === "visible" }; }, lang: () => LANG, sound, clock: () => { const c = world.place(mixCam(route("room", s.q), s.item ? focus(s.item) : still(), 0), CK.x, CK.y, Zc, W, H); return c; } };
