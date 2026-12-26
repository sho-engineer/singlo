// 第1話のあとのアンケート。答えた人だけ、第2話からが開く。答えは選択肢の番号で残すので、並べかえない（足すときは後ろへ）
export const POLL = [
  ["fun", "第1話は、どうだった？", ["とても楽しかった", "楽しかった", "ふつう", "つまらなかった"]],
  ["sing", "歌うところは？", ["気持ちよかった", "はずかしかった", "声が届かなかった", "歌わなかった"]],
  ["best", "いちばん好きなのは？", ["物語と人", "歌の戦い", "町を歩く", "絵と音", "とくにない"]],
];
export const FREE = 1; // ここまでの話は、だれでも遊べる
// 答えがそろっているか。サーバーでも同じものを使う
export const whole = (pick) => Array.isArray(pick) && pick.length === POLL.length && POLL.every(([, , c], i) => Number.isInteger(pick[i]) && pick[i] >= 0 && pick[i] < c.length);
const KEY = "rpgPoll";
// 送れなかった答えは端末に置き、次に開いたときに送りなおす。届くのを待たずに、話は開く
export function tell(pick, text) { try { localStorage[KEY] = JSON.stringify({ kind: "poll", pick, text }); } catch { /* 残せない端末 */ } return retell(); }
export async function retell() {
  let body; try { body = localStorage[KEY]; } catch { return; } if (!body) return;
  try { const r = await fetch("/api/feedback", { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }); if (r.ok || r.status === 400) localStorage.removeItem(KEY); } catch { /* また次に */ }
}
