// ルールベースの AI ボイストレーナー（生成 AI は使わない・端末内で計算）。
// 入力はすべて実際の採点記録（6項目・フレーズ別の一致度）と音域診断の結果。
import { ITEMS } from "./quality.js";
const MAX = [40, 15, 15, 15, 10, 5];
const avg = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : null);
const scored = (history) => history.filter((h) => h.mic && Array.isArray(h.values) && h.coverage > 0.05);

// 最適キー: 曲の音域が「楽に出せる範囲」に一番よく収まるキー（±8）。1オクターブ下で歌う案も比べる
export function bestKey(song, range) {
  if (!range || !(song?.notes?.length || Number.isFinite(song?.lo))) return null;
  const ps = song.notes?.map((n) => n.p) || [song.lo, song.hi],
    lo = Math.min(...ps),
    hi = Math.max(...ps);
  let best = null;
  for (const octave of [0, -12, 12])
    for (let shift = -8; shift <= 8; shift++) {
      const a = lo + shift + octave,
        b = hi + shift + octave;
      const out = Math.max(0, range.comfortLow - a) + Math.max(0, b - range.comfortHigh);
      const hard = Math.max(0, range.low - a) + Math.max(0, b - range.high);
      const cost = out + hard * 3 + Math.abs(shift) * 0.05 + (octave ? 0.5 : 0);
      if (!best || cost < best.cost) best = { shift, octave, cost, fits: hard === 0, low: a, high: b };
    }
  return best;
}
// 苦手フレーズ: その曲の記録すべてでフレーズ別一致度を平均し、低い順に並べる
export function weakPhrases(history, song, limit = 3) {
  const runs = scored(history).filter((h) => h.sid === song.id && Array.isArray(h.parts));
  if (!runs.length) return [];
  return song.lines
    .map((text, i) => {
      const v = runs.map((r) => r.parts[i]).filter(Number.isFinite);
      return { line: i, text, match: avg(v), runs: v.length };
    })
    .filter((x) => x.match != null)
    .sort((a, b) => a.match - b.match)
    .slice(0, limit);
}
// 6項目の得点率（直近 n 回の平均）
export function itemRatios(history, n = 5) {
  const runs = scored(history).filter((h) => !h.practice).slice(0, n);
  if (!runs.length) return null;
  return ITEMS.map((name, i) => {
    const v = runs.map((r) => r.values[i]).filter((x) => x != null).map((x) => x / MAX[i]);
    return { name, ratio: avg(v), runs: v.length };
  });
}
// 練習メニュー: 低い項目から順に、その項目を鍛える練習を測定値つきで提案する
export function practiceMenu({ history = [], range = null, songs = [] } = {}) {
  const ratios = itemRatios(history);
  const menu = [];
  if (!ratios) {
    return [
      { id: "range", title: "音域を測る（30秒）", why: "まだ測定データがありません。最初に音域を測ると最適キーを提案できます", action: { type: "range" } },
      { id: "pitch-game", title: "音程ゲーム", why: "まだ測定データがありません。ガイド音に声を合わせる練習から始めましょう", action: { type: "pitch-game" } },
      { id: "first-song", title: "短い曲を1曲歌う", why: "歌うと6項目を測定し、次から自分専用のメニューになります", action: { type: "song", sid: 0 } },
    ];
  }
  const order = ratios.map((r, i) => ({ ...r, i })).filter((r) => r.ratio != null).sort((a, b) => a.ratio - b.ratio);
  for (const r of order.slice(0, 3)) {
    const pct = Math.round(r.ratio * 100);
    const base = { why: `直近 ${r.runs} 回の「${r.name}」は平均 ${pct}%` };
    if (r.i === 0) menu.push({ ...base, id: "pitch-game", title: "音程ゲームで音を合わせる", action: { type: "pitch-game" } });
    if (r.i === 1) menu.push({ ...base, id: "rhythm-game", title: "リズムゲームで歌い出しを合わせる", action: { type: "rhythm-game" } });
    if (r.i === 2) menu.push({ ...base, id: "longtone", title: "同じ高さで5秒のばす（3回）", action: { type: "pitch-game", hold: 5 } });
    if (r.i === 3) menu.push({ ...base, id: "dynamics", title: "Aメロは小さく、サビは大きく歌い分ける", action: { type: "song", sid: history[0]?.sid ?? 0 } });
    if (r.i === 4) menu.push({ ...base, id: "longtone", title: "ロングトーン練習（音程ゲーム・長め）", action: { type: "pitch-game", hold: 4 } });
    if (r.i === 5) menu.push({ ...base, id: "ending", title: "語尾を最後まで音程を保って終える", action: { type: "song", sid: history[0]?.sid ?? 0 } });
  }
  const last = scored(history)[0];
  const song = last && songs.find((s) => s.id === last.sid);
  if (song) {
    const w = weakPhrases(history, song, 1)[0];
    if (w && w.match < 0.8)
      menu.unshift({ id: "phrase", title: `苦手フレーズ「${w.text}」を85%の速さで3回`, why: `${song.title} のこのフレーズの一致度は平均 ${Math.round(w.match * 100)}%（${w.runs}回）`, action: { type: "phrase", sid: song.id, line: w.line } });
  }
  if (!range) menu.push({ id: "range", title: "音域を測る（30秒）", why: "音域がわかると曲ごとの最適キーを出せます", action: { type: "range" } });
  return menu;
}
// 成長レポート: 最初の3回と直近3回の比較、フレーズ練習の前後比較
export function growth(history) {
  const runs = scored(history).filter((h) => !h.practice);
  if (runs.length < 2) return { enough: false, runs: runs.length };
  const k = Math.min(3, Math.floor(runs.length / 2)),
    recent = runs.slice(0, k),
    first = runs.slice(-k);
  const items = ITEMS.map((name, i) => {
    const a = avg(first.map((r) => r.values[i]).filter((x) => x != null)),
      b = avg(recent.map((r) => r.values[i]).filter((x) => x != null));
    return { name, before: a == null ? null : a / MAX[i], after: b == null ? null : b / MAX[i] };
  });
  // 練習の前後: フレーズ練習（part あり）の直前と直後の通し歌唱で、そのフレーズの一致度を比べる
  const all = scored(history).slice().reverse(),
    phrases = [];
  all.forEach((r, i) => {
    if (r.part == null) return;
    const before = all.slice(0, i).reverse().find((x) => x.sid === r.sid && !x.practice),
      after = all.slice(i + 1).find((x) => x.sid === r.sid && !x.practice);
    if (before && after) phrases.push({ sid: r.sid, line: r.part, before: before.parts[r.part], after: after.parts[r.part] });
  });
  return { enough: true, runs: runs.length, compared: k, total: { before: avg(first.map((r) => r.total)), after: avg(recent.map((r) => r.total)) }, items, phrases };
}
