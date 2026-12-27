// 歌っている間は、画面に触らない。自動で画面が消えると、歌もマイクも止まるので、マイクを使っている間だけ、消さないように頼む
// 使い終わったらやめる。止めたまま忘れられたときのために、10分でもやめる
const MOST = 10 * 60e3;
let lock = null, asking = false; const users = new Set();
async function ask() {
  if (!users.size || lock || asking || document.hidden) return; asking = true;
  try { const l = await navigator.wakeLock?.request("screen"); if (!l) return; if (!users.size) return void l.release(); lock = l; l.addEventListener("release", () => { if (lock === l) lock = null; }); } catch { /* 頼めない端末・電池が少ないとき */ } finally { asking = false; }
}
const drop = () => { const l = lock; lock = null; l?.release().catch(() => {}); };
export function awake(stream) {
  if (!users.size) document.addEventListener("visibilitychange", ask); // 離れると取り消されるので、戻ったら頼み直す
  const me = {}, off = () => { clearTimeout(id); if (!users.delete(me) || users.size) return; document.removeEventListener("visibilitychange", ask); drop(); }, id = setTimeout(off, MOST);
  users.add(me); ask();
  for (const t of stream.getTracks()) { const stop = t.stop.bind(t); t.addEventListener("ended", off); t.stop = () => { stop(); off(); }; } // 自分で止めたときは ended が来ない
  return stream;
}
