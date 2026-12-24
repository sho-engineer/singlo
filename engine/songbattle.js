// Song Battle Engine: 楽曲データから戦いを作る。乱数は使わず、同じ曲・難易度・版なら必ず同じ結果になる
import { pagesOf } from "../phrase.js";
export const ENGINE_VERSION = "1.0.0";
export const DIFFICULTY = { easy: ["やさしい", 0.75, 80], normal: ["ふつう", 1, 60], hard: ["むずかしい", 1.3, 45] }; // [名前, 敵の強さ, 合格の幅（セント）]
const sum = (a) => a.reduce((s, x) => s + x, 0);
const round = (x, d = 3) => Math.round(x * 10 ** d) / 10 ** d;

export function analyzeSong(song) {
  const n = song.notes, ps = n.map((x) => x.p), sung = sum(n.map((x) => x.len)), sec = 60 / song.bpm,
    jumps = n.slice(1).map((x, k) => Math.abs(x.p - n[k].p)), pages = pagesOf(song);
  const shape = (p) => p.notes.map((x) => x.p - p.notes[0].p + ":" + x.len).join();
  const phrases = pages.map((p) => ({
    k: p.k, a: p.a, b: p.b, notes: p.notes.length,
    speed: round(p.notes.length / ((p.b - p.a) * sec)),
    long: round(sum(p.notes.filter((x) => x.len >= 2).map((x) => x.len)) / (p.b - p.a)),
    peak: Math.max(...p.notes.map((x) => x.p)), shape: shape(p),
  }));
  const span = Math.max(...ps) - Math.min(...ps), tops = phrases.map((p) => p.peak);
  phrases.forEach((p) => {
    p.repeat = phrases.filter((q) => q.shape === p.shape).length;
    p.level = round(Math.min(1, p.speed / 5) * 0.4 + Math.min(1, sum(pages[p.k].notes.slice(1).map((x, i) => Math.abs(x.p - pages[p.k].notes[i].p))) / 24) * 0.4 + ((p.peak - Math.min(...ps)) / (span || 1)) * 0.2);
    p.energy = round(((p.peak - Math.min(...tops)) / (Math.max(...tops) - Math.min(...tops) || 1)) * 0.6 + Math.min(1, p.speed / 4) * 0.4);
  });
  return { bpm: song.bpm, span, density: round(n.length / (sung * sec)), long: round(sum(n.filter((x) => x.len >= 2).map((x) => x.len)) / sung), leap: round(sum(jumps) / (jumps.length || 1)), key: (song.keyChanges || []).length, phrases };
}
// 区間: 曲が区間情報を持っていればそれを使い、なければ、くり返し・高さから推定する（推定したことも残す）
export function sectionsOf(song, a = analyzeSong(song)) {
  const known = song.notes.some((x) => x.part);
  const best = Math.max(...a.phrases.map((p) => p.energy));
  const kinds = a.phrases.map((p) => (known ? song.notes.find((x) => x.t >= p.a - 0.01).part : p.energy >= best * 0.8 ? "chorus" : "verse"));
  if (!known && !kinds.slice(1).includes("chorus")) kinds[kinds.length - 1] = "chorus";
  if (!known) kinds[0] = kinds.length > 2 ? "verse" : kinds[0];
  const out = [];
  kinds.forEach((kind, k) => { const last = out.at(-1); if (last?.kind === kind) last.to = k; else out.push({ kind, from: k, to: k }); });
  return { guessed: !known, list: out, kinds };
}
// 敵の型。上から順に、曲の特徴に合うものを選ぶ
export const FOES = [
  { id: "wide", name: "うねりのノイズ", weak: "離れた音を、すべらず当てる", ok: (a) => a.span >= 13 },
  { id: "swift", name: "早口のノイズ", weak: "音を切らさず、続けて当てる", ok: (a) => a.bpm >= 118 || a.density >= 3 },
  { id: "guard", name: "殻のノイズ", weak: "のばす音で、殻が割れる", ok: (a) => a.long >= 0.38 },
  { id: "twin", name: "こだまのノイズ", weak: "くり返しのフレーズは、二度目が強い", ok: (a) => a.phrases.some((p) => p.repeat > 1) },
  { id: "plain", name: "はぐれノイズ", weak: "正しい高さで、まっすぐ", ok: () => true },
];
function hash(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(16).padStart(8, "0"); }
export function generateBattle(song, difficulty = "normal") {
  const a = analyzeSong(song), sec = sectionsOf(song, a), [, tough, tolerance] = DIFFICULTY[difficulty], foe = FOES.find((f) => f.id === song.foe && f.ok(a)) || FOES.find((f) => f.ok(a)), n = a.phrases.length,
    chorus = sec.kinds.filter((k) => k === "chorus").length, last = sec.kinds.lastIndexOf("chorus");
  const mean = sum(a.phrases.map((p) => p.level)) / n, lengthy = a.phrases.map((p) => p.long);
  // 殻: 前半で一番のばす音が多いフレーズまで守りを固める
  const shield = foe.id === "guard" ? { until: Math.min(n - 1, lengthy.indexOf(Math.max(...lengthy.slice(0, Math.max(1, Math.ceil(n / 2)))))), cut: 0.5 } : null;
  const plan = a.phrases.map((p, k) => ({
    k, kind: sec.kinds[k],
    attack: Math.round((7 + p.level * 9) * tough), // 外したときに受けるダメージのもと
    guard: shield && k <= shield.until ? shield.cut : 1,
    hide: difficulty === "hard" && k > 0 && p.repeat > 1 && a.phrases.findIndex((q) => q.shape === p.shape) < k, // 一度歌った形だけ、バーを隠す
    echo: foe.id === "twin" && a.phrases.findIndex((q) => q.shape === p.shape) < k ? 1.3 : 1,
    burst: k === last, // 最後のサビ: 総攻撃
    camera: k === last ? "close" : sec.kinds[k] === "chorus" ? "push" : "wide",
  }));
  const hp = Math.round((n * 56 + chorus * 12) * tough * (0.9 + mean * 0.3) / 5) * 5;
  const battle = {
    engine: ENGINE_VERSION, song: song.id, difficulty, foe: { id: foe.id, name: foe.name, weak: foe.weak }, hp, tolerance, rec: Math.max(1, Math.round(1 + mean * 6 * tough)),
    forms: chorus > 1 && n >= 6 ? 2 : 1, sections: sec.list, guessed: sec.guessed, plan, stage: a.bpm < 90 ? "roof" : "street", dawn: last,
    clear: "敵の力を0にする", base: Math.round((30 + n * 6) * tough), features: { bpm: a.bpm, span: a.span, long: a.long, density: a.density, leap: a.leap },
  };
  return { ...battle, hash: hash(JSON.stringify(battle)) };
}
// そのフレーズの攻撃の倍率（守り・こだま・サビ・総攻撃）
export const boostOf = (p) => (p ? p.guard * p.echo * (p.kind === "chorus" ? 1.15 : 1) * (p.burst ? 1.3 : 1) : 1);
