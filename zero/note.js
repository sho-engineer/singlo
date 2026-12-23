// 5番ルームの「ひとことノート」: 感想・質問・ことばの赤ペン。書きかけは消えない。送れない環境では、写して渡せる
import { T, LANG, TEXT, fill } from "./content.js"; import { hit } from "./count.js";
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 残せない端末でも書ける */ } };
const draft = { say: "", ask: "", kind: 0, tab: 0, open: "story" }, KINDS = ["good", "bug", "wish"], API = "/api/feedback"; let up = null;
const ready = async () => { if (up !== null) return up; if (!/^http/.test(location.protocol)) return (up = false); try { up = (await (await fetch(API)).json()).enabled === true; } catch { return false; } return up; };
const post = async (body) => { try { const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, lang: LANG, step: "zero" }) }); if (r.ok) { hit("note"); hit("note:" + (body.kind === "ask" || body.kind === "words" ? body.kind : "say")); } return r.ok ? await r.json() : { bad: r.status === 429 ? T.note.many : r.status === 503 ? T.note.off : T.note.fail }; } catch { return { bad: T.note.fail }; } };
async function copy(text) { try { await navigator.clipboard.writeText(text); return true; } catch { const a = el("textarea"); a.value = text; a.style.cssText = "position:fixed;opacity:0"; document.body.append(a); a.select(); let ok = false; try { ok = document.execCommand("copy"); } catch { /* 下で伝える */ } a.remove(); return ok; } }
// どの文を、どの見出しに入れるか
const GROUP = { story: ["meta", "name", "tagline", "ep0", "caps", "clock", "window", "lolo", "loloAgain", "loloLit", "call"], people: ["tapes"], game: ["ch", "eps", "skills"], screen: ["items", "dial", "cue", "ui", "deck", "tv", "remote", "photo", "dojo", "lend", "end", "menu"], note: ["note"] };
export function lines(t) { const out = {}; const walk = (o, k) => { if (typeof o === "string") out[k] = o; else for (const i in o) walk(o[i], k ? k + "." + i : i); }; walk(t, ""); return out; }

