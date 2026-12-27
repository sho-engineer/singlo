import "@fontsource/shippori-mincho-b1/600.css";
import "./privacy.css";
// 質問は、サイトのノートと同じ入れ物に残す（どちらで開いても、返事が読める）
const ASK = "sabi-zero-ask", API = "/api/feedback", $ = (s) => document.querySelector(s), read = () => { try { return JSON.parse(localStorage.getItem(ASK)) || []; } catch { return []; } }, keep = (x) => { try { localStorage.setItem(ASK, JSON.stringify(x)); } catch { /* 残せない端末 */ } };
const WORD = {
  ja: { sent: "送信しました。回答は、この下に表示されます。", many: "送信回数の上限に達しました。しばらくしてから、もう一度お試しください。", fail: "送信できませんでした。入力した内容は残っています。", yours: "送信した質問", wait: "回答をお待ちください", re: "回答", sure: "物語の進行状況、歌本、録音など、この端末のデータをすべて削除します。元に戻すことはできません。アカウントに保存したデータは削除されません。", yes: "すべて削除する", no: "キャンセル", done: "削除しました。" },
  en: { sent: "Sent. The reply will appear below.", many: "You’ve reached the sending limit. Please try again later.", fail: "Your question couldn’t be sent. Your text is still here.", yours: "Your questions", wait: "Awaiting a reply", re: "Reply", sure: "This deletes all data on this device, including your story progress, songbook and recordings. It can’t be undone. Data saved to your account won’t be deleted.", yes: "Delete all data", no: "Cancel", done: "Deleted." },
};
let lang = new URLSearchParams(location.search).get("lang") === "en" ? "en" : "ja";
function show() {
  for (const l of ["ja", "en"]) $("#" + l).hidden = l !== lang; document.documentElement.lang = lang; const b = $("#lang"); b.textContent = lang === "ja" ? "English" : "日本語"; b.lang = lang === "ja" ? "en" : "ja";
  document.title = lang === "ja" ? "プライバシーポリシー・利用規約｜サビどろぼう" : "Privacy Policy and Terms of Use | サビどろぼう"; mine();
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
// 応援パックを売っているときだけ、無料の説明を差しかえ、支払いと販売者の説明を出す
fetch("/api/pay").then((r) => (r.ok ? r.json() : {})).then(async (x) => {
  if (!x.enabled || x.test) return; const { LAW } = await import("../rpg/plans.js");
  document.querySelector("dl.law").replaceChildren(...LAW(x).map(([k, v]) => { const d = document.createElement("div"), a = document.createElement("dt"), b = document.createElement("dd"); a.textContent = k; b.textContent = v; d.append(a, b); return d; }));
  for (const e of document.querySelectorAll(".sold")) e.hidden = false; for (const e of document.querySelectorAll(".free")) e.hidden = true; if (location.hash === "#shop") $("#shop").scrollIntoView();
}).catch(() => {});
import("../rpg/breaks").then((m) => m.start()).catch(() => {});
import { steady } from "../rpg/tz.js"; steady();
