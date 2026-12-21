// 取り込んだ素材（伴奏・MIDI・同期歌詞）から、SINGLO の採点画面で歌える曲データを作る。
// 取り込んだ曲はこの端末の中だけに保存し、サーバーへは送らない（ランキング対象外）。
import { estimateKey } from "./analyze.js";
// melody: [{start, dur, p}] 秒・MIDI番号 / lyrics: [{t, text}] 秒
export function buildSong({ id, title, artist = "", melody, lyrics = [], bpm = 120, offset = 0, duration = null }) {
  if (!melody?.length) throw Error("旋律（音符）がありません");
  bpm = Math.max(40, Math.min(240, Number(bpm) || 120));
  const beat = (s) => ((s - offset) * bpm) / 60 + 4; // 4拍の前奏を足す
  const lineStarts = lyrics.length ? lyrics.map((l) => l.t) : [melody[0].start];
  const lineOf = (s) => {
    let i = 0;
    for (let k = 0; k < lineStarts.length; k++) if (s + 0.05 >= lineStarts[k]) i = k;
    return i;
  };
  const notes = melody
    .filter((n) => n.dur > 0.03 && n.start >= offset)
    .map((n) => ({ i: lineOf(n.start), t: beat(n.start), p: Math.round(n.p), len: Math.max(0.25, (n.dur * bpm) / 60) }));
  const last = notes.at(-1);
  const end = Math.ceil(Math.max(last.t + last.len + 4, duration ? beat(duration) : 0));
  const key = estimateKey(melody.map((n) => ({ p: n.p, dur: n.dur })));
  const lines = lyrics.length ? lyrics.map((l) => l.text) : ["（歌詞なし）"];
  return {
    id,
    title: title || "取り込んだ曲",
    artist,
    aliases: "",
    bpm,
    cover: "live/9.webp",
    genre: "マイソング",
    lang: "",
    lines,
    lineTimes: lyrics.map((l) => beat(l.t)),
    notes,
    base: key ? 60 + key.tonic : 60,
    key,
    end,
    chorus: 4,
    imported: true,
    offset,
    license: "利用者が取り込んだ素材（この端末のみ・非公開）",
  };
}