export function setTab(i) { draft.tab = i; }
export function notebook(card) {
  const N = T.note; card.classList.add("paper"); card.replaceChildren(); const tabs = el("div", "tabs"), body = el("div", "sheet"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", N.head);
  N.tabs.forEach((n, i) => { const b = el("button", "", n); b.setAttribute("aria-pressed", draft.tab === i); b.onclick = () => { draft.tab = i; notebook(card); card.scrollTop = 0; card.querySelectorAll(".tabs button")[i].focus({ preventScroll: true }); }; tabs.append(b); });
  card.append(tabs, body); body.append(el("h2", "", N.head)); [say, ask, pen][draft.tab](body, () => notebook(card));
}
function writing(key, label, rows) { const l = el("label", "ink"), a = el("textarea"); l.append(el("span", "", label), a); a.rows = rows; a.maxLength = 1000; a.value = draft[key]; a.oninput = () => (draft[key] = a.value); return [l, a]; }
const status = () => { const p = el("p", "state"); p.setAttribute("role", "status"); return p; };
// 送る。つながらない所では、同じボタンが「コピーする」になる
function sender(label, get, body, after, msg) {
  const b = el("button", "btn main", label); let off = false; ready().then((x) => { if (!x) { off = true; b.textContent = T.note.penCopy; msg.textContent = T.note.off; } });
  b.onclick = async () => { const text = get().trim(); if (!text) return; b.disabled = true; if (off) msg.textContent = (await copy(text)) ? T.note.copied : T.note.fail; else { const r = await post({ ...body(), text }); if (r.bad) msg.textContent = r.bad; else return after(r, text); } b.disabled = false; }; return b;
}
function say(box, again) {
  const N = T.note, k = el("div", "row"), msg = status(), [l, a] = writing("say", N.body, 5); N.kinds.forEach((n, i) => { const b = el("button", "stamp", n); b.setAttribute("aria-pressed", draft.kind === i); b.onclick = () => { draft.kind = i; [...k.children].forEach((x, j) => x.setAttribute("aria-pressed", j === i)); }; k.append(b); });
  const send = sender(N.send, () => a.value, () => ({ kind: KINDS[draft.kind] }), () => { draft.say = ""; box.replaceChildren(el("h2", "", N.head)); const p = el("p", "line", N.sent), m = el("button", "btn", N.more); p.setAttribute("role", "status"); m.onclick = again; const r = el("div", "row"); r.append(m); box.append(p, r); m.focus({ preventScroll: true }); }, msg); const r = el("div", "row"); r.append(send); box.append(el("p", "", N.say), k, l, r, msg, el("p", "fine", N.rule));
}
function ask(box, again) {
  const N = T.note, msg = status(), [l, a] = writing("ask", N.askBody, 3), mine = read("sabi-zero-ask", []); if (mine.length) {
    const u = el("div", "mine"); u.append(el("h3", "", N.yours)); const rows = mine.map((q) => { const d = el("div", "qa"), w = el("p", "re", q.a ? `${N.reply}: ${q.a}` : N.wait); d.append(el("p", "q", q.q), w); u.append(d); return [q, w]; }); u.append(el("p", "fine", N.keep)); box.append(u);
    const wait = mine.filter((q) => !q.a).map((q) => q.id); if (wait.length) ready().then(async (x) => { if (!x) return; try { const r = await (await fetch(`${API}?q=${wait.join()}`)).json(); for (const [q, w] of rows) if (r.answers?.[q.id]) { q.a = r.answers[q.id]; w.textContent = `${N.reply}: ${q.a}`; } write("sabi-zero-ask", mine); } catch { /* 次に開いたときに、また見る */ } }); }
  const send = sender(N.askSend, () => a.value, () => ({ kind: "ask" }), (r, q) => { draft.ask = ""; write("sabi-zero-ask", [{ id: r.id, q }, ...mine].slice(0, 10)); again(); const s = document.querySelector(".sheet .state"); if (s) s.textContent = T.note.askSent; }, msg); const r = el("div", "row"); r.append(send);
  box.append(el("p", "", N.askSay), l, r, msg, el("p", "fine", N.rule), el("h3", "", N.faqHead)); for (const [q, x] of N.faq) { const d = el("details"); d.append(el("summary", "", q), el("p", "", x)); box.append(d); }
}
function pen(box) {
  const N = T.note, here = lines(T), base = lines(TEXT.ja), all = read("sabi-zero-pen", {}), my = (all[LANG] ||= { ok: [], fix: {}, sent: {} }), keep = () => { write("sabi-zero-pen", all); n.textContent = fill(N.count, { n: my.ok.length + Object.keys(my.fix).length, m: total }); }; let total = 0;
  const n = el("p", "count"), msg = status(); box.append(el("p", "", N.penSay), el("p", "fine", N.penHow), n);
  for (const g in GROUP) {
    const keys = Object.keys(here).filter((k) => GROUP[g].includes(k.split(".")[0]) && /[\p{L}]{2}/u.test(here[k])), d = el("details", "group"); total += keys.length; d.append(el("summary", "", N.groups[g])); d.open = draft.open === g;
    let made = false; const make = () => { if (made) return; made = true; for (const k of keys) d.append(row(k)); }; if (d.open) make(); d.ontoggle = () => { if (d.open) { draft.open = g; make(); } }; box.append(d);
  }
  function row(k) {
    const r = el("div", "word"), t = el("p", "now", here[k]), b = el("div", "marks"), ok = el("button", "mark", "○"), fx = el("button", "mark red", N.fix); r.dataset.key = k; ok.setAttribute("aria-label", N.ok); if (LANG !== "ja") { const j = el("p", "ja", base[k]); j.lang = "ja"; j.title = N.penJa; r.append(j); } const re = el("p", "re"); b.append(ok, fx); r.append(t, re, b);
    const paint = () => { const f = my.fix[k]; ok.setAttribute("aria-pressed", my.ok.includes(k)); fx.setAttribute("aria-pressed", !!f); re.textContent = f || ""; re.hidden = !f; t.classList.toggle("cut", !!f); }; paint();
    ok.onclick = () => { my.ok = my.ok.includes(k) ? my.ok.filter((x) => x !== k) : [...my.ok, k]; delete my.fix[k]; r.querySelector(".ink")?.remove(); paint(); keep(); };
    fx.onclick = () => { if (r.querySelector(".ink")) return r.querySelector("textarea").focus(); const l = el("label", "ink"), a = el("textarea"), s = el("button", "btn main", N.save); a.rows = 2; a.maxLength = 300; a.value = my.fix[k] || here[k]; l.append(el("span", "", N.better), a, s); s.onclick = (e) => { e.preventDefault(); const v = a.value.trim(); my.ok = my.ok.filter((x) => x !== k); if (v && v !== here[k]) my.fix[k] = v; else delete my.fix[k]; l.remove(); paint(); keep(); fx.focus({ preventScroll: true }); }; r.append(l); a.focus({ preventScroll: true }); }; return r;
  }
  const send = el("button", "btn main", N.penSend), cp = el("button", "btn", N.penCopy), foot = el("div", "row foot"), left = () => ({ ok: my.ok.filter((k) => my.sent[k] !== "○"), fix: Object.entries(my.fix).filter(([k, v]) => my.sent[k] !== v) }), empty = () => !my.ok.length && !Object.keys(my.fix).length; ready().then((x) => { if (!x) { send.remove(); cp.classList.add("main"); msg.textContent = N.off; } });
  send.onclick = async () => { const x = left(); if (empty()) return (msg.textContent = N.penNone); send.disabled = true; let bad = ""; while (!bad && (x.ok.length || x.fix.length)) { const ok = x.ok.slice(0, 40), fix = x.fix.slice(0, 5); const r = await post({ kind: "words", ok, fix: fix.map(([key, text]) => ({ key, was: here[key], text })) }); if (r.bad) bad = r.bad; else { for (const k of ok) my.sent[k] = "○"; for (const [k, v] of fix) my.sent[k] = v; x.ok.splice(0, 40); x.fix.splice(0, 5); } } keep(); msg.textContent = bad || N.sent; send.disabled = false; };
  cp.onclick = async () => { if (empty()) return (msg.textContent = N.penNone); msg.textContent = (await copy(`[${LANG}] ${T.name} / ${N.tabs[2]}\n○ ${my.ok.length}\n\n` + Object.entries(my.fix).map(([k, v]) => `${k}\n  ja: ${base[k]}\n  - ${here[k]}\n  + ${v}`).join("\n\n"))) ? N.copied : N.fail; };
  foot.append(send, cp); box.append(foot, msg); keep();
}
