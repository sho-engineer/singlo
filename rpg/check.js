// 見た目の試験で使う、共通の確かめ
// 画面の文字を、見えない改行の印（breaks.js の U+200B）を外して読む。はじめに一度だけ呼ぶ
export const plain = (page) => { const kind = Object.getPrototypeOf(page.locator("body")), bare = (x) => (Array.isArray(x) ? x.map(bare) : typeof x === "string" ? x.replace(/\u200b/g, "") : x); if (kind.bare) return; kind.bare = true; for (const k of ["innerText", "textContent", "allInnerTexts", "allTextContents"]) { const f = kind[k]; kind[k] = async function (...a) { return bare(await f.apply(this, a)); }; } };
// 歌う前と歌い終わりの板: ボタンは中身に重ならず、いつも画面の中にある。帯の文に、数字を重ねない
export const clear = (page) => page.evaluate(() => {
  const at = (e) => e.getBoundingClientRect(), bad = [];
  for (const s of document.querySelectorAll(".slip.split")) { const a = at(s.querySelector(".acts")), go = s.querySelector(".acts > .go") || s.querySelector(".acts > button"); if (at(s.querySelector(".in")).bottom > a.top + 1) bad.push("ボタンが中身に重なる"); if (go && (at(go).bottom > innerHeight + 1 || at(go).top < 0)) bad.push("ボタンが画面の外"); }
  const band = document.querySelector(".keepon b"), hit = document.querySelector(".strike:not(.big)");
  if (band && hit && hit.offsetWidth) { const r = document.createRange(); r.selectNodeContents(band); const b = r.getBoundingClientRect(), h = at(hit); if (h.left < b.right && h.right > b.left && h.top < b.bottom && h.bottom > b.top) bad.push("数字が文に重なる"); }
  return bad.join("、");
});
// 歌っている間ずっと、舞台の上の文字どうしが重なっていないかを見張る。page.addInitScript(lapWatch) → 終わりに await laps(page)
export const lapWatch = () => {
  const NAMES = [".strike", ".chain", ".telop", ".keepon", ".cutin", ".sabicut b", ".until", ".foe", ".truth", ".pause", ".finish", ".vital"];
  const box = (e) => { let r = null; const w = document.createTreeWalker(e, 4); while (w.nextNode()) { if (!w.currentNode.data.trim()) continue; const g = document.createRange(); g.selectNodeContents(w.currentNode); for (const q of g.getClientRects()) if (q.width > 2) r = r ? { l: Math.min(r.l, q.left), t: Math.min(r.t, q.top), r: Math.max(r.r, q.right), b: Math.max(r.b, q.bottom) } : { l: q.left, t: q.top, r: q.right, b: q.bottom }; } return r; };
  const seen = (e) => { let o = 1; for (let p = e; p; p = p.parentElement) o *= +getComputedStyle(p).opacity; return o > 0.35 && e.checkVisibility({ visibilityProperty: true }); };
  setInterval(() => {
    if (!document.querySelector(".battle .enemy, .echoing")) return;
    const l = NAMES.flatMap((k) => [...document.querySelectorAll(k)].filter(seen).map((e) => ({ k, e, b: box(e), s: e.textContent.slice(0, 16) }))).filter((x) => x.b), all = JSON.parse(sessionStorage.laps || "{}"); let any = false;
    for (const [i, p] of l.entries()) for (const q of l.slice(i + 1)) {
      if (p.k === q.k || p.e.contains(q.e) || q.e.contains(p.e)) continue;
      const w = Math.min(p.b.r, q.b.r) - Math.max(p.b.l, q.b.l), h = Math.min(p.b.b, q.b.b) - Math.max(p.b.t, q.b.t); if (w < 4 || h < 4) continue;
      const x = (all[p.k + "×" + q.k] ||= { n: 0 }); x.n++; x.eg = p.s + " / " + q.s + " " + Math.round(w) + "x" + Math.round(h); any = true;
    }
    if (any) sessionStorage.laps = JSON.stringify(all);
  }, 100);
};
export const laps = (page) => page.evaluate(() => Object.entries(JSON.parse(sessionStorage.laps || "{}")).filter(([, x]) => x.n > 1).map(([k, x]) => `${k} ${x.n}回 ${x.eg}`).join("、"));
