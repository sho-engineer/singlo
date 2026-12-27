// 字の大きさの部分だけを、何倍かにできるか（端末の「文字の大きさ」が効く画面のため）
import assert from "node:assert/strict";
import { scale, steady } from "./tz.js";
assert.equal(scale("19px", 0.8), "calc((19px)*0.8)"); assert.equal(scale("600 19px/1.7 var(--serif)", 0.8), "600 calc((19px)*0.8)/1.7 var(--serif)");
assert.equal(scale("400 clamp(21px, calc(62vw / clamp(8, var(--n, 8), 14)), 30px)/1.2 var(--brush)", 0.5), "400 calc((clamp(21px, calc(62vw / clamp(8, var(--n, 8), 14)), 30px))*0.5)/1.2 var(--brush)");
assert.equal(scale("var(--fs)", 0.5), "calc((var(--fs))*0.5)"); for (const x of ["1.8em", "inherit", "90%", "bold"]) assert.equal(scale(x, 0.5), x);
// にせの画面: 文字が1.3倍の端末では、せまい画面で元の大きさ、広い画面で1.1倍。題と、画面の幅で決めた字は、いつも元の大きさ。ふつうの端末では、何も変えない
const run = (k, low) => { const st = (o) => ({ o, getPropertyValue: (n) => o[n] || "", getPropertyPriority: () => "", setProperty: (n, v) => { o[n] = v; } }), a = st({ "font-size": "20px" }), b = st({ font: "400 min(15.8vw, 132px)/1.05 var(--brush)" }), c = st({ "font-size": "13px" }), d = st({ "font-size": "2em" }); steady({ matchMedia: () => ({ matches: low, addEventListener() {} }), document: { createElement: () => ({ offsetHeight: 100 * k, remove() {} }), body: { appendChild: (x) => x }, styleSheets: [{ cssRules: [{ selectorText: "p", style: a }, { selectorText: ".poster h1", style: b }, { cssRules: [{ selectorText: ".vital b", style: c }] }, { selectorText: "b", style: d }] }] } }); return [a.o["font-size"], b.o.font, c.o["font-size"], d.o["font-size"]]; };
const f = (s) => +/\*([\d.]+)\)/.exec(s)[1] * 1.3, near = (x, y) => assert(Math.abs(x - y) < 1e-6, `${x} ${y}`);
{ const [a, b, c, d] = run(1.3, false); near(f(a), 1.1); near(f(b), 1); near(f(c), 1); assert.equal(d, "2em"); } { const [a, b, c] = run(1.3, true); for (const x of [a, b, c]) near(f(x), 1); } assert.deepEqual(run(1, false), ["20px", "400 min(15.8vw, 132px)/1.05 var(--brush)", "13px", "2em"]);
console.log("tz: ok");
