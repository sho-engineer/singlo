import "@fontsource/shippori-mincho-b1/600.css";
import "./privacy.css";
// 質問は、サイトのノートと同じ入れ物に残す（どちらで開いても、返事が読める）
const ASK = "sabi-zero-ask", API = "/api/feedback", $ = (s) => document.querySelector(s), read = () => { try { return JSON.parse(localStorage.getItem(ASK)) || []; } catch { return []; } }, keep = (x) => { try { localStorage.setItem(ASK, JSON.stringify(x)); } catch { /* 残せない端末 */ } };
const WORD = {
  ja: { sent: "届きました。返事が来たら、下に出ます。", many: "少し時間をおいてから、送ってください。", fail: "送れませんでした。書いた文は残っています。", yours: "あなたの質問", wait: "返事を待っています", re: "返事", sure: "物語の進み具合も、歌本も、録音も消えます。元には戻せません。ログインしている方の、アカウントに預けた続きは残ります。", yes: "すべて消す", no: "やめる", done: "消しました。" },
  en: { sent: "Sent. The answer will appear below.", many: "Please wait a little and try again.", fail: "It could not be sent. Your text is still here.", yours: "Your questions", wait: "Waiting for an answer", re: "Answer", sure: "This erases your progress, song list and recordings. It cannot be undone. Progress saved to an account stays there.", yes: "Erase everything", no: "Cancel", done: "Erased." },
};
let lang = new URLSearchParams(location.search).get("lang") === "en" ? "en" : "ja";
function show() {
  for (const l of ["ja", "en"]) $("#" + l).hidden = l !== lang; document.documentElement.lang = lang; const b = $("#lang"); b.textContent = lang === "ja" ? "English" : "日本語"; b.lang = lang === "ja" ? "en" : "ja";
  document.title = lang === "ja" ? "プライバシーと利用のきまり｜サビどろぼう" : "Privacy and terms | サビどろぼう"; mine();
}
$("#lang").onclick = () => { lang = lang === "ja" ? "en" : "ja"; history.replaceState(null, "", lang === "en" ? "?lang=en" : location.pathname); show(); scrollTo(0, 0); };
function mine() {
  const box = $(`#${lang} .mine`), w = WORD[lang], list = read(); box.replaceChildren(); if (!list.length) return; const h = document.createElement("h3"); h.textContent = w.yours; box.append(h);
  for (const q of list) { const d = document.createElement("div"), a = document.createElement("p"), b = document.createElement("p"); a.textContent = q.q; b.className = "re"; b.textContent = q.a ? `${w.re}: ${q.a}` : w.wait; d.append(a, b); box.append(d); }
}
async function answers() { const wait = read().filter((q) => !q.a).map((q) => q.id); if (!wait.length) return; try { const r = await (await fetch(`${API}?q=${wait.join()}`)).json(); keep(read().map((q) => (r.answers?.[q.id] ? { ...q, a: r.answers[q.id] } : q))); mine(); } catch { /* 次に開いたときに、また見る */ } }
for (const f of document.querySelectorAll("form")) f.onsubmit = async (e) => {
  e.preventDefault(); const w = WORD[lang], t = f.querySelector("textarea"), msg = f.querySelector(".state"), b = f.querySelector("button"), text = t.value.trim(); if (!text) return; b.disabled = true; msg.textContent = "";
  try { const r = await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: "ask", text, lang, step: "privacy" }) }); if (!r.ok) msg.textContent = r.status === 429 ? w.many : w.fail; else { const { id } = await r.json(); keep([{ id, q: text }, ...read()].slice(0, 10)); t.value = ""; msg.textContent = w.sent; mine(); } } catch { msg.textContent = w.fail; }
  b.disabled = false;
};
for (const id of ["wipe", "wipe-en"]) { const box = $("#" + id), first = box.firstElementChild; first.onclick = () => {
  const w = WORD[lang], p = document.createElement("p"), y = document.createElement("button"), n = document.createElement("button"), row = document.createElement("div"); p.textContent = w.sure; y.textContent = w.yes; y.className = "red"; n.textContent = w.no; row.className = "row"; row.append(n, y); box.replaceChildren(p, row); n.focus();
  n.onclick = () => { box.replaceChildren(first); first.focus(); };
  y.onclick = async () => { try { localStorage.clear(); sessionStorage.clear(); for (const d of (await indexedDB.databases?.()) || [{ name: "singlo-rpg" }, { name: "keyval-store" }]) indexedDB.deleteDatabase(d.name); } catch { /* 残せない端末には、もともと何もない */ } const m = document.createElement("p"); m.textContent = w.done; m.setAttribute("role", "status"); box.replaceChildren(m); mine(); };
}; }
show(); answers();
if (!CSS.supports("word-break", "auto-phrase")) import("../rpg/breaks").then((m) => m.start()).catch(() => {});
