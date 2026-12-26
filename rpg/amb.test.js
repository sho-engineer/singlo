// 音が止まったあと、触れれば必ず鳴り直すか（別のアプリから戻った・開き直した・出口がこわれた）
import assert from "node:assert"; import { registerHooks } from "node:module";
registerHooks({ resolve: (s, c, n) => n(/^\.\.?\/[^.]+$/.test(s) && !/\.(js|jsx)$/.test(s) ? s + ".js" : s, c) });
let clock = 0; const all = [], node = () => new Proxy(function () {}, { get: (t, k) => (k === "connect" ? (x) => x : k === "getChannelData" ? () => new Float32Array(8) : t[k] ?? (t[k] = ["gain", "frequency", "Q", "pan", "threshold"].includes(k) ? { value: 0, setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} } : () => {})), set: (t, k, v) => ((t[k] = v), true) });
class Ctx { constructor() { this.state = Ctx.first; this.currentTime = 0; this.sampleRate = 100; this.resumed = 0; this.ok = true; this.destination = {}; all.push(this); return new Proxy(this, { get: (t, k) => (k in t ? t[k] : node), set: (t, k, v) => ((t[k] = v), true) }); }
  resume() { this.resumed++; if (this.ok) this.state = "running"; return Promise.resolve(); } suspend() { this.state = "suspended"; return Promise.resolve(); } close() { this.state = "closed"; return Promise.resolve(); } decodeAudioData() { return Promise.reject(new Error("x")); } }
Ctx.first = "suspended"; const on = {}; Object.assign(globalThis, { window: globalThis, AudioContext: Ctx, addEventListener() {}, localStorage: {}, document: { hidden: false, addEventListener: (k, f) => (on[k] = f) }, fetch: () => Promise.reject(new Error("x")) }); Object.defineProperty(performance, "now", { value: () => clock });
const { amb } = await import("./amb.js"), wait = (ms) => new Promise((r) => setTimeout(r, ms)), last = () => all.at(-1);
amb.scene("street", true, null); assert.equal(all.length, 0, "触れる前は、作らない");
amb.wake(); assert.equal(last().state, "running"); assert.equal(amb.now, "street");
last().state = "interrupted"; amb.wake(true); assert.equal(last().state, "running", "iPhoneで中断されたあと、触れたら鳴る"); assert.equal(all.length, 1);
document.hidden = true; on.visibilitychange(); assert.equal(last().state, "suspended"); amb.wake(true); assert.equal(last().state, "suspended", "見えていない間は鳴らさない"); document.hidden = false; on.visibilitychange(); assert.equal(last().state, "running", "戻ったら鳴る");
clock = 1000; last().currentTime = 5; amb.wake(); clock = 4000; last().currentTime = 8; amb.wake(); assert.equal(all.length, 1, "進んでいるなら、作り直さない");
clock = 9000; amb.wake(); assert.equal(all.length, 2, "鳴っていると言いながら時計が止まっていたら、作り直す"); assert.equal(all[0].state, "closed"); assert.equal(last().state, "running");
last().ok = false; last().state = "interrupted"; amb.wake(true); await wait(760); amb.wake(true); assert.equal(all.length, 3, "鳴らし直せなければ、つぎに触れたときに作り直す"); assert.equal(last().state, "running");
amb.on = false; last().state = "suspended"; amb.wake(true); assert.equal(last().state, "suspended", "音を消した人には、鳴らさない");
{ const { setConf } = await import("./config.js"); amb.on = true; amb.wake(true); const set = []; amb.kit.gain.setTargetAtTime = (v) => set.push(v); try { setConf({ se: 0 }); } catch { /* 画面のない所で動かしている */ } amb.tune(); assert.equal(set.at(-1), 0, "設定の「効果音」を「なし」にしたら、物語の効果音も鳴らない"); }
console.log("amb: ok"); process.exit(0);
