// node migrate.test.js: 内蔵曲の番号の振り直し（8〜17 → 0〜9、作者不明の曲は外す）
import assert from "node:assert/strict";
import { songs } from "./music.js";
const mem = new Map();
const store = {
  getItem: (k) => (mem.has(k) ? mem.get(k) : null),
  setItem: (k, v) => mem.set(k, String(v)),
  removeItem: (k) => mem.delete(k),
  key: (i) => [...mem.keys()][i],
  get length() { return mem.size; },
};
const { migrateSongs } = await import("./migrate.js");
assert.equal(songs.length, 10);
assert.deepEqual(songs.map((s) => s.id), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
assert(songs.every((s) => s.lines.length && s.notes.length && /Public domain/.test(s.license)));
mem.set("fav", "[3,8,17,20]");
mem.set("queue", "[9,0]");
mem.set("history", JSON.stringify([{ id: 1, sid: 8, total: 90 }, { id: 2, sid: 2, total: 50 }, { id: 3, sid: 15, total: 70 }]));
mem.set("key8", "2");
mem.set("key3", "-1");
mem.set("key17", "1");
migrateSongs(store);
assert.deepEqual(JSON.parse(mem.get("fav")), [0, 9]);
assert.deepEqual(JSON.parse(mem.get("queue")), [1]);
assert.deepEqual(JSON.parse(mem.get("history")).map((h) => [h.id, h.sid]), [[1, 0], [3, 7]]);
assert.equal(mem.get("key0"), "2");
assert.equal(mem.get("key9"), "1");
assert(!mem.has("key3") && !mem.has("key8") && !mem.has("key17"));
// 2回目は何もしない
mem.set("fav", "[8]");
migrateSongs(store);
assert.equal(mem.get("fav"), "[8]");
console.log("song catalog cleanup and local data migration OK");
