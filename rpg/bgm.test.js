// 曲を流す場面と、流さない場面
import assert from "node:assert"; import { readFileSync, readdirSync, statSync } from "node:fs";
import { TUNES, tuneAt, scored, townTune, tunesOf, foeTune } from "./bgm.js"; import { STEPS, firstOf } from "./story.js";
const D = new URL("../public/rpg/bgm/", import.meta.url), by = (id) => STEPS.find((s) => s.id === id), all = (id, t = "town") => by(id).lines.map((_, i) => tuneAt(by(id), i, t));
for (const n of Object.keys(TUNES)) { const k = statSync(new URL(n + ".mp3", D)).size; assert(k > 100000 && k < 700000, "曲の大きさ " + n); }
assert.equal(readdirSync(D).filter((f) => f.endsWith(".mp3")).length, Object.keys(TUNES).length);
for (const id of scored) assert(by(id)?.type === "story", "ない場面 " + id);
assert.equal(townTune(firstOf(2) - 1, firstOf(2)), "town"); assert.equal(townTune(firstOf(2), firstOf(2)), "town2");
const used = new Set();
for (const [n, s] of STEPS.entries()) if (s.type === "story") {
  const at = s.lines.findIndex(([who, , a = {}]) => who === "noise" || a.fx === "noise"), next = STEPS.slice(n + 1).find((x) => x.type === "battle");
  s.lines.forEach((_, i) => {
    const t = tuneAt(s, i, "town"); assert(t === null || TUNES[t.split("@")[0]], "ない曲 " + t); if (t) used.add(t.split("@")[0]);
    // 敵が出たら、場面の終わりまで緊迫した曲。すぐ後の戦いの曲えらびとも、同じ曲
    if (at >= 0 && i >= at) { assert.equal(t, foeTune(next), s.id + i); } else assert(!["dread", "boss"].includes(t), "敵がいないのに、緊迫した曲 " + s.id + i);
  });
  assert.deepEqual(tunesOf(s, "town").every((t) => TUNES[t]), true);
} else assert.equal(tuneAt(s, 0, "town"), null, "マイクを使う場面で曲が鳴る " + s.id);
for (const t of ["town", "memory", "title", "dojo", "night", "mute", "dread", "boss"]) assert(used.has(t), "物語で使っていない曲 " + t);
assert.equal(STEPS.filter((s) => s.type === "battle" && foeTune(s) === "boss").length, 3); // 話ごとに、大一番はひとつ
for (const id of ["last", "e2last"]) assert(all(id).every((t) => t === null)); // 話の終わりは、曲なし
const th = all("thief"), k = by("thief").lines.findIndex((l) => l[2]?.fx === "shake"); assert(th.slice(0, k).every((t) => t === "mute")); assert.equal(th[k], null); assert.equal(th.at(-1), "dread"); // サビどろぼうの曲 → ゆれて、息をのむ → 敵
const e = all("end"), d = by("end").lines.findIndex((l) => l[2]?.bg === "dawn"); assert.equal(e[0], "memory"); assert.equal(e[d], "title@sabi"); assert.equal(e.at(-1), "title@sabi");
for (const s of STEPS) s.lines?.forEach((l, i) => ["knock4", "chime", "drum7", "drum8"].includes(l[2]?.se) && assert.equal(tuneAt(s, i, "town"), null, "合図の音に、曲をかぶせない " + s.id));
const p = all("phone"); assert.equal(p[0], "memory"); assert.equal(p.at(-1), null);
// 画面の動きの名前は、ファイルをまたいでも、ひとつだけ（同じ名前があると、あとの方が勝って、ほかの動きがこわれる）
const css = readdirSync(new URL(".", import.meta.url)).filter((f) => f.endsWith(".css")).map((f) => readFileSync(new URL(f, import.meta.url), "utf8")).join("\n"), names = [...css.matchAll(/@keyframes\s+([\w-]+)/g)].map((m) => m[1]);
assert(names.length > 20); assert.deepEqual(names.filter((x, i) => names.indexOf(x) !== i), []);
// 物語の効果音: 台本に書いた名前は、どれも鳴らす音がある。切り出す所は重ならず、音の長さに収まる
{ const { CUT, SILENT } = await import("./foley.js"), { AT } = await import("./se.js"), src = readFileSync(new URL("./amb.js", import.meta.url), "utf8");
  for (const s of STEPS) for (const l of s.lines || []) { const k = l[2]?.se; if (k) assert(CUT[k] || SILENT.has(k) || AT[k] || src.includes(`      ${k}: () =>`), "鳴らす音がない: " + k); }
  const c = Object.values(CUT).sort((a, b) => a[0] - b[0]); c.forEach(([t, l], i) => assert(i + 1 === c.length || t + l <= c[i + 1][0], "切り出す所が重なっている"));
  assert(statSync(new URL("../public/rpg/foley.mp3", import.meta.url)).size > 1e5); }
console.log("bgm: ok");
// 合図の音のあと、曲がもどらないまま、長く無音にしない（音が消えたように思われる）。戦いの前の息をのむ間と、話の終わりは別
for (const s of STEPS) if (s.type === "story" && !["last", "e2last", "e3last"].includes(s.id)) { let n = 0, was = false; s.lines.forEach((_, i) => { const t = tuneAt(s, i, "town"); if (t) { n = 0; was = true; } else n++; assert(!was || n < 9, `曲が長く止まったまま ${s.id} ${i}`); }); }
assert.equal(all("open")[0], "town"); assert.equal(all("open")[9], null); assert.equal(all("open")[10], null); assert.equal(all("open")[11], "town"); // 第1話の出だし: 台を叩く音とグラスの間だけ、曲を引く
