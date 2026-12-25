// node rpg/song.test.js: 歌本・みんなの歌・J-POPの手がかり・三すくみ・戦いの決まり
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
globalThis.localStorage = {};
const { MINNA } = await import("./minna.js"), { JPOP, hintsFor, recall } = await import("./jpop.js"), { hits } = await import("../hits.js");
const { CLASSICS, classicOf, classicBy, fits, newSong, putSong, loadSongs, dropSong, clock } = await import("./songbook.js");
const { HUES, against, reach, bestFor, feelOf, WILD } = await import("./hue.js"), { hushResult, hushPower, hushPages, barHp, matchEcho, entryOf, lampOf, Span, Reserve } = await import("./duel.js");
const { STEPS, V1, V2, V3, firstOf } = await import("./story.js"), { SONGS, wholeOf } = await import("./songs.js"), { WAVES } = await import("./open.js"), { FOES } = await import("../engine/songbattle.js");
const { pagesOf, gradeOf } = await import("../phrase.js"), { strike } = await import("./core.js"), { upgrade, progress } = await import("./save.js");
const { rangeOf, middle, keyFor, keyOf, setKey } = await import("./range.js"), { moodOf, SCENERY } = await import("./mood.js"), { AIRS } = await import("./air.js"), { GUESTS, guestsOf, comers, CAST } = await import("./people.js");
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

// ── 歌の長さ: 歌いきるまで敵は倒れず、歌いきった瞬間に決着がつく
const sing = (o, { on = () => true, sec = 120, start = 0, chorus = null, dmg = 0, wait = () => false } = {}) => {
  const s = new Span(o); let hp = 100, at = null;
  for (let t = 0; t < sec; t += 0.1) { if (chorus != null && s.before && t >= chorus) s.sabi(); if (dmg) hp = s.cut(hp, dmg, 100, true); if (s.tick(0.1, { on: on(t), at: o.video ? start + t : null, wait: wait(t) })) { at = Math.round(t); break; } assert(hp > 0, "歌いきる前には倒れない"); }
  return { s, hp, at };
};
{
  const a = sing({ video: true, hook: 60, end: 95 }, { start: 48, chorus: 12, dmg: 50 }); assert.equal(a.at, 47, "サビの終わりで決着"); assert(a.hp === 5 && a.s.blow([], 100) >= 95 && a.s.blow([], 100) === 0, "先に届いた分は、歌いきったときにまとめて届く");
  assert.equal(sing({ video: true, hook: 60 }, { start: 48, chorus: 12, on: (t) => t < 50 }).at, 54, "終わりの印がなければ、声が止まったところ");
  assert.equal(sing({ video: true, long: true }, { on: (t) => t < 60, sec: 90 }).at, null, "印のない動画は、間奏で終わりにしない");
  assert.equal(sing({}, { on: (t) => t < 25 }).at, 29); assert.equal(sing({}, { on: (t) => t < 10, sec: 60 }).at, 20, "短いサビは、20秒まで待ってから締める"); assert.equal(sing({ long: true }, { on: (t) => t < 25, sec: 60 }).at, 45, "1番まるごとは、サビの長さでは終わらない");
  assert.equal(sing({}, { on: (t) => t < 21, wait: (t) => t > 21 && t < 28 }).at, 32, "伴奏が消えている間は、終わりにしない"); assert.equal(sing({}, { on: () => false, sec: 90 }).at, null, "歌わなければ、終わらない");
  for (const full of [383, 422, 459, 943, 1001]) { const s = new Span({}); s.tick(0.1, { on: true }); for (let i = 0; i < 400; i++) s.tick(0.1, { on: true }); assert.equal(s.cut(full, full, full, true), s.least(full), "残りの数え方が、合図とそろっている"); }
  const b = new Span({ long: true }); for (let i = 0; i < 300; i++) b.tick(0.1, { on: true }); assert(!b.enough, "1番まるごとは、30秒では歌いきりにできない"); for (let i = 0; i < 110; i++) b.tick(0.1, { on: true }); assert(b.enough && b.done() && !b.done());
}
for (const s of battles.filter((x) => x.boss)) { const f = SONGS[s.song]; assert(f.sabi && f.lines.length === 8 && SONGS[f.sabi].lines.join() === f.lines.slice(4).join() && wholeOf(SONGS[f.sabi]) === f && wholeOf(f) === f && s.echo === s.song, s.id + ": 話のさいごは、1番まるごと"); }

// バーのある歌: さいごのフレーズまで敵は倒れず、勝ち負けは、ためない数え方とまったく同じ
{
  let x = 7; const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648; let wins = 0, losses = 0;
  for (let g = 0; g < 4000; g++) {
    const full = 400 + Math.floor(rnd() * 700), start = Math.ceil(full * [1, 0.7, 0.3, 0.06][g % 4]), n = 8 + Math.floor(rnd() * 12), mean = (start / n) * (0.4 + rnd() * 1.6), p = new Reserve(full, start); let hp = start, plain = start;
    for (let i = 0; i < n; i++) {
      const last = i === n - 1, d = rnd() < 0.2 ? 0 : Math.round(mean * (0.5 + rnd())), was = hp; plain = Math.max(0, plain - d);
      hp = p.cut(hp, d + (last ? p.release() : 0), i / (n - 1), rnd() < 0.1 ? 0.14 : 0); assert(hp <= was && hp >= 0, "残りは、増えない");
      if (!last) assert(hp >= Math.floor(start * 0.05) && hp > 0, "さいごのフレーズまでは、倒れない"); assert.equal(p.real(hp), plain, "ほんとうの残りは、ためない数え方と同じ");
    }
    assert.equal(hp, plain); hp === 0 ? wins++ : losses++;
  }
  assert(wins > 500 && losses > 500);
}

