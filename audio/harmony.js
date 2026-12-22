// ハモリ生成: 旋律をキーの音階に沿って3度・5度・6度上下にずらす（半音単位でなく音階上で数える）
import { estimateKey, scaleOf } from "./analyze.js";
export const INTERVALS = { "3up": 2, "3down": -2, "5up": 4, "6down": -5, "octave-down": -7 };
export function harmonize(notes, interval = "3up", key = null) {
  key ||= estimateKey(notes.map((n) => ({ p: n.p, dur: n.len ?? n.dur ?? 1 })));
  const scale = scaleOf(key),
    steps = INTERVALS[interval] ?? 2;
  return notes.map((n) => {
    const pc = ((Math.round(n.p) % 12) + 12) % 12;
    // 音階外の音は一番近い音階の音に寄せてから数える
    let idx = scale.indexOf(pc),
      base = Math.round(n.p);
    if (idx < 0) {
      idx = scale.reduce((best, s, i) => (Math.min((pc - s + 12) % 12, (s - pc + 12) % 12) < Math.min((pc - scale[best] + 12) % 12, (scale[best] - pc + 12) % 12) ? i : best), 0);
      base += ((scale[idx] - pc + 18) % 12) - 6;
    }
    const target = idx + steps,
      oct = Math.floor(target / 7),
      deg = ((target % 7) + 7) % 7;
    const p = base - scale[idx] + scale[deg] + 12 * oct + (scale[deg] < scale[idx] && oct === 0 && steps > 0 ? 12 : 0) - (scale[deg] > scale[idx] && oct === 0 && steps < 0 ? 12 : 0);
    return { ...n, p };
  });
}
// ハモリの練習曲: 主旋律は伴奏として鳴らし、ハモリの音符を採点対象にする（端末内の練習専用）
export function harmonySong(song, interval = "3up") {
  return {
    ...song,
    id: "h" + interval + ":" + song.id,
    parent: song.id,
    title: song.title + "（ハモリ " + ({ "3up": "3度上", "3down": "3度下", "5up": "5度上", "6down": "6度下", "octave-down": "1オクターブ下" }[interval] || interval) + "）",
    // 旋律をまだ受け取っていない曲は、曲名だけを作る（歌うときにサーバーから受け取る）
    notes: song.notes && harmonize(song.notes, interval, song.key),
    lead: song.notes,
    practiceOnly: true,
  };
}
