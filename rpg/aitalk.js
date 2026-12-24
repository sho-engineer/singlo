// AIが考えたせりふを、先に取りよせておく。使えないとき・遅いときは null（用意したせりふのまま進む）
import { conf } from "./config.js";
let on = null; const mem = new Map();
const get = (opt, ms) => fetch("/api/talk", { signal: AbortSignal.timeout?.(ms), ...opt }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
export const talkOn = () => (on ??= get({}, 4000).then((x) => x?.enabled === true)); // サーバーで使えるか
export async function askTalk(kind, { title, by }, more = {}) {
  if (!title || !(conf().ai > 0) || !(await talkOn())) return null;
  const body = JSON.stringify({ kind, title, by: by || "", ...more });
  if (!mem.has(body)) mem.set(body, get({ method: "POST", headers: { "Content-Type": "application/json" }, body }, 9000));
  return mem.get(body);
}
// 町の人: 歌ごとにひとりだけ。町へ出たときに頼んでおき、話しかけたときに届いていれば使う
const town = {};
export const townAsk = (song) => song?.title && [["noboru", "ai", "hibiki", "kanade", "riku"][[...song.title].reduce((n, c) => n + c.codePointAt(0), 0) % 5]].forEach((id) => askTalk("town", song, { id }).then((x) => { if (x?.say) town[id + "|" + song.title] = x.say; }));
export const townAi = (id, song) => (conf().ai > 0 && town[id + "|" + song?.title]) || null;
