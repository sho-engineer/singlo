// 残した歌声（本人が選んだときだけ）。この端末の IndexedDB にだけ置き、どこにも送らない
const open = () => new Promise((ok, no) => { const r = indexedDB.open("singlo-rpg", 1); r.onupgradeneeded = () => r.result.createObjectStore("takes"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function tx(mode, f) {
  const db = await open();
  try { return await new Promise((ok, no) => { const q = f(db.transaction("takes", mode).objectStore("takes")); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } finally { db.close(); }
}
// first = はじめての歌声（上書きしない）、last = いちばん新しい歌声
export async function keepTake(sid, key, blob, entry) {
  try {
    // 録音のまま（Blob）では残せない端末がある（iPhone のプライベートブラウズなど）。中身だけを取り出して置く
    const take = { sid, key, data: await blob.arrayBuffer(), type: blob.type, at: Date.now(), entry };
    const slot = (await loadTakes()).first ? "last" : "first";
    await tx("readwrite", (s) => s.put(take, slot));
    return true;
  } catch { return false; /* 容量不足など: 残せなくても遊べる。画面で知らせる */ }
}
export async function loadTakes() {
  const open = (t) => (t?.data ? { ...t, blob: new Blob([t.data], { type: t.type }) } : t); // 前の形（blob）で残したものも、そのまま読める
  try { return { first: open(await tx("readonly", (s) => s.get("first"))), last: open(await tx("readonly", (s) => s.get("last"))) }; } catch { return {}; }
}
export const dropTakes = () => tx("readwrite", (s) => s.clear());
