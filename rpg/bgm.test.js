// 曲を流す場面と、流さない場面
import assert from "node:assert"; import { statSync } from "node:fs";
import { TUNES, tuneAt, scored, townTune } from "./bgm.js"; import { STEPS, firstOf } from "./story.js";
const D = new URL("../public/rpg/bgm/", import.meta.url), by = (id) => STEPS.find((s) => s.id === id), all = (id, t = "town") => by(id).lines.map((_, i) => tuneAt(by(id), i, t));
for (const n of Object.keys(TUNES)) { const k = statSync(new URL(n + ".mp3", D)).size; assert(k > 100000 && k < 700000, "曲の大きさ " + n); }
for (const id of scored) assert(by(id)?.type === "story", "ない場面 " + id);
assert.equal(townTune(firstOf(2) - 1, firstOf(2)), "town"); assert.equal(townTune(firstOf(2), firstOf(2)), "town2");
for (const s of STEPS) if (s.type === "story") { let foe = false; s.lines.forEach(([who, , a = {}], i) => { foe ||= who === "noise" || who === "mute"; const t = tuneAt(s, i, "town"); if (foe) assert.equal(t, null, "敵が出たのに曲が鳴る " + s.id + i); assert(t === null || TUNES[t.split("@")[0]], "ない曲 " + t); }); } else assert.equal(s.lines ? tuneAt(s, 0, "town") : null, null, "マイクを使う場面で曲が鳴る " + s.id);
assert(all("thief").every((t) => t === null)); assert(all("last").every((t) => t === null)); assert(all("e2last").every((t) => t === null)); // サビどろぼうと、話の終わりは、曲なし
const e = all("end"), d = by("end").lines.findIndex((l) => l[2]?.bg === "dawn"); assert.equal(e[0], "memory"); assert.equal(e[d], "title@sabi"); assert.equal(e.at(-1), "title@sabi");
const o = by("open").lines; o.forEach((l, i) => l[2]?.se === "knock4" && assert.equal(all("open")[i], null, "合図の音に、曲をかぶせない"));
const p = all("phone"); assert.equal(p[0], "memory"); assert.equal(p.at(-1), null);
console.log("bgm: ok");
