// 声の高さ: 数秒の声から、出しやすい高さを覚える。バーのある歌のキーは、歌の真ん中がそこへ来るように決める
const round = (x) => Math.round(x * 10) / 10, at = (a, q) => a[Math.round((a.length - 1) * q)];
// pitches = 40msごとの声の高さ（MIDIの番号。声のない所は NaN）。1.6秒に届かない声では決めない
export function rangeOf(pitches) {
  const p = pitches.filter(Number.isFinite).sort((a, b) => a - b);
  return p.length < 40 ? null : { low: round(at(p, 0.1)), mid: round(at(p, 0.5)), high: round(at(p, 0.9)) };
}
// 歌の真ん中: いちばん長くいる高さ
export function middle(notes) {
  const s = [...notes].sort((a, b) => a.p - b.p), half = s.reduce((n, x) => n + x.len, 0) / 2;
  let sum = 0;
  for (const n of s) if ((sum += n.len) >= half) return n.p;
  return s.at(-1)?.p ?? 60;
}
export const KEYS = 6; // 上げ下げの幅（半音）
// オクターブのちがいは同じ音として採点するので、いちばん近い高さへ動かす。いちばん遠くても半音6つ
export function keyFor(notes, voice) {
  if (!voice) return 0;
  const d = Math.round(voice.mid - middle(notes)), k = ((d % 12) + 12) % 12;
  return k > KEYS ? k - 12 : k;
}
// その歌のキー: 自分で変えた値（曲ごとに覚える）→ 声に合わせた値 → もとのまま
const kept = () => { try { return JSON.parse(localStorage.rpgKeys || "{}") || {}; } catch { return {}; } };
export function keyOf(song, voice) { const k = kept()[song.id]; return Number.isInteger(k) && Math.abs(k) <= KEYS ? { key: k, auto: false } : { key: keyFor(song.notes, voice), auto: !!voice }; }
export function setKey(id, key) { const all = kept(); if (key == null) delete all[id]; else all[id] = Math.max(-KEYS, Math.min(KEYS, key)); try { localStorage.rpgKeys = JSON.stringify(all); } catch { /* しまえない端末では、その場だけ */ } }
