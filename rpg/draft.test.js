// node rpg/draft.test.js — マイページの下書き: 変えた所だけを数え、保存するまで続きは変わらない
import assert from "node:assert/strict";
import { changes, drafted, patchOf, suit, tidy } from "./draft.js";
const kept = Object.freeze({ hero: "hero_m", name: "", equip: Object.freeze({ mic: "mic0", wear: "wear0", charm: null }), items: ["mic0", "mic1", "wear0"], pal: "lolo", won: {}, best: 0, flags: [] }), names = (d) => changes(kept, d).map((x) => x[0]);
assert.deepEqual(changes(kept, null), []); assert.deepEqual(names({ hero: "hero_m" }), [], "もとにもどせば、変えたことにならない"); assert.deepEqual(names({ name: " ソラ " }), [], "空白だけのちがいは、数えない"); assert.deepEqual(names({ name: "" }), []);
assert.deepEqual(changes(kept, { name: " ミナト " }), [["名前", "ソラ", "ミナト"]]); assert.deepEqual(names({ equip: { mic: "mic1" } }), ["マイク"]); assert.deepEqual(names({ equip: { mic: "mic0" } }), []);
assert.deepEqual(suit(kept, "hero_f"), { hero: "hero_f", name: "ハル" }); assert.deepEqual(suit({ ...kept, name: "ミナト" }, "hero_f"), { hero: "hero_f", name: "ミナト" }, "自分で付けた名前は、変えない");
assert.deepEqual(names(suit(kept, "hero_f")), ["見た目", "名前"]); assert.equal(tidy({ ...kept, hero: "hero_f" }, { name: "  " }).name, "ハル");
assert.deepEqual(patchOf(kept, { name: " ミナト ", equip: { mic: "mic1" } }), { name: "ミナト", equip: { mic: "mic1", wear: "wear0", charm: null } }); assert.deepEqual(patchOf(kept, { hero: "hero_m" }), {});
assert.equal(drafted(kept, { equip: { mic: "mic1" } }).equip.wear, "wear0"); assert.equal(kept.equip.mic, "mic0", "もとの続きは、変わらない");
console.log("draft ok");
