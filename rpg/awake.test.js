// node rpg/awake.test.js: 歌っている間だけ、画面を消さないように頼む
import assert from "node:assert/strict";
const D = new EventTarget(); D.hidden = false; globalThis.document = D; let held = 0, asked = 0; const locks = [];
const wakeLock = { request: async (k) => { assert.equal(k, "screen"); asked++; held++; const l = new EventTarget(); let on = true; l.release = async () => { if (!on) return; on = false; held--; l.dispatchEvent(new Event("release")); }; locks.push(l); return l; } };
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { wakeLock } });
const { awake } = await import("./awake.js"), tick = () => new Promise((r) => setTimeout(r, 0));
const mic = () => { const t = new EventTarget(); t.live = true; t.stop = () => { t.live = false; }; return { t, getTracks: () => [t] }; };
const a = mic(); assert.equal(awake(a), a); await tick(); assert.equal(held, 1, "マイクを使う間は、画面を消さない");
const b = mic(); awake(b); await tick(); assert.equal(asked, 1, "二つ目は、頼み直さない"); a.t.stop(); assert.equal(a.t.live, false, "マイクは、いつもどおり止まる"); await tick(); assert.equal(held, 1); b.t.dispatchEvent(new Event("ended")); await tick(); assert.equal(held, 0, "使い終わったら、やめる"); b.t.stop(); await tick(); assert.equal(held, 0);
const c = mic(); awake(c); await tick(); D.hidden = true; await locks.at(-1).release(); await tick(); assert.equal(held, 0); D.hidden = false; D.dispatchEvent(new Event("visibilitychange")); await tick(); assert.equal(held, 1, "戻ったら、頼み直す"); c.t.stop(); await tick(); assert.equal(held, 0); D.dispatchEvent(new Event("visibilitychange")); await tick(); assert.equal(held, 0, "歌っていなければ、頼まない");
const e = mic(); awake(e); e.t.stop(); await tick(); await tick(); assert.equal(held, 0, "頼んでいる間に終わっても、残らない");
Object.defineProperty(globalThis, "navigator", { configurable: true, value: {} }); const d = mic(); awake(d); await tick(); d.t.stop(); // 頼めない端末でも、止まらない
Object.defineProperty(globalThis, "navigator", { configurable: true, value: { wakeLock: { request: async () => { throw new Error("NotAllowedError"); } } } }); const f = mic(); awake(f); await tick(); f.t.stop(); console.log("awake: ok");
