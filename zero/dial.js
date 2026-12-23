// 言葉えらび = 港のラジオ。針を合わせると、町の言葉が変わる
import { T, LANG, STATIONS } from "./content.js";
export function dial(tune) {
  const d = document.createElement("div"); d.className = "dial"; d.innerHTML = `<p class="kick"></p><div class="glass" role="group"><i class="needle"></i></div><small></small>`; const g = d.querySelector(".glass"); let at = LANG;
  STATIONS.forEach(([id, name, tag], i) => { const b = document.createElement("button"); b.textContent = name; b.lang = tag; b.dataset.lang = id; b.style.left = (i + .5) / STATIONS.length * 100 + "%"; b.onclick = () => pick(id); g.append(b); });
  const pick = (id) => { if (id === at) return; at = id; tune(id); }; d.paint = () => { at = LANG; const i = STATIONS.findIndex((x) => x[0] === LANG); g.style.setProperty("--x", (i + .5) / STATIONS.length * 100 + "%"); d.querySelector(".kick").textContent = T.dial.label; d.querySelector("small").textContent = T.dial.help; g.setAttribute("aria-label", T.dial.label); g.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.lang === LANG)); };
  g.onpointerdown = (e) => { g.onpointermove = (v) => { if (Math.abs(v.clientX - e.clientX) < 10) return; const r = g.getBoundingClientRect(); pick(STATIONS[Math.min(STATIONS.length - 1, Math.max(0, Math.floor((v.clientX - r.left) / r.width * STATIONS.length)))][0]); }; const off = () => { g.onpointermove = null; removeEventListener("pointerup", off); removeEventListener("pointercancel", off); }; addEventListener("pointerup", off); addEventListener("pointercancel", off); };
  d.paint(); return d;
}
