// 文を、言葉の切れ目で分ける（紹介サイトとゲームで使う）。model = 切れ目のデータ、solid = 割らない言葉、tail = 行の頭に置かない字
const LOOK = [["UW1", -3, 1], ["UW2", -2, 1], ["UW3", -1, 1], ["UW4", 0, 1], ["UW5", 1, 1], ["UW6", 2, 1], ["BW1", -2, 2], ["BW2", -1, 2], ["BW3", 0, 2], ["TW1", -3, 3], ["TW2", -2, 3], ["TW3", -1, 3], ["TW4", 0, 3]];
const NOHEAD = /^[\s、。，．・：；！？!?）」』】〉》…ー〜々ぁぃぅぇぉっゃゅょァィゥェォッャュョ:;,.)”’]/, NOTAIL = /[（「『【〈《(“‘…]$/;
export function cutter(model, solid, tail) {
  const all = Object.values(model).reduce((a, g) => a + Object.values(g).reduce((x, y) => x + y, 0), 0), keep = new RegExp(solid, "g");
  const row = (text) => {
    const c = [...text], out = [], stay = new Set([...text.matchAll(keep)].flatMap((x) => [...x[0]].slice(1).map((_, k) => x.index + k + 1))); let w = "";
    c.forEach((x, i) => { if (i) { let n = -all; for (const [k, a, len] of LOOK) if (i + a >= 0 && i + a + len <= c.length) n += 2 * (model[k]?.[c.slice(i + a, i + a + len).join("")] || 0); if (n > 0 && !stay.has(i) && !NOHEAD.test(x) && !tail?.test(x) && !NOTAIL.test(w)) { out.push(w); w = ""; } } w += x; }); out.push(w); return out;
  };
  return (text) => (text.match(/[^\n]*\n|[^\n]+$/g) || [""]).flatMap((l) => { const p = row(l); if (p.length > 1 && /^[ぁ-ん]$/.test(p[0])) p.splice(0, 2, p[0] + p[1]); return p; }); // 行の頭の1文字だけを切り離さない
}
