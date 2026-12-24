// node rpg/song.test.js: 歌本・みんなの歌・J-POPの手がかり・三すくみ・戦いの決まり
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.localStorage = {};
const { MINNA } = await import("./minna.js"), { JPOP, hintsFor, recall } = await import("./jpop.js"), { hits } = await import("../hits.js");
const { CLASSICS, classicOf, classicBy, fits, newSong, putSong, loadSongs, dropSong, clock } = await import("./songbook.js");
const { HUES, against, reach, bestFor, feelOf, WILD } = await import("./hue.js"), { hushResult, hushPower, hushPages, barHp, matchEcho, entryOf, lampOf } = await import("./duel.js");
const { STEPS, V1, V2, firstOf } = await import("./story.js"), { SONGS } = await import("./songs.js"), { WAVES } = await import("./open.js"), { FOES } = await import("../engine/songbattle.js");
const { pagesOf, gradeOf } = await import("../phrase.js"), { strike } = await import("./core.js"), { upgrade, progress } = await import("./save.js");
const battles = STEPS.filter((s) => s.type === "battle");

// ── みんなの歌: 権利の切れた歌だけ。歌詞と音符の数、拍がそろっている
for (const s of MINNA) {
  assert(s.credit.length && s.lines.length >= 4 && s.notes.length > 20, s.title);
  s.notes.forEach((n, i) => { assert(typeof n.x === "string" && n.len > 0 && n.p > 45 && n.p < 84, s.title + " " + n.x); const next = s.notes[i + 1]; if (next) assert(n.t + n.len <= next.t + 1e-6, `${s.title} 音符が重なる: ${n.x}`); });
  assert.equal(pagesOf(s).length, s.lines.length, s.title + " 1行が1フレーズ");
  assert(s.intro.length && s.intro.every((n) => n.t + n.len <= s.notes[0].t + 1e-6), s.title + " 前奏は歌の前に終わる");
  assert(s.bars.every((b, i) => !i || b.t > s.bars[i - 1].t), s.title);
}
assert.equal(new Set(CLASSICS.map((s) => s.id)).size, CLASSICS.length, "番号が重ならない");
assert(CLASSICS.every((s) => HUES[s.hue]) && Object.values(SONGS).every((s) => HUES[s.hue]), "どの歌にも色がある");
assert(CLASSICS.every((s) => !hits.some((h) => h.title === s.title && h.artist === s.artist)), "市販曲の旋律は入れない");

// ── 曲名と歌手名だけの手がかり
assert(JPOP.length > 100 && JPOP.every((h) => h.title && h.artist && Object.keys(h).every((k) => ["title", "artist", "tags"].includes(k))), "題と歌手名のほかは持たない");
assert.equal(new Set(JPOP.map((h) => h.title + h.artist)).size, JPOP.length);
for (const b of battles) assert(hintsFor(b.tags, () => 0.5).length >= 5, b.id + ": お題に合う歌が5つはある");
assert.equal(recall("小さな恋")[0].artist, "MONGOL800"); assert.deepEqual(recall(""), []);

// ── 歌本: 曲を決めるのは歌う人。同じ題の別の歌を、かってに決めつけない
const a = newSong({ title: "  ふるさと " });
assert(a.title === "ふるさと" && a.hue === null && a.bar === null && classicOf("故郷").id === classicOf("ふるさと").id && classicBy(classicOf("ふるさと").id).title === "ふるさと" && classicOf("だれも知らない歌") === null);
putSong(a); putSong({ ...a, hue: "water", n: 1 }); assert.deepEqual(loadSongs().map((s) => [s.title, s.hue, s.n]), [["ふるさと", "water", 1]]); assert.equal(dropSong(a.id).length, 0); assert.equal(clock(62.4), "1:02");
localStorage.rpgSongs = "こわれた"; assert.deepEqual(loadSongs(), []); delete localStorage.rpgSongs;
assert(fits({ tags: "夜 雨" }, ["雨"]) && !fits({ tags: "夜" }, ["雨"]));

// ── 三すくみ: 1つに強く、1つに弱く、同じ色どうしは互角
for (const k of Object.keys(HUES)) { const r = Object.keys(HUES).map((f) => against(k, f)); assert.deepEqual([...r].sort(), [-1, 0, 1]); assert.equal(against(k, k), 0); assert.equal(against(bestFor(k), k), 1); for (const f of Object.keys(HUES)) assert.equal(against(k, f), -against(f, k) + 0 || 0); }
assert(against(null, "fire") === 0 && reach(undefined, "wind").power === 1 && reach("fire", "wind").power > 1 && reach("wind", "fire").power < 1 && reach("wind", "fire").power >= 0.9);
for (const b of battles) { assert(b.feel.every(([k]) => HUES[k]) && b.feel.slice(1).every(([, say, at], i) => say && at < (b.feel[i][2] ?? 1)), b.id); assert(!b.mask || b.feel.length > 1); assert.equal(feelOf(b, 1).hue, b.feel[0][0]); assert.equal(feelOf(b, 0).hue, b.feel.at(-1)[0]); }
assert([...WAVES, ...FOES].every((f) => HUES[WILD[f.id][0][0]]), "物語の外の敵にも気持ちがある");
assert.deepEqual(battles.slice(0, 3).map((b) => bestFor(b.feel[0][0])), ["wind", "fire", "water"], "はじめの3つの戦いで、1つずつ覚える");
// どの戦いも、どの歌でも、どの色でも、7割合っていれば勝てる。外してばかりなら勝てない
const play = (b, s, hue, acc) => {
  const pages = pagesOf(s), full = barHp(b.hp, pages.filter((p) => p.notes[0].part !== "verse").length), quiet = hushPages(pages, b.rank), hero = { level: b.rec, rec: b.rec };
  let hp = full, charge = 0;
  for (const p of pages) { if (p.notes[0].part === "verse") { charge = Math.min(1, charge + acc / 4); continue; } hp = Math.max(0, hp - strike({ acc, grade: gradeOf(acc), charge, hero, boost: (quiet.includes(p.k) && acc >= 0.5 ? 1.35 : 1) * reach(hue, feelOf(b, hp / full).hue).power }).damage); }
  return hp;
};
for (const b of battles) for (const s of [...CLASSICS, SONGS[b.song]]) for (const hue of Object.keys(HUES)) { assert.equal(play(b, s, hue, 0.7), 0, `${b.id} ${s.title} ${hue}: 7割で勝てる`); assert(play(b, s, hue, 0.2) > 0, `${b.id} ${s.title}: 2割では勝てない`); }

