import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { POSES, poseOf } from "./poses.js";
const all = ["hit_f", "power_f", "kneel_f"], at = (action, age, more = {}) => poseOf("hero_f", { action, age, ...more }, all);
assert.equal(at("idle", 9), "sing_f"); assert.equal(at("hit", 0.2), "hit_f"); assert.equal(at("hit", 0.6), "sing_f", "受けたあとは、歌う絵にもどる");
assert.equal(at("magic", 1), "power_f"); assert.equal(at("magic", 2), "sing_f"); assert.equal(at("hit", 0.1, { down: 2 }), "kneel_f"); assert.equal(at("idle", 0, { down: true }), "sing_f"); assert.equal(at("magic", 0, { joy: true }), "joy_f");
assert.equal(poseOf("hero_m", { action: "hit", age: 0 }, all), "sing_m", "絵が無ければ、歌う絵のまま");
for (const p of POSES) assert(existsSync(new URL(`../public/rpg/${p}.webp`, import.meta.url)), p + " の絵が無い");
console.log("poses ok");
