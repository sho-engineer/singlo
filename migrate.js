// 内蔵曲の整理（2026-12）: 作者のわからない12曲を外し、定番10曲の番号を 8〜17 → 0〜9 に詰めた。
// この端末に残っているお気に入り・予約・履歴・キー設定を新しい番号に直す（消した曲の分は外す）。
const VERSION = "2";
const renumber = (id) =>
  Number.isInteger(id) && id >= 8 && id <= 17 ? id - 8 : null;
const read = (store, k) => {
  try {
    return JSON.parse(store.getItem(k) ?? "null");
  } catch {
    return null;
  }
};
export function migrateSongs(store = globalThis.localStorage) {
  if (!store || store.getItem("songsV") === VERSION) return;
  for (const k of ["fav", "queue"]) {
    const list = read(store, k);
    if (Array.isArray(list))
      store.setItem(
        k,
        JSON.stringify(list.map(renumber).filter((x) => x != null)),
      );
  }
  const history = read(store, "history");
  if (Array.isArray(history))
    store.setItem(
      "history",
      JSON.stringify(
        history
          .map((h) => ({ ...h, sid: renumber(h?.sid) }))
          .filter((h) => h.sid != null),
      ),
    );
  const keys = {};
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (/^key\d+$/.test(k)) keys[k] = store.getItem(k);
  }
  for (const [k, v] of Object.entries(keys)) {
    store.removeItem(k);
    const id = renumber(+k.slice(3));
    if (id != null) store.setItem("key" + id, v);
  }
  store.setItem("songsV", VERSION);
}
migrateSongs();
