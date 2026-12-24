// アクセスの集計に送る「数」。1回の訪問につき、同じ出来事は1度だけ。名前・番号・クッキーは使わない
const seen = new Set();
export const source = () => { const q = new URLSearchParams(location.search), t = (q.get("from") || q.get("utm_source") || "").toLowerCase(); if (/^[a-z0-9_-]{1,24}$/.test(t)) return t; let h = ""; try { h = new URL(document.referrer).hostname; } catch { return "direct"; } if (h === location.hostname) return "site"; const f = [["x", /(^|\.)(x|twitter)\.com$|^t\.co$/], ["instagram", /instagram\.com$/], ["tiktok", /tiktok\.com$/], ["youtube", /(youtube\.com|youtu\.be)$/], ["line", /line\.me$/], ["facebook", /(facebook\.com|fb\.com)$/], ["google", /(^|\.)google\./], ["yahoo", /yahoo\./], ["bing", /bing\.com$/], ["vercel", /vercel\.com$/]].find((x) => x[1].test(h)); return f ? f[0] : "other"; };
let wait = [], info = null, hopped = false, far = 0, at = 0, dwell = 0, t0 = performance.now(), lang = () => "ja", on = false;
const STEPS = [["town", 2.6], ["room", 9.9], ["voice", 15.7], ["end", 17.8]];
// 追跡しない設定のブラウザ、運営の端末、自動の操作は数えない
export function allowed() {
  const nav = navigator, own = (() => { try { return localStorage.getItem("singlo-owner"); } catch { return null; } })();
  return /^http/.test(location.protocol) && !own && !nav.globalPrivacyControl && nav.doNotTrack !== "1" && (!nav.webdriver || new URLSearchParams(location.search).has("count"));
}
export const device = () => { const w = Math.min(screen.width, screen.height); return matchMedia("(pointer: coarse)").matches ? (w < 600 ? "phone" : "tablet") : "pc"; };
export function begin(getLang) {
  lang = getLang; on = allowed(); if (!on) return;
  try { const f = source(); if (f !== "site" && f !== "direct" && !localStorage.getItem("sabi-from")) localStorage.setItem("sabi-from", f); } catch { /* 残せない端末 */ } // どこから来たかの名前だけ。ゲームへ進んだときに使う
  hit("view"); setTimeout(flush, 9000); setInterval(flush, 20000); const bye = () => { const s = (performance.now() - t0) / 1000; if (document.hidden) { hit("stay:" + (s < 10 ? "s10" : s < 30 ? "s30" : s < 60 ? "s60" : s < 180 ? "s180" : "s999"), "stay"); flush(); } }; document.addEventListener("visibilitychange", bye); addEventListener("pagehide", flush);
}
export function hit(name, once = name) { if (!on || seen.has(once)) return; seen.add(once); wait.push(name); }
export const hop = () => { hopped = true; dwell = 0; }; // 目次・スキップで飛んだとき。通っていない場面は「見た」に数えない
export function walk(q, dt) {
  if (!on) return; if (q > .3 && q < 2.6 && !hopped) hit("move"); let i = 0; while (i < STEPS.length && q >= STEPS[i][1]) i++;
  if (i !== at) { at = i; dwell = 0; } else dwell += dt; if (dwell < .7) return; if (hopped) { hopped = false; far = Math.max(far, i); return; }
  if (i > far) { for (let k = far; k < i; k++) hit(STEPS[k][0]); far = i; }
}
export function flush() {
  if (!wait.length) return; if (!info) { let first = "first"; try { if (localStorage.getItem("sabi-zero-visit")) first = "again"; localStorage.setItem("sabi-zero-visit", "1"); } catch { /* 残せない端末 */ } info = { lang: lang(), dev: device(), seen: first, src: source() }; }
  const e = wait.splice(0, 40), b = new Blob([JSON.stringify({ e, ...info })], { type: "application/json" }); try { if (!navigator.sendBeacon("/api/stats", b)) wait.unshift(...e); } catch { on = false; }
}
