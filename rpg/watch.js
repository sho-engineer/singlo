// 不具合の見張り: 画面が止まったことと、その場所だけを送る。名前・声・曲名・入力した文は送らない
import { allowed, device } from "../zero/count";
const QUIET = /ResizeObserver|^Script error|AbortError|NotAllowedError|The play\(\) request|Load failed$|Failed to fetch$|NetworkError/i; // ブラウザのいつもの知らせと、通信の切れ目
let place = "title", sent = new Set();
export const here = (id) => { place = id; };
const maker = () => { const u = navigator.userAgent; return /iPhone|iPad/.test(u) ? "ios" : /Android/.test(u) ? "android" : /Firefox/.test(u) ? "firefox" : /Chrome/.test(u) ? "chrome" : /Safari/.test(u) ? "safari" : "other"; };
export const tidy = (m) => String(m || "").replace(/https?:\/\/\S+/g, "(url)").replace(/["'「『].*?["'」』]/g, "…").replace(/\d{3,}/g, "#").replace(/\s+/g, " ").trim().slice(0, 120);
export function tell(error, kind = "e") {
  const m = tidy(error?.message || error), key = place + m; if (!m || QUIET.test(m) || QUIET.test(error?.name || "") || sent.has(key) || sent.size > 7 || !allowed()) return;
  sent.add(key); try { navigator.sendBeacon("/api/stats", new Blob([JSON.stringify({ of: "err", at: place, kind, m, by: maker(), dev: device() })], { type: "application/json" })); } catch { /* 送れなくても、遊びは止めない */ }
}
export function watch() { addEventListener("error", (e) => e.message && tell(e.error || e.message)); addEventListener("unhandledrejection", (e) => tell(e.reason)); }
