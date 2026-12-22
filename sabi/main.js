import "@fontsource/dela-gothic-one";
import "@fontsource-variable/noto-sans-jp";
import "./site.css";
import { TEXT, lang } from "./text.js";
import { draw, load, SONG, END } from "./trailer.js";
import { band } from "../rpg/band.js";
const L = lang(), T = TEXT[L], still = matchMedia("(prefers-reduced-motion: reduce)").matches, POSTER = 79;
document.documentElement.lang = L;
document.title = T.title;
const el = (h) => { const t = document.createElement("template"); t.innerHTML = h.trim(); return t.content.firstChild; };
const EP = [["lolo"], ["riku"], ["ai"], ["hibiki", "kanade"], ["noboru"], ["king"]], play = (c = "") => `<a class="play ${c}" href="/#rpg">${T.play}</a>`;
document.querySelector("#app").append(el(`<div>
  <section class="film" aria-label="${T.title}"><canvas role="img" aria-label="${T.video}"></canvas><div class="bars" aria-hidden="true"></div>
    <div class="ctl"><button data-a="sound"></button><button data-a="pause"></button></div>
    <div class="last" hidden><h1>${T.title}</h1><p>${T.tag}</p>${play()}<button data-a="replay">${T.replay}</button></div></section>
  <section class="shot s1"><i style="background-image:url(/rpg/night.webp)"></i><b class="moon"></b><img class="foe" src="/rpg/noise.webp" alt=""><svg viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M0 90C40 20 70 110 110 60S180 10 220 66 290 104 330 50 380 30 400 40"/></svg><img class="me" src="/rpg/hero_f.webp" alt=""><div class="say"><h2>${T.s1[0]}</h2><p>${T.s1[1]}</p></div></section>
  <section class="shot s2"><img class="me" src="/rpg/hibiki.webp" alt=""><img class="me two" src="/rpg/kanade.webp" alt=""><div class="say"><h2>${T.s2[0]}</h2><p>${T.s2[1]}</p></div></section>
  <section class="shot s3"><i style="background-image:url(/rpg/port.webp)"></i><img class="me" src="/rpg/ai.webp" alt=""><div class="say"><h2>${T.s3[0]}</h2><p>${T.s3[1]}</p></div></section>
  <section class="reel"><h2>${T.ep}</h2><ol>${EP.map((w, i) => `<li class="e${i}">${w.map((x) => `<img src="/rpg/${x}.webp" alt="" loading="lazy">`).join("")}<div><small>${T.epn(i + 1)}</small><b>${T.eps[i]}</b><span>${i ? T.soon : T.now}</span></div></li>`).join("")}</ol></section>
  <section class="shot s4"><i style="background-image:url(/rpg/port.webp)"></i><img class="me" src="/rpg/hero_m.webp" alt=""><img class="mic" src="/rpg/lolo.webp" alt=""><div class="say"><h2>${T.end}</h2>${play()}<p>${T.free}</p></div></section>
</div>`));
const $ = (q) => document.querySelector(q), film = $(".film"), cv = $("canvas"), g = cv.getContext("2d"), last = $(".last"), bSound = $("[data-a=sound]"), bPause = $("[data-a=pause]");
let pic, at = still ? POSTER : 0, run = !still, prev = 0, ctx, tune, seen = true;
const label = () => { bSound.textContent = tune ? T.mute : T.sound; bPause.textContent = run ? T.pause : T.resume; bPause.hidden = at >= POSTER; last.hidden = at < 76; };
function paint() {
  const s = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * s), h = Math.round(cv.clientHeight * s);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  draw(g, w, h, at, pic, T);
}
function silence() { tune?.stop(); tune = null; ctx?.close(); ctx = null; }
function frame(now) {
  requestAnimationFrame(frame);
  const d = Math.min(100, now - prev);
  prev = now;
  if (!run || !seen || document.hidden) return;
  at = tune ? Math.max(0, tune.beat()) : at + (d / 1000) * (SONG.bpm / 60);
  if (at >= POSTER) { at = POSTER; run = false; silence(); }
  paint(); label();
}
// 音は、押されたときだけ出す。曲は最初から流し、絵もそこに合わせる
async function sound() {
  if (tune) { silence(); return label(); }
  ctx = new AudioContext(); await ctx.resume();
  at = 0; run = true; tune = band(ctx, SONG, { back: 0.55, guide: 0.55 });
  label();
}
film.addEventListener("click", (e) => {
  const a = e.target.dataset.a;
  if (a === "sound") sound();
  if (a === "replay") { silence(); at = 0; run = true; prev = performance.now(); if (still) sound(); label(); }
  if (a === "pause") { run = !run; tune && (run ? ctx.resume() : ctx.suspend()); label(); }
});
const hold = () => { const ok = seen && !document.hidden; if (tune && run) ok ? ctx.resume() : ctx.suspend(); };
document.addEventListener("visibilitychange", hold);
new IntersectionObserver(([e]) => { seen = e.isIntersecting; hold(); }, { threshold: 0.15 }).observe(film);
const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add("on")), { threshold: 0.35 });
document.querySelectorAll(".shot, .reel").forEach((x) => io.observe(x));
addEventListener("resize", () => pic && paint());
load(T).then((p) => { pic = p; prev = performance.now(); label(); paint(); requestAnimationFrame(frame); film.classList.add("ready"); window.film = { seek: (b) => { run = false; at = b; paint(); label(); }, at: () => at }; });
