// 歌の色と景色の札。本人には聞かず、自動で決める: 一覧（colors.js）→ みんなの札（サーバー）→ 曲名のことば。どれでも決まらない歌は、歌っている声で決まる（hue.js の tintOf）
import { colorOf, keyOf } from "./colors.js";
const WORDS = [
  ["water", /涙|なみだ|泣|さよなら|サヨナラ|さようなら|別れ|会いたい|逢いたい|雨|雪|孤独|忘れ|未練|切な|goodbye|\btears?\b|\bcry|lonely|miss you|\brain|\bsnow/i],
  ["fire", /炎|燃|紅蓮|焔|戦|闘|革命|叫|覚醒|勇者|ヒーロー|限界|無敵|魂|反逆|英雄|\bhero|\bfire|\bburn|\bfight|warrior|rebel|revolution/i],
  ["wind", /ダンス|踊|パーティ|サマー|夏|スキップ|ハッピー|スマイル|笑顔|恋する|\bdanc|\bparty|summer|\bhappy|\bsmile|sunny/i],
];
const KEY = "rpgColors", HUES = ["fire", "wind", "water"];
const known = () => { try { return JSON.parse(localStorage[KEY] || "{}") || {}; } catch { return {}; } };
// すぐに分かる分
export function cardOf({ title, by }) {
  const c = colorOf(title, by) || known()[keyOf(title, by)];
  if (c) return c;
  const w = WORDS.find(([, re]) => re.test(title));
  return w ? { hue: w[0], mood: null } : null;
}
// 一覧にない歌を、サーバーの札でさがす。だれかが一度えらんだ歌なら、全員が同じ札になる。AIがつながっていないときは、何も送らない
let on = null;
const get = (url, opt, ms) => fetch(url, { signal: AbortSignal.timeout?.(ms), ...opt }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
export const aiOn = () => (on ??= get("/api/song", {}, 4000).then((x) => x?.enabled === true));
export async function askCard({ title, by }) {
  if (colorOf(title, by) || known()[keyOf(title, by)]) return null;
  if (!(await aiOn())) return null;
  const c = await get("/api/song", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, by: by || "" }) }, 9000);
  if (!HUES.includes(c?.hue)) return null;
  const card = { hue: c.hue, mood: typeof c.mood === "string" ? c.mood : null }, all = Object.entries({ ...known(), [keyOf(title, by)]: card }).slice(-300);
  try { localStorage[KEY] = JSON.stringify(Object.fromEntries(all)); } catch { /* しまえない端末では、毎回たずねる */ }
  return { ...card, first: c.first === true };
}
