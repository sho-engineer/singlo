import "@fontsource/dela-gothic-one";
import "@fontsource/shippori-mincho-b1/600.css";
import "@fontsource/shippori-mincho-b1/800.css";
import "./site.css";
import { TEXT, lang } from "./text.js";
import { BEAT, DROP, TITLE } from "./film/film.js";
const L = lang(), T = TEXT[L], $ = (q, e = document) => e.querySelector(q), still = matchMedia("(prefers-reduced-motion: reduce)").matches, TABS = ["film", "story", "cast", "play", "episodes"];
document.documentElement.lang = L;
document.title = T.title;
const bg = (n) => `<picture class="bg"><source media="(orientation: portrait)" srcset="/sabi/${n}-tall.webp"><img src="/sabi/${n}-wide.webp" alt=""></picture>`;
const CAST = [["lolo"], ["hero_m", "hero_f"], ["mute"], ["mio2"], ["shihan"], ["riku"], ["ai"], ["kanade", "hibiki"], ["noboru"]], LIGHT = ["#b5521f", "#1f6a5c", "#3a3f8f", "#3c6d86", "#8e2430", "#b4471a", "#3f7fae", "#a97c12", "#66702f"], EP = [["lolo"], ["riku"], ["ai"], ["kanade", "hibiki"], ["noboru"], ["king"]];
const MADE = 3; // いま遊べる話の数（rpg/story.js の MADE と同じ。食い違うと site.ui.test.js が落ちる）
const art = (l) => l.map((x) => `<img class="a-${x}" src="/rpg/${x}.webp" alt="">`).join("");
$("#app").innerHTML = `
  <header><a class="logo" href="#home">${T.title}</a><a class="go small" href="/app/#rpg">${T.go2}</a></header>
  <section id="home">${bg("home")}<div class="title"><h1>${T.title}</h1><p>${T.tag}</p><a class="go" href="/app/#rpg">${T.go}</a><small>${T.free}</small></div></section>
  <section id="film" aria-label="${T.nav.film}"><video playsinline preload="auto" aria-label="${T.video}"></video><i class="grain"></i><div class="words" aria-hidden="true"></div><button class="start"><b>${T.watch}</b><small>${T.loud}</small></button><div class="ctl"><button data-a="sound"></button><button data-a="pause"></button><button data-a="skip">${T.skip}</button></div></section>
  <section id="story" class="reel"><div class="track">${T.story.map(([h, p], i) => `<article>${bg("story" + i)}<div class="copy"><h2>${h}</h2><p>${p}</p></div></article>`).join("")}</div></section>
  <section id="cast">${bg("cast")}<div class="stage"></div><div class="faces">${CAST.map((w, i) => `<button data-c="${i}" aria-label="${T.cast[i][0]}">${art(w.slice(-1))}</button>`).join("")}</div></section>
  <section id="play" class="reel"><div class="track">${T.play.map(([h, p], i) => `<article>${bg("play")}<img class="phone" src="/sabi/how${i}.webp" alt=""><div class="copy"><h2>${h}</h2><p>${p}</p></div></article>`).join("")}</div></section>
  <section id="episodes">${bg("episodes")}<ol>${EP.map((w, i) => `<li style="--c:${LIGHT[[0, 5, 6, 7, 8, 2][i]]}">${i < MADE ? `<a href="/app/#rpg">` : "<div>"}${art(w)}<span><small>${T.epn(i + 1)}</small><b>${T.eps[i]}</b><em>${i < MADE ? T.now : T.soon}</em></span>${i < MADE ? "</a>" : "</div>"}</li>`).join("")}</ol><p class="onward">${T.onward}</p></section>
  <nav aria-label="${T.menu}">${TABS.map((k) => `<a href="#${k}">${T.nav[k]}</a>`).join("")}</nav>`;

