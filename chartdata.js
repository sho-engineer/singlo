// サーバーが渡す譜面の形（server/access.js と api/songs.js で共通）
export const chartOf = (s) => ({ id: s.id, notes: s.notes, chords: s.chords, end: s.end, title: s.title, ...(s.lead && { lead: s.lead, practiceOnly: true, parent: s.parent }) });
// 試聴用: 冒頭1〜2フレーズ（曲の3分の1まで）だけの譜面（全体は渡さない）
export function previewOf(s) {
  const sung = 8 * Math.max(1, Math.min(2, Math.floor(s.lines.length / 3))),
    end = 4 + sung + 4;
  return { ...chartOf(s), notes: s.notes.filter((n) => n.t + n.len <= 4 + sung), chords: s.chords.slice(0, end / 2), end, preview: true };
}

