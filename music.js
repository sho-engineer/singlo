// 曲の一覧と検索。ブラウザでは songs に旋律（notes）と和音（chords）が入らず、歌う直前に chart.js で受け取る
import { songs } from "./songdata.js";
export { songs };
export class MusicProvider {
  allowed() {
    return false;
  }
  search() {
    return [];
  }
  get() {
    throw Error("No contract");
  }
}
export class LocalMusicProvider extends MusicProvider {
  get(id) {
    return songs[id];
  }
  search(q) {
    if (["J-POP", "Pop"].includes(q.trim()))
      return songs.filter((s) => s.genre === q.trim());
    return songs.filter((s) =>
      [s.title, s.artist, s.genre, s.aliases, s.lang, s.bpm]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    );
  }
  allowed(id, use) {
    return (
      !!songs[id] &&
      [
        "play",
        "score",
        "lyrics",
        "key",
        "tempo",
        "record",
        "edit",
        "offline",
        "coach",
      ].includes(use)
    );
  }
}

// 取り込んだ曲・ハモリ練習曲など、内蔵曲以外の曲（この端末のメモリ上だけ）
export const extra = new Map();
import { harmonySong } from "./audio/harmony.js";
export function songOf(id) {
  if (typeof id === "number") return songs[id];
  if (extra.has(id)) return extra.get(id);
  // ハモリ練習曲は保存せず、元の曲から作り直す（id は "h<音程>:<元の曲の id>"）
  const m = /^h([\w-]+):(.+)$/.exec(String(id));
  if (m) {
    const base = songOf(/^\d+$/.test(m[2]) ? +m[2] : m[2]);
    if (base) {
      const h = harmonySong(base, m[1]);
      if (base.notes) extra.set(id, h);
      return h;
    }
  }
  return undefined;
}
// 歌詞の行: 内蔵曲は8拍ごと、取り込んだ曲は歌詞ファイルの時刻（lineTimes）で切り替える
export function lineStart(s, i) {
  return s.lineTimes ? (s.lineTimes[i] ?? s.end) : 4 + 8 * i;
}
export function lineAt(s, pos) {
  if (!s.lineTimes) {
    const i = Math.floor((pos - 4) / 8);
    return { i, progress: Math.max(0, Math.min(1, ((pos - 4) % 8) / 8)) };
  }
  let i = -1;
  s.lineTimes.forEach((t, k) => pos >= t && (i = k));
  const a = lineStart(s, i),
    b = lineStart(s, i + 1);
  return { i, progress: i < 0 ? 0 : Math.max(0, Math.min(1, (pos - a) / Math.max(0.5, b - a))) };
}
