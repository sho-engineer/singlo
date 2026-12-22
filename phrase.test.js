// node phrase.test.js: フレーズの区切り・正確さの色・感性・テクニック回数（どれも測った値だけから決まること）
import assert from "node:assert/strict";
import { songs } from "./music.js";
import { pagesOf, pageAt, phraseAccuracy, gradeOf, phraseFeeling, Feeling, TechCounter } from "./phrase.js";
import { pageBoard } from "./pitch.js";
import { detect, bonus } from "./technique.js";

for (const s of songs) {
  const pages = pagesOf(s);
  assert.equal(pages.flatMap((p) => p.notes).length, s.notes.length, "音符が抜けない・重ならない");
  assert(pages.every((p, k) => p.b - p.a <= 16 && (!k || p.a >= pages[k - 1].b - 0.01)), s.title);
}
const loose = { notes: [0, 1, 2, 5, 6, 7].map((t) => ({ t, len: 0.9, p: 60 })) };
assert.equal(pagesOf(loose).length, 2, "行がない曲は息つぎで分ける");
assert.equal(pageAt(pagesOf(loose), 3).k, 1, "間奏では次のフレーズを出しておく");

const notes = songs[0].notes.filter((n) => n.i === 0),
  sung = (hit) => new Map(notes.map((n, k) => [n, Array.from({ length: Math.round(n.len / 0.05) }, (_, i) => ({ t: n.t + i * 0.05, duration: 0.1, error: 0, hit: hit(k) }))]));
assert.equal(phraseAccuracy(notes, new Map()), null, "無音は測定不能");
assert.equal(gradeOf(null), null);
assert(phraseAccuracy(notes, sung(() => true)) > 0.98);
assert.equal(gradeOf(phraseAccuracy(notes, sung(() => true))), "rainbow");
assert.equal(gradeOf(phraseAccuracy(notes, sung(() => false))), "blue");
const half = phraseAccuracy(notes, sung((k) => k < 4)); // 8拍のうち4拍
assert(Math.abs(half - 0.5) < 0.02 && gradeOf(half) === "red", String(half));

const flat = Array(50).fill(0.1),
  wave = flat.map((x, i) => x * (1 + 0.5 * Math.sin(i / 4)));
assert(phraseFeeling({ acc: 0.9, levels: wave, techs: 1 }) > phraseFeeling({ acc: 0.9, levels: flat, techs: 0 }));
const f = new Feeling();
assert.equal(f.add({ acc: null, levels: flat, techs: 0 }), null);
assert.equal(f.value, null, "歌っていない間はメーターを動かさない");
f.add({ acc: 0.9, levels: wave, techs: 2 });
const high = f.value;
f.add({ acc: 0.1, levels: flat, techs: 0 });
assert(f.value < high, "下手なフレーズでは下がる");
assert.deepEqual(f.phrases, { rainbow: 1, yellow: 0, red: 0, blue: 1 });

// 歌いながら数えた回数が、歌い終わりの集計と一致する
const samples = [];
for (let i = 0, t = 0; i < 6; i++) {
  for (let k = 0; k < 50; k++, t += 0.04) samples.push({ t, p: k < 5 ? 60 - (5 - k) * 0.35 : k > 24 ? 60 + 0.6 * Math.sin((k - 24) * 0.04 * 2 * Math.PI * 5.5) : 60 });
  for (let k = 0; k < 10; k++, t += 0.04) samples.push({ t, p: NaN });
}
const c = new TechCounter();
let fresh = 0;
for (let n = 8; n <= samples.length; n += 8) fresh += c.update(samples.slice(0, n)).length;
c.update(samples);
const { counts } = bonus(detect(samples), 10);
assert.deepEqual(c.counts, counts);
assert(counts.vibrato >= 6 && fresh === Object.values(counts).reduce((a, x) => a + x, 0), "同じ技を2回数えない " + JSON.stringify([counts, fresh]));
c.restart();
c.update(samples.slice(0, 60));
assert(c.counts.vibrato === counts.vibrato + 1, "途中へ移動しても前の回数は残る");

// バー: 1フレーズが1画面に収まり、進む線より右は光らない
const marks = [];
const g = { beginPath() {}, roundRect(x, y, w, h) { this.r = { x, y, w, h }; }, fill() { marks.push({ ...this.r, color: this.fillStyle }); }, fillRect() {}, clearRect() { marks.length = 0; } };
const canvas = { clientWidth: 480, clientHeight: 180, getContext: () => g };
const geo = pageBoard(canvas, songs[0], 8, sung(() => true), {});
const gold = marks.filter((m) => m.color === "#ffd42e");
assert(gold.length === 4 && gold.every((m) => m.x + m.w <= geo.head + 1), "歌った所だけ金色");
assert(notes.every((n) => geo.x(n.t) >= 0 && geo.x(n.t + n.len) <= 480));
pageBoard(canvas, songs[0], 8, new Map(), {});
assert(!marks.some((m) => m.color === "#ffd42e"), "無音なら光らない");

// 5分の歌でも、毎回数え直して画面が止まらない
const long = Array.from({ length: 6700 }, (_, i) => ({ t: i * 0.045, p: i % 90 > 80 ? NaN : 60 + Math.sin(i / 3) * 0.3 }));
const live = new TechCounter();
live.update(long.slice(0, 6600));
const t0 = performance.now();
live.update(long);
const ms = performance.now() - t0;
assert(ms < 30, "detect " + ms);
assert.deepEqual(live.counts, bonus(detect(long), 200).counts);
console.log("phrases, grades, feeling, technique counts, page board OK (5分の曲の追加分の集計 " + ms.toFixed(1) + "ms)");
