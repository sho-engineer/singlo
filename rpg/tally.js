// ゲームの集計に送る「数」。どの場面まで進んだかだけ。名前・声・曲名・端末の番号は送らない
import { source, allowed, device } from "../zero/count";
const KEY = "rpgTally", today = () => { const d = new Date(); return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5); };
let on = false, begun = false, wait = [], timer = 0, mem = null;
const keep = () => { try { localStorage[KEY] = JSON.stringify(mem); } catch { /* 残せない端末 */ } };
// best = いままでに進んだ場面の数
export function begin(best) {
  if (begun) return; begun = true; on = allowed(); if (!on) return;
  try { mem = JSON.parse(localStorage[KEY] || "null"); } catch { /* こわれていたら、作り直す */ }
  if (!mem) {
    let from = source(); try { if (from === "site" || from === "direct") from = localStorage.getItem("sabi-from") || from; } catch { /* そのまま */ }
    mem = { from, day: today(), fresh: !best, done: [], at: "", marks: [] }; if (!best) hit("new"); keep();
  }
  const gone = today() - mem.day; hit("open"); if (mem.fresh && gone === 1) once("day1"); if (mem.fresh && gone >= 1 && gone <= 7) once("week1");
  addEventListener("pagehide", flush); document.addEventListener("visibilitychange", () => document.hidden && flush());
}
export function hit(name) { if (!on) return; wait.push(name); clearTimeout(timer); timer = setTimeout(flush, 1500); }
export function once(name) { if (!on || mem.done.includes(name)) return; mem.done.push(name); keep(); hit(name); } // この端末で一度だけ
export const noMic = () => once("mic:no"), noTube = () => once("yt:no");
export function mark(kind, id) { if (!on) return; if (mem.at !== id) { mem.at = id; mem.marks = []; } if (mem.marks.includes(kind)) return; mem.marks.push(kind); keep(); hit(kind + ":" + id); } // 同じ場面で一度だけ
function flush() {
  clearTimeout(timer); if (!wait.length) return; const e = wait.splice(0, 40), b = new Blob([JSON.stringify({ of: "game", e, dev: device(), src: mem.from })], { type: "application/json" });
  try { if (!navigator.sendBeacon("/api/stats", b)) wait.unshift(...e); } catch { on = false; }
}