// ── 伴奏が消える時間・まねっこ・数えて入る・小さい声
const beatsOf = (n, on) => Array.from({ length: n }, (_, i) => on(i));
assert.equal(hushResult(beatsOf(60, () => true), 0.045).grade, "keep"); assert.equal(hushResult(beatsOf(60, () => false), 0.045).grade, "gone"); assert.equal(hushResult(beatsOf(60, (i) => i % 3 === 0), 0.045).grade, "cut"); assert.equal(hushPower(hushResult([], 0.045), 4), 0);
for (const s of CLASSICS) for (const r of [1, 2, 3]) { const p = pagesOf(s), all = p.filter((x) => x.notes[0].part !== "verse"), q = hushPages(p, r); assert(q.length >= 1 && !q.includes(all[0].k) && q.includes(all.at(-1).k) && new Set(q).size === q.length, s.title); }
for (const b of battles) {
  const song = SONGS[b.echo], end = song.lines.length - 1, list = song.notes.filter((n) => n.i >= (b.boss ? end - 1 : end)), base = list[0].t, notes = list.map((n) => ({ t: n.t - base, len: n.len, p: n.p })), sec = 60 / song.bpm;
  const voice = (f) => { const out = []; for (let t = 0; t < (notes.at(-1).t + notes.at(-1).len) * sec + 0.6; t += 0.04) { const n = notes.find((x) => t >= x.t * sec && t < (x.t + x.len) * sec); out.push({ t, p: n ? f(n) : NaN }); } return out; };
  assert(matchEcho(voice((n) => n.p - 9), notes, sec).pass && matchEcho(voice((n) => n.p + 5), notes, sec).pass, b.id + ": 自分の高さでよい");
  assert(!matchEcho(voice(() => 60), notes, sec).pass, b.id + ": 平らな声では決まらない"); assert(!matchEcho(voice(() => NaN), notes, sec).pass, b.id + ": 無音では決まらない"); assert(!matchEcho(voice((n) => 120 - n.p), notes, sec).pass, b.id + ": 逆の動きでは決まらない");
}
assert(entryOf(0).ok && entryOf(0.4).ok && !entryOf(-0.6).ok && !entryOf(0.8).ok && !entryOf(null).ok);
assert(lampOf(beatsOf(9, () => 0.02), 0.05, 0.9).ok && !lampOf(beatsOf(9, () => 0.06), 0.05, 0.9).ok && !lampOf(beatsOf(9, () => 0.02), 0.05, 0.2).ok && !lampOf([], 0.05, 0).ok, "灯は、小さな声を最後まで切らさない");

// ── 保存の引きつぎ: 前の版で進めた人は、同じ場面から続けられる
assert.equal(STEPS[upgrade({ v: 2, at: 5, best: 5 }).at].id, V2[5]); assert.equal(STEPS[upgrade({ at: 3, best: 3 }).at].id, V1[3]);
for (const o of [{ v: 2, at: V2.length - 1, best: V2.length }, { at: V1.length - 1, best: V1.length }]) assert.equal(upgrade(o).at, firstOf(2), "第1話を終えた人は、第2話から");
assert.equal(upgrade({ v: 3, at: 999, best: 999 }).at, STEPS.length - 1); assert.deepEqual([0, firstOf(2), firstOf(3), STEPS.length].map((best) => progress(upgrade({ v: 3, at: Math.min(best, STEPS.length - 1), best }))), [0, 10, 20, 23]);

// ── 台本: 話の途中で切らない所、絵のない人、まだ言わないこと
for (const s of STEPS.filter((x) => x.type === "story")) for (const l of s.lines) assert(l[1].length <= 64, `1行が長い: ${s.id} ${l[1]}`);
const src = ["hue.js", "jpop.js", "minna.js", "songbook.js", "duel.js"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join(""); assert(!/Math\.random\(\)\s*\*|TODO|FIXME/.test(src.replace(/hintsFor[\s\S]*?\n}/, "")));
console.log("rpg song: ok", CLASSICS.length + "曲", JPOP.length + "題", battles.length + "の戦い");