// 予告編: 映像に文字を重ねる（映像に焼きこまないので、言語を変えられる）
const v = $("video"), film = $("#film"), words = $(".words"), B = (b) => DROP + b * BEAT, sub = [[1.6, 4.1], [5, 7.7], [8.8, 12.2], [14, 17.6], [19.8, 21.7], [22.6, 25.2]];
const CUES = [...sub.map(([a, b], i) => [a, b, "sub", T.subs[i]]), [B(4), B(6), "card", T.cards[0]], [B(14), B(16), "card", T.cards[1]], ...T.names.map((n, i) => [B(6 + i), B(7 + i), "name", n]), [TITLE + 0.25, TITLE + 5.1, "logo", T.title], [TITLE + 1.7, TITLE + 5.1, "tag", T.tag], [TITLE + 6.6, TITLE + 7.6, "sub", T.last]];
const nodes = CUES.map(([, , c, s]) => { const e = document.createElement("p"); e.className = c; e.textContent = s; words.append(e); return e; });
const show = () => CUES.forEach(([a, b], i) => nodes[i].classList.toggle("on", v.currentTime >= a && v.currentTime < b));
const label = () => { $("[data-a=sound]").textContent = v.muted ? T.sound : T.mute; $("[data-a=pause]").textContent = v.paused ? T.resume : T.pause; };
// 最初から音ありで流す。ブラウザが触る前の音を止めたときは、大きなボタンを出して、押したら音つきで始める
const play = () => v.play().then(() => film.classList.remove("wait"), (e) => { if (e.name === "NotAllowedError") film.classList.add("wait"); label(); });
const roll = () => { if (!$("#film").classList.contains("on")) return; show(); requestAnimationFrame(roll); };
v.addEventListener("ended", () => (location.hash = "home"));
for (const e of ["play", "pause", "volumechange"]) v.addEventListener(e, label);
const reel = () => { const k = matchMedia("(orientation: portrait)").matches ? "tall" : "wide"; if (v.dataset.k !== k) { const t = v.currentTime; v.dataset.k = k; v.poster = `/sabi/${k}.jpg`; v.src = `/sabi/${k}.mp4`; if (t) v.currentTime = t; } };
$(".start").addEventListener("click", play);
$(".ctl").addEventListener("click", (e) => {
  const a = e.target.dataset.a;
  if (a === "sound") { if (v.muted) { v.muted = false; v.currentTime = 0; play(); } else v.muted = true; }
  if (a === "pause") v.paused ? play() : v.pause();
  if (a === "skip") location.hash = "home";
});
document.addEventListener("visibilitychange", () => document.hidden && v.pause());

// 登場人物
const cast = (i) => { const [n, r, s] = T.cast[i]; $("#cast").style.setProperty("--c", LIGHT[i]); $(".stage").innerHTML = `<div class="who w${CAST[i].length}">${art(CAST[i])}</div><div class="copy"><small>${r}</small><h2>${n}</h2><p>${s}</p></div>`; document.querySelectorAll(".faces button").forEach((b, k) => b.setAttribute("aria-pressed", k === i)); };
$(".faces").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) cast(+b.dataset.c); });
cast(0);
// 横に送る場面: 点と矢印
document.querySelectorAll(".reel").forEach((s) => {
  const t = $(".track", s), n = t.children.length, at = () => Math.round(t.scrollLeft / t.clientWidth), to = (i) => t.scrollTo({ left: i * t.clientWidth, behavior: still ? "auto" : "smooth" }), d = document.createElement("div");
  d.className = "steps"; d.innerHTML = `<button aria-label="${T.prev}">‹</button><span></span><button aria-label="${T.next}">›</button>`; s.append(d);
  const mark = () => { const i = at(); $("span", d).textContent = `${i + 1} / ${n}`; d.firstChild.disabled = !i; d.lastChild.disabled = i === n - 1; [...t.children].forEach((c, k) => c.classList.toggle("on", k === i)); };
  d.firstChild.onclick = () => to(at() - 1); d.lastChild.onclick = () => to(at() + 1); t.addEventListener("scroll", mark, { passive: true }); mark();
  s.addEventListener("open", () => { t.scrollTo({ left: 0, behavior: "instant" }); mark(); });
});
function go() {
  const h = location.hash.slice(1), k = [...TABS, "home"].includes(h) ? h : still ? "home" : "film";
  document.body.dataset.at = k;
  document.querySelectorAll("#app > section").forEach((s) => { const on = s.id === k; if (on && !s.classList.contains("on")) s.dispatchEvent(new Event("open")); s.classList.toggle("on", on); s.inert = !on; });
  document.querySelectorAll("nav a").forEach((a) => (a.hash === "#" + k ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  if (k === "film") { reel(); v.currentTime = 0; play(); label(); requestAnimationFrame(roll); } else v.pause();
}
addEventListener("hashchange", go);
addEventListener("resize", () => { if (document.body.dataset.at === "film") { const p = v.paused; reel(); if (!p) play(); } });
addEventListener("keydown", (e) => { const t = $("section.on .track"), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (t && d) t.scrollBy({ left: d * t.clientWidth, behavior: "smooth" }); });
go();
