// 数字の札を、ほかの文字からよける計算
import test from "node:test"; import assert from "node:assert/strict"; import { place, clear } from "./apart.js";
const R = (l, t, r, b) => ({ left: l, top: t, right: r, bottom: b }), stage = R(0, 0, 400, 300);
test("重ならないなら動かさない", () => assert.equal(place([R(100, 100, 200, 140)], [R(0, 10, 300, 30)], stage), 0));
test("いちばん近い空きへよける。横にずれている文字は避けない", () => {
  const s = [R(100, 40, 200, 80)], hp = R(0, 40, 300, 52), dy = place(s, [hp], stage);
  assert.ok(dy > 0 && clear(s, [hp], stage, dy)); assert.equal(place(s, [R(250, 40, 300, 52)], stage), 0);
});
test("入る空きがなければ null（字を小さくして、もう一度さがす）", () => assert.equal(place([R(0, 0, 100, 80)], [R(0, 0, 400, 60), R(0, 100, 400, 300)], stage), null));
