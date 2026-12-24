// 歌本: 自分の歌。曲名は本人が書いたもの。この端末の中だけに置き、どこにも送らない
import { songs } from "../music.js";
const KEY = "rpgSongs", MAX = 200;
export function loadSongs() {
  try { const l = JSON.parse(localStorage[KEY] || "[]"); return Array.isArray(l) ? l.filter((s) => s?.id && s.title) : []; } catch { return []; }
}
const keep = (l) => { localStorage[KEY] = JSON.stringify(l.slice(0, MAX)); return l; };
// src（伴奏）: yt = 公式プレーヤーのYouTube / out = ほかの機器の音・楽器・伴奏なし / null = まだ決めていない
// hook = 動画のサビの始まり（秒）、n = 歌った回数、best = いちばんよかった聴き心地、keep = 伴奏が消えてもつないだ回数、to = この歌でほどいた相手
export const newSong = ({ title, src = null, video = null }) => ({ id: "s" + Date.now().toString(36), title: title.trim().slice(0, 40), src: video ? "yt" : src, video, hook: null, bpm: null, n: 0, best: null, keep: 0, to: [], at: Date.now() });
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
const plain = (x) => x.normalize("NFKC").toLowerCase().replace(/[\s・、。,!?'’「」『』()-]/g, "");
// 自分で書いた曲名が「みんなの歌」と同じなら、その曲。バーと歌詞つきで歌える
export const classicOf = (title) => songs.find((s) => [s.title, s.artist].some((x) => plain(x) === plain(title))) || null;
// お題に合うかどうかの札。合っていなくても歌える
const TAG = {
  "きらきら星": "夜 ひとり 大事", "さくらさくら": "別れ 思い出", "メリーさんのひつじ": "元気 いっしょに", "ロンドン橋": "元気 いっしょに 走る", "ジングルベル": "元気 走る 夜", "Happy Birthday to You": "いっしょに 大事",
  "蛍の光": "別れ 思い出 帰り道 いっしょに", "歓喜の歌": "いっしょに 元気", "Amazing Grace": "ひとり 大事 雨", "Silent Night": "夜 ひとり お風呂",
};
export const fits = (title, tags = []) => { const t = (TAG[title] || "").split(" "); return tags.some((x) => t.includes(x)); };
