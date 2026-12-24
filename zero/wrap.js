// 改行。日本語・中国語は言葉の切れ目でだけ折る。短い文は、行の長さをそろえる
// ブラウザの text-wrap: pretty / balance は、Safari で字間と合わさると余白があっても途中で折るので使わない
// 切れ目のデータ（phrase/）は Google BudouX 0.11.0（Apache-2.0 https://www.apache.org/licenses/LICENSE-2.0）
import { model as ja } from "./phrase/ja.js"; import { model as zh } from "./phrase/zh.js";
const sum = (m) => Object.values(m).reduce((a, g) => a + Object.values(g).reduce((x, y) => x + y, 0), 0), TOTAL = new Map([ja, zh].map((m) => [m, sum(m)]));
const LOOK = [["UW1", -3, 1], ["UW2", -2, 1], ["UW3", -1, 1], ["UW4", 0, 1], ["UW5", 1, 1], ["UW6", 2, 1], ["BW1", -2, 2], ["BW2", -1, 2], ["BW3", 0, 2], ["TW1", -3, 3], ["TW2", -2, 3], ["TW3", -1, 3], ["TW4", 0, 3]];
const NOHEAD = /^[\s、。，．・：；！？!?）」』】〉》…ー〜々ぁぃぅぇぉっゃゅょァィゥェォッャュョ:;,.)”’]/, NOTAIL = /[（「『【〈《(“‘…]$/;
// 割らない言葉。データだけでは途中で切れてしまうもの。文を変えたら SHOW=1 node zero/wrap.test.js で見直す
const JA = "凪ヶ浦 となり むこう ふくまれ 歌い手 歌い方 持ち去った もう一度 その人 この人 この町 その話 あの頃 気がする 気になる この端末 この言葉 この予告編 このページ", ZH = "凪之浦 麦克风 双胞胎 高架桥 吉他 件行李 行李罢了 卡带 磁带 预告篇 制作中 那一段 那一话 那个 这一页 这个 这台设备 一首一首 不知是谁 没关系 难为情 为什么 为自己 不起来 想不起来 说不出口 有话说 地下室 却不肯 任何人 不擅长 被偷走 所在 十七分 凌晨四点 滑动 向下 向上 去往 错过 统计 五号包厢 最右边 一瞬间 一个弯 一支笔 一处 唱得好 从来没想过 听得懂 听得见 不会 不出声 中途 母语 开发中 示意图 点亮 翻开着 走进去 不再 哼歌 写下来 录下来 看不清脸 早晨 没听见 就算了 三天前 三天了 插头 副歌大盗 这座小镇 歌声 海港小镇".split(" ").join("|");
const SOLID = { ja: new RegExp(JA.split(" ").join("|"), "g"), zh: new RegExp(ZH, "g") }, TAIL = /^[的了吗呢吧着啦嘛]/;
export const cut = (text, zhText) => (text.match(/[^\n]*\n|[^\n]+$/g) || [""]).flatMap((l) => { const p = row(l, zhText); if (p.length > 1 && /^[ぁ-ん]$/.test(p[0])) p.splice(0, 2, p[0] + p[1]); return p; }); // 行の頭の1文字だけを切り離さない
function row(text, zhText) {
  const m = zhText ? zh : ja, c = [...text], out = [], solid = new Set([...text.matchAll(SOLID[zhText ? "zh" : "ja"])].flatMap((x) => [...x[0]].slice(1).map((_, k) => x.index + k + 1))); let w = "";
  c.forEach((x, i) => { if (i) { let n = -TOTAL.get(m); for (const [k, a, len] of LOOK) if (i + a >= 0 && i + a + len <= c.length) n += 2 * (m[k]?.[c.slice(i + a, i + a + len).join("")] || 0); if (n > 0 && !solid.has(i) && !NOHEAD.test(x) && !(zhText && TAIL.test(x)) && !NOTAIL.test(w)) { out.push(w); w = ""; } } w += x; }); out.push(w); return out;
}
const CJK = /[\u3040-\u30ff\u3400-\u9fff]/, done = new WeakSet();
// 割らない言葉（短いハイフンつきの語と、タイ語の2語）を、奇数番目に置いて返す。後ろ読みの正規表現は iOS 16.3 までで動かないので使わない
export function bind(s) {
  const out = [""];
  for (const w of s.split(/(\s+)/)) if (/^[^\s-]{1,9}-[^\s-]{1,9}$/.test(w)) out.push(w, ""); else w.split(/(คานาเดะ|ยกระดับ)/).forEach((x, i) => { if (i % 2) out.push(x, ""); else out[out.length - 1] += x; });
  return out;
}
// 英語・タイ語など: 最後の1語だけを次の行に落とさない。ハイフンの所でも割らない
function latin(n, p) {
  done.add(n); const s = n.data, max = p.closest(".tape") ? 8 : 18, m = s.match(/\S\s(\S+ \S+)\s*$/), end = m && m[1].length <= max ? s.length - s.trimEnd().length + m[1].length : 0, at = s.length - end, f = document.createDocumentFragment();
  const nb = (t) => { const b = document.createElement("span"), x = document.createTextNode(t); b.className = "nb"; b.append(x); done.add(x); f.append(b); };
  const parts = [...bind(s.slice(0, at)), ...(end ? [s.slice(at)] : [])]; if (parts.length < 2) return;
  parts.forEach((x, i) => { if (!x) return; if (i % 2) nb(x); else { const t = document.createTextNode(x); done.add(t); f.append(t); } }); n.replaceWith(f);
}
function split(n) {
  const p = n.parentElement; if (!p || done.has(n) || !n.data.trim() || p.closest(".glass,textarea,svg,script,style") || /flex|grid/.test(getComputedStyle(p).display)) return;
  if (!CJK.test(n.data)) return latin(n, p);
  const parts = cut(n.data, /^zh/.test(p.closest("[lang]")?.lang || "")); done.add(n); p.classList.add("ph"); if (parts.length > 2 && !p.closest(".tape") && !parts.at(-2).endsWith("\n") && [...parts.at(-2) + parts.at(-1)].length < 8) parts.push(parts.splice(-2).join("")); if (parts.length < 2) return;
  const f = document.createDocumentFragment(); parts.forEach((x, i) => { if (i) f.append(document.createElement("wbr")); const t = document.createTextNode(x); done.add(t); f.append(t); }); n.replaceWith(f);
}
export function phrase(root) { if (root.nodeType === 3) return split(root); if (root.nodeType !== 1) return; const w = document.createTreeWalker(root, 4), all = []; while (w.nextNode()) all.push(w.currentNode); all.forEach(split); }
// 行の数を変えずに、いちばん狭い幅を探す（最後の行だけ短くならない）
export function even(e) {
  const s = e.style; s.maxWidth = ""; const h = e.offsetHeight, full = e.offsetWidth + 1; if (!h) return; s.overflowWrap = "normal"; s.minWidth = "min-content"; // 測るあいだ、言葉は割らせない
  let lo = full * .4, hi = full; while (hi - lo > 2) { const m = (lo + hi) / 2; s.maxWidth = m + "px"; if (e.offsetHeight > h) lo = m; else hi = m; }
  s.maxWidth = hi + "px"; const w = e.offsetWidth + 1; s.overflowWrap = s.minWidth = ""; s.maxWidth = Math.min(full, w) + "px";
}
const EVEN = "#caps p > span, .seen > span, #bubble span, #title .tag, #title small, #cue b, #lend h2, #lend p";
export const evenAll = (root = document) => root.querySelectorAll(EVEN).forEach(even);
let due = 0; export const later = () => { if (!due) due = requestAnimationFrame(() => { due = 0; evenAll(); }); };
export function watch() { phrase(document.body); new MutationObserver((l) => { for (const r of l) for (const n of r.addedNodes) if (n.isConnected && n.nodeName !== "WBR") phrase(n); later(); }).observe(document.body, { childList: true, subtree: true }); addEventListener("resize", later); document.fonts?.ready.then(later); document.fonts?.addEventListener?.("loadingdone", later); later(); }
