// 改行を、言葉の切れ目にそろえる。どのブラウザーでも、同じ折り方にする
// 文の中に、見えない「ここで折ってよい」印（U+200B）を置く。要素は足さないので、React の管理をこわさない。どこに効かせるかは CSS（word-break: keep-all）が決める
import { model } from "../zero/phrase/ja.js";
import { cutter } from "../zero/phrase/row.js";
const Z = "\u200b", CJK = /[\u3040-\u30ff\u3400-\u9fff]/, seen = new Map();
const cut = cutter(model, "町の外へ|町の外|のどで|よみがえ|にじんで|さが[しすせそ]|挙げちゃおう|のこって|うごく|はやい|ほうへ|町から|のびた|へいき|のど飴|いつのまにか|握りなおす|夜祭り|一時停止|かくすんだ|凪ヶ浦|となり|むこう|歌い手|歌い方|歌本|もう一度|その人|この人|この町|その話|あの頃|気がする|気になる|この端末|のみこ[まみむめん]|笑[わいうえお]|明る[いくさ]|さいご|ふるえ|ろうそく|まるごと|いちおう|あたた|買うた|もらってた|とたん|桃太郎|よく届く|出てこ|つんのめ|くぼみ|へこみ|背もたれ|のどの|のどが|まちが[えいっわ]|「はい|しずく|だれか|左はし|数えおわ");
// 文 → 折ってよい所（文の頭から何文字めか）
export function spots(text) {
  let s = seen.get(text); if (s) return s; s = []; let n = 0; for (const p of cut(text)) { n += p.length; if (n < text.length) s.push(n); }
  if (seen.size > 600) seen.clear(); seen.set(text, s); return s;
}
// 分かれた文字（打ち出し中の「出た分」と「まだの分」など）を、ひと続きの文として見て、それぞれに印を置く
export function mark(parts) {
  const bare = parts.map((p) => p.replaceAll(Z, "")), all = bare.join(""); if (all.length < 6 || !CJK.test(all)) return bare;
  const at = spots(all); let from = 0; return bare.map((p) => { let out = "", k = 0; for (const x of at) if (x >= from && x < from + p.length) { out += p.slice(k, x - from) + Z; k = x - from; } from += p.length; return out + p.slice(k); });
}
const home = (n) => { let e = n.nodeType === 1 ? n : n.parentElement; while (e?.parentElement && /^inline$|^contents$/.test(getComputedStyle(e).display)) e = e.parentElement; return e; };
function fix(box) {
  if (!box?.isConnected || getComputedStyle(box).wordBreak !== "keep-all") return;
  const w = document.createTreeWalker(box, 4), list = []; while (w.nextNode()) if (w.currentNode.data && home(w.currentNode) === box) list.push(w.currentNode);
  mark(list.map((n) => n.data)).forEach((s, i) => { if (list[i].data !== s) list[i].data = s; });
}
export function start(root = document.body) {
  const all = (e) => { const s = new Set(), w = document.createTreeWalker(e, 4); while (w.nextNode()) if (CJK.test(w.currentNode.data)) s.add(home(w.currentNode)); return s; };
  const o = new MutationObserver((l) => { const s = new Set(); for (const r of l) if (r.type === "characterData") s.add(home(r.target)); else { for (const n of r.addedNodes) if (n.nodeType === 3) s.add(home(n)); else if (n.nodeType === 1) all(n).forEach((e) => s.add(e)); if (r.removedNodes.length) s.add(home(r.target)); } s.forEach(fix); o.takeRecords(); });
  all(root).forEach(fix); o.observe(root, { childList: true, characterData: true, subtree: true });
}