// ── 歌の景色とアンコール
assert.deepEqual([...AIRS].sort(), Object.keys(SCENERY).sort()); for (const s of [...JPOP.map((h) => ({ title: h.title, by: h.artist, hue: "fire" })), ...CLASSICS, ...Object.values(SONGS)]) assert(AIRS.includes(moodOf(s)), s.title);
assert(moodOf(null) === null && moodOf({ title: "" }) === null && moodOf({ title: "だれも知らない歌" }) === null && moodOf({ title: "だれも知らない歌", hue: "fire" }) === "ember" && moodOf({ title: "春の雨" }) === "shower" && moodOf({ title: "さくらんぼ", by: "大塚愛" }) === "hanabi");
assert.deepEqual([0, 2, 3, 8.6, 60].map((v) => Math.floor(comers(v, 3))), [0, 0, 1, 2, 3]); assert.equal(comers(60, 0), 0);
assert.deepEqual(guestsOf(["open"], 1).map((g) => g[0]), ["old"], "まだ会っていない人は来ない"); assert.equal(guestsOf(GUESTS.map((g) => g[1]), 3)[0][0], "ai"); for (const g of GUESTS) { const c = CAST.find((x) => x.id === g[0]); assert(c.after === g[1] && c.name.includes(g[2]), g[0] + ": 出会ってから来る"); }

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
for (const [at, best] of [[0, 0], [1, 1], [5, 9], [18, 19], [21, 30], [38, 38], [51, 52]]) { const s = upgrade({ v: 3, at, best, damage: { b1: 0.4 } }); assert.deepEqual([STEPS[s.at].id, STEPS[s.best].id, s.damage.b1, s.v], [V3[at], V3[best], 0.4, 4], "場面が増えても、同じ所から"); }
{ const s = upgrade({ v: 3, at: V3.length - 1, best: V3.length }); assert(s.best === STEPS.length && STEPS[s.at].id === V3.at(-1), "三話まで終えた人は、終えたまま"); }
assert.equal(upgrade({ v: 4, at: 999, best: 999 }).at, STEPS.length - 1); assert.deepEqual([0, firstOf(2), firstOf(3), STEPS.length].map((best) => progress(upgrade({ v: 4, at: Math.min(best, STEPS.length - 1), best }))), [0, 10, 20, 23]);

// ── 声の高さとキー: いちばん近い高さへ、半音6つまで
{
  const say = (p, n = 100) => Array.from({ length: n }, (_, i) => p + [0, 2, 4, 2][i >> 3 & 3]), song = SONGS.yoakeFull.notes, m = middle(song), near = (v) => { const k = keyFor(song, v), d = (((v.mid - m - k) % 12) + 12) % 12; return Math.abs(k) <= 6 && Math.min(d, 12 - d) <= 0.5; };
  assert(rangeOf(say(60, 39)) === null && rangeOf([NaN, NaN]) === null && keyFor(song, null) === 0, "短い声では決めない");
  { const v = rangeOf(say(50)), auto = keyFor(SONGS.ame.notes, v); assert.deepEqual(keyOf(SONGS.ame, null), { key: 0, auto: false }); assert.deepEqual(keyOf(SONGS.ame, v), { key: auto, auto: true }); setKey(SONGS.ame.id, 9); assert.deepEqual(keyOf(SONGS.ame, v), { key: 6, auto: false }, "手で変えた値が先"); assert(keyOf(SONGS.hashi, v).auto, "ほかの曲は変わらない"); setKey(SONGS.ame.id, null); assert(keyOf(SONGS.ame, v).auto); }
  assert.deepEqual(rangeOf([...say(50), NaN, NaN]), { low: 50, mid: 52, high: 54 });
  for (let p = 40; p < 78; p++) assert(near(rangeOf(say(p))), "オクターブちがいは、同じ高さ " + p);
  assert.equal(keyFor(song, { mid: m }), 0); assert.equal(keyFor(song, { mid: m - 12 }), 0); assert.equal(keyFor(song, { mid: m + 3 }), 3); assert.equal(keyFor(song, { mid: m - 15 }), -3);
}

// ── 台本: 話の途中で切らない所、絵のない人、まだ言わないこと
for (const s of STEPS.filter((x) => x.type === "story")) for (const l of s.lines) assert(l[1].length <= 64, `1行が長い: ${s.id} ${l[1]}`);
const src = ["hue.js", "jpop.js", "minna.js", "songbook.js", "duel.js"].map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join(""); assert(!/Math\.random\(\)\s*\*|TODO|FIXME/.test(src.replace(/hintsFor[\s\S]*?\n}/, "")));
console.log("rpg song: ok", CLASSICS.length + "曲", JPOP.length + "題", battles.length + "の戦い");
