// 残した歌声（本人が選んだときだけ）。この端末の IndexedDB にだけ置き、どこにも送らない
const open = () => new Promise((ok, no) => { const r = indexedDB.open("singlo-rpg", 1); r.onupgradeneeded = () => r.result.createObjectStore("takes"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function tx(mode, f) {
  const db = await open();
  try { return await new Promise((ok, no) => { const q = f(db.transaction("takes", mode).objectStore("takes")); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } finally { db.close(); }
}
// first = はじめての歌声（上書きしない）、last = いちばん新しい歌声
export async function keepTake(sid, key, blob, entry) {
  const take = { sid, key, blob, at: Date.now(), entry };
  try {
    const slot = (await loadTakes()).first ? "last" : "first";
    await tx("readwrite", (s) => s.put(take, slot));
  } catch { /* 容量不足など: 残せなくても遊べる */ }
}
export async function loadTakes() {
  try { return { first: await tx("readonly", (s) => s.get("first")), last: await tx("readonly", (s) => s.get("last")) }; } catch { return {}; }
}
export const dropTakes = () => tx("readwrite", (s) => s.clear());
