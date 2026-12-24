// 読みこみの途中で画面の大きさが変わっても、絵が出る（スマホの回転、ブラウザの棒の出入り）: URL=http://localhost:3000/ node zero/resize.ui.test.js
import { chromium } from "playwright-core";
import assert from "node:assert";
const URL = process.env.URL || "http://localhost:3000/", b = await chromium.launch({ executablePath: process.env.CHROME || "/opt/pw-browsers/chromium" });
for (const q of ["?check", "?check&soft"]) for (const [name, at] of [["何もしない", null], ["読みはじめ", "early"], ["読みこみの間ずっと", "all"]]) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }), er = []; p.on("pageerror", (e) => er.push(e.message));
  if (at) await p.addInitScript((all) => { // 部品の準備より先に、大きさの変化を知らせる
    const fire = () => dispatchEvent(new Event("resize")); const of = HTMLCanvasElement.prototype.getContext; let n = 0; HTMLCanvasElement.prototype.getContext = function (...a) { if (n++ < 3) queueMicrotask(fire); return of.apply(this, a); }; if (all) setInterval(fire, 7);
  }, at === "all");
  await p.goto(URL + q); await p.waitForFunction(() => document.querySelector("#load").classList.contains("off"), null, { timeout: 60000 }); await p.waitForTimeout(700);
  if (at === "all") { await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(300); await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(700); }
  const png = (await p.screenshot({ clip: { x: 20, y: 380, width: 350, height: 60 } })).toString("base64"), light = await p.evaluate(async (s) => { const i = new Image(); i.src = "data:image/png;base64," + s; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data; let n = 0; for (let k = 0; k < d.length; k += 4) n += d[k]; return n / (d.length / 4); }, png);
  assert.deepEqual(er, [], `${q} ${name}: ${er[0]}`); assert(light > 90, `${q} ${name}: 夕焼けが暗い ${Math.round(light)}`); console.log("  ✓", q, name, Math.round(light)); await p.close();
}
await b.close(); console.log("resize ui: ok");
