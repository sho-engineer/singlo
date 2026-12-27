// 物語の、読んでいた行の控え
import assert from "node:assert/strict";
globalThis.localStorage = { removeItem(k) { delete this[k]; } };
const { lineOf, keepLine, dropLine } = await import("./line.js"); const a = { id: "a", lines: Array(9) }, b = { id: "b", lines: Array(9) };
assert.equal(lineOf(a), 0); keepLine(a, 4, 1000); assert.equal(lineOf(a, 2000), 4); assert.equal(lineOf(b, 2000), 0, "ほかの場面では使わない"); assert.equal(lineOf(a, 1000 + 13 * 3600e3), 0, "半日より前なら、頭から");
assert.equal(lineOf({ id: "a", lines: Array(3) }, 2000), 0, "行が減っていたら、頭から"); for (const x of ["{", '{"s":"a","i":"4","t":1}', '{"s":"a","i":1.5,"t":1}', "null"]) { localStorage.rpgLine = x; assert.equal(lineOf(a, 2), 0, x); }
keepLine(a, 4); dropLine(); assert.equal(lineOf(a), 0); console.log("line: ok");
