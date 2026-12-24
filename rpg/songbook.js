// 歌本: 自分の歌。曲名は本人が書いたもの。歌本そのものは、この端末の中だけに置く
import { songs } from "../music.js";
import { MINNA } from "./minna.js";
const KEY = "rpgSongs", MAX = 200;
export function loadSongs() {
  try { const l = JSON.parse(localStorage[KEY] || "[]"); return Array.isArray(l) ? l.filter((s) => s?.id && s.title) : []; } catch { return []; }
}
const keep = (l) => { localStorage[KEY] = JSON.stringify(l.slice(0, MAX)); return l; };
// by = 歌手名（わかるときだけ）、hue = 歌の色（自動で決まる。cards.js・hue.js）、mood = 景色、src（伴奏）: yt = 公式プレーヤーのYouTube / out = ほかの機器の音・楽器・伴奏なし / null = まだ決めていない
// bar = 「みんなの歌」のこの歌、と本人が決めたときの番号、length = 動画の長さ（秒）、hook / end = 動画のサビの始まりと終わり（秒。サビで必殺技を押した所と、歌いきった所）、near = 声の高まりから見つけた、サビらしい所、n = 歌った回数、best = いちばんよかった聴き心地、keep = 伴奏が消えてもつないだ回数、to = この歌でほどいた相手
export const newSong = ({ title, by = null, src = null, video = null, bar = null }) => ({ id: "s" + Date.now().toString(36), title: title.trim().slice(0, 40), by, hue: null, src: video ? "yt" : src, video, bar, length: null, hook: null, end: null, near: null, bpm: null, n: 0, best: null, keep: 0, to: [], at: Date.now() });
export const putSong = (song) => { const l = loadSongs(), i = l.findIndex((s) => s.id === song.id); return keep(i < 0 ? [...l, song] : l.map((s, k) => (k === i ? { ...s, ...song } : s))); };
export const dropSong = (id) => keep(loadSongs().filter((s) => s.id !== id));
export const songOf = (id) => loadSongs().find((s) => s.id === id) || null;
// サビの始まりの秒 → 「1:02」
export const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
// 曲に合わせて叩いた時刻（秒）から、1分あたりの拍。ばらつきが大きいときは決めない
export function tempo(taps) {
  if (taps.length < 6) return null;
  const gaps = taps.slice(1).map((t, i) => t - taps[i]).sort((a, b) => a - b), mid = gaps[gaps.length >> 1];
  if (!(mid > 0.25 && mid < 1.6) || gaps.filter((g) => Math.abs(g - mid) < mid * 0.22).length < gaps.length * 0.7) return null;
  const n = Math.round((taps.at(-1) - taps[0]) / mid);
  return Math.round((60 * n) / (taps.at(-1) - taps[0]));
}

// ── みんなの歌（権利の切れた定番）──────────────
// 日本でだれもが習う歌を先に、海外の定番をあとに並べる
const TAG = {
  "きらきら星": "夜 ひとり 大事", "さくらさくら": "別れ 思い出", "メリーさんのひつじ": "元気 いっしょに", "ロンドン橋": "元気 いっしょに 走る", "ジングルベル": "元気 走る 夜", "Happy Birthday to You": "いっしょに 大事",
  "蛍の光": "別れ 思い出 帰り道 いっしょに", "歓喜の歌": "いっしょに 元気", "Amazing Grace": "ひとり 大事 雨", "Silent Night": "夜 ひとり お風呂",
};
const HUE = { "きらきら星": "water", "さくらさくら": "water", "メリーさんのひつじ": "wind", "ロンドン橋": "wind", "ジングルベル": "wind", "Happy Birthday to You": "wind", "蛍の光": "water", "歓喜の歌": "fire", "Amazing Grace": "water", "Silent Night": "water" };
const world = (s) => s.lang !== "日本語";
export const CLASSICS = [...MINNA, ...[...songs].sort((a, b) => world(a) - world(b)).map((s) => ({ ...s, hue: HUE[s.title] }))];
const plain = (x) => x.normalize("NFKC").toLowerCase().replace(/[\s・、。,!?'’「」『』()-]/g, "").replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96));
// 自分で書いた曲名に近い「みんなの歌」。同じ題の別の歌もあるので、決めるのは本人（この歌のことか、をたずねる）
export const classicOf = (title) => { const t = plain(title); return t ? CLASSICS.find((s) => [s.title, s.artist, ...(s.aliases || "").split(" ")].some((x) => plain(x) === t)) || null : null; };
export const classicBy = (id) => CLASSICS.find((s) => s.id === id) || null;
// お題に合うかどうかの札。合っていなくても歌える
export const fits = (song, tags = []) => { const t = (song.tags || TAG[song.title] || "").split(" "); return tags.some((x) => t.includes(x)); };
