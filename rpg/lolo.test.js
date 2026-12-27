// node rpg/lolo.test.js: ロロの歌声のファイルがそろっているか、高さだけを変えられるか、設定がこわれないか
import assert from "node:assert/strict"; import { readFileSync, statSync, readdirSync } from "node:fs";
globalThis.localStorage = {};
const { SONGS } = await import("./songs.js"), { CLASSICS } = await import("./songbook.js"), { shift } = await import("./psola.js"), { rowOf, pitchAt, onsetOf } = await import("./lolo.js"), { conf, setConf } = await import("./config.js"), { yin } = await import("../sound.js");
const D = new URL("../public/rpg/voice/", import.meta.url), all = JSON.parse(readFileSync(new URL("index.json", D))), songs = [...Object.values(SONGS), ...CLASSICS];
for (const s of songs) {
  const v = all[String(s.id)]; assert(v, "声がない " + s.title); assert(statSync(new URL(s.id + ".mp3", D)).size > 40000);
  // 高さの線が、いまの楽譜と合っている（曲を直したのに、声を作り直していないと落ちる）
  const f = pitchAt(rowOf(v.f)), sec = 60 / s.bpm, base = s.notes[0].t; let ok = 0, n = 0;
  for (const x of s.notes) { const t = v.head + (x.t - base + x.len * 0.5) * sec; if (t > v.sec - 0.2 || x.len * sec < 0.2) continue; const h = f(t); n++; if (h && Math.abs(69 + 12 * Math.log2(h / 440) - x.p) < 0.8) ok++; }
  assert(n > 8 && ok / n > 0.7, `${s.title} 楽譜と声が合わない ${ok}/${n}`);
}
const dojo = [48, 55, 60].map((b) => `dojo-${b}.mp3`), mp3 = readdirSync(D).filter((x) => x.endsWith(".mp3"));
assert.equal(mp3.filter((x) => !dojo.includes(x)).length, songs.length, "使わない声を置かない");
// 道場のお手本: 高さごとの声がそろっていて、どの稽古も、次の稽古の声が入る前に終わる
{ const { AT } = await import("./master.js"), { LESSONS, modelSec } = await import("./core.js"); for (const x of dojo) assert(mp3.includes(x) && statSync(new URL(x, D)).size > 200000, x);
  const by = LESSONS.map((l) => [l.id, AT[l.id]]).sort((a, b) => a[1] - b[1]); assert(by.every(([, t]) => t > 0)); by.forEach(([id, t], i) => { const l = LESSONS.find((x) => x.id === id), end = t + Math.max(modelSec(l, 0), modelSec(l, 1), modelSec(l, 2)); assert(end <= (by[i + 1]?.[1] ?? 38.2) + 0.05, `${id} が長い ${end}`); }); }
// 高さだけを変える: 長さはそのまま、高さは指定のぶんだけ動く
{ const sr = 48000, hz = 330, x = Float32Array.from({ length: sr }, (_, i) => [1, 2, 3, 4, 5].reduce((a, k) => a + (0.3 / k) * Math.sin((2 * Math.PI * hz * k * i) / sr), 0));
  for (const k of [-6, -3, 2, 5]) { const y = shift(x, sr, () => hz, 2 ** (k / 12)); assert.equal(y.length, x.length); const got = yin(y.slice(sr / 2, sr / 2 + 2048), sr, 0.001).pitch, want = 69 + 12 * Math.log2(hz / 440) + k; assert(Math.abs(got - want) < 0.15, `${k} ${got} ${want}`); assert(y.every((v) => Math.abs(v) < 1.4)); }
  assert.equal(shift(x, sr, () => hz, 1), x); assert(shift(x, sr, () => 0, 1.2).every(Number.isFinite), "息だけの所もこわれない"); assert.equal(onsetOf(new Float32Array(100), sr), null); }
// 設定
assert.deepEqual(conf(), { air: 1, bgm: 1, se: 1, text: 1, fx: 1, ai: 1 }); setConf({ air: 0.5 }); assert.equal(JSON.parse(localStorage.rpgConf).air, 0.5); assert.equal(conf().se, 1);
console.log("lolo ok", songs.length, "曲");
