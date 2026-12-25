// 読む順番の係。いま画面に要る絵を先に読み、先読みは、それがそろってから2つずつ
const line = [], have = new Set(), wait = (ms) => new Promise((r) => setTimeout(r, ms));
let urgent = 0, run = 0;
function pump() { while (!urgent && run < 2 && line.length) { run++; Promise.race([line.shift()(), wait(20000)]).finally(() => { run--; pump(); }); } }
// 先読み。first = 列の先頭に入れる
export const later = (job, first) => new Promise((ok, no) => { line[first ? "unshift" : "push"](() => job().then(ok, no)); pump(); });
export const seen = (name) => have.has(name);
// 絵を1枚。届いても、読めなくても、終わる
export const settle = (img, name) => new Promise((r) => { const end = () => { if (img.naturalWidth && name) have.add(name); r(img); }; if (img.complete && img.naturalWidth) end(); else { img.addEventListener("load", end, { once: true }); img.addEventListener("error", end, { once: true }); } });
export const image = (name, priority = "low") => { const i = new Image(); i.fetchPriority = priority; i.src = `/rpg/${name}.webp`; return settle(i, name); };
// いま要るもの。全部そろうか、長くても ms で終わる。その間、先読みは始めない
export function needed(jobs, ms = 12000) { urgent++; return Promise.race([Promise.all(jobs), wait(ms)]).finally(() => { urgent--; setTimeout(pump, 400); }); } // 次の画面が「いま要る絵」を言うのを、少し待つ
