// 引き継ぎ: だまって上書きしない・ほかの人の続きを混ぜない・声を預けない
import assert from "node:assert/strict";
import { readFileSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { authHandler } from "../authcore.js";
import { sqliteStore } from "../auth.js";
const handle = authHandler(sqliteStore(new DatabaseSync(":memory:")));
globalThis.document = { visibilityState: "visible", addEventListener() {}, removeEventListener() {} };
// ふたつの端末: 保存とクッキーは別々
let on; const device = () => ({ ls: {}, cookie: "", down: false });
globalThis.localStorage = new Proxy({}, { get: (_, k) => (k === "removeItem" ? (x) => delete on.ls[x] : on.ls[k]), set: (_, k, v) => ((on.ls[k] = String(v)), true) });
const sent = [];
globalThis.fetch = async (url, o = {}) => { if (on.down) throw Error("offline"); if (o.body) sent.push(o.body); const r = await handle({ method: o.method || "GET", path: url.replace("/api/auth/", ""), headers: { cookie: on.cookie, "sec-fetch-site": "same-origin" }, ip: "1", body: o.body ? JSON.parse(o.body) : undefined }); if (r.cookie) on.cookie = r.cookie.split(";")[0]; const s = r.status || 200; return { ok: s < 300, status: s, json: async () => JSON.parse(JSON.stringify(r.json ?? null)) }; };
const { cloud, KEYS, blank, about, sumOf } = await import("./cloud.js"), Cloud = cloud.constructor;
const boot = async (d) => { on = d; const c = new Cloud(); c.took = 0; await c.start(() => c.took++); c.rest(); return c; }, save = (o) => JSON.stringify({ v: 4, name: "ソラ", hero: "hero_m", at: 0, best: 0, xp: 0, ...o }), game = () => JSON.parse(on.ls.rpg);
const A = device(), B = device();
// はじめて使う: この端末の続きを預ける
A.ls.rpg = save({ at: 9, best: 9, xp: 300 }); A.ls.rpgSongs = '[{"id":"s1"}]'; A.ls.rpgConf = '{"air":0}';
let a = await boot(A); assert.equal(a.state, "out"); assert.equal(await a.enter("signup", { name: "tester", password: "password1" }), null); a.rest(); assert(a.state === "on" && a.saved && a.took === 0);
// 新しい端末: 何も進めていなければ、聞かずに受けとる。端末の設定は変えない
let b = await boot(B); assert.match(await b.enter("login", { name: "tester", password: "ちがうパスワード" }), /違います/); assert.equal(await b.enter("login", { name: "tester", password: "password1" }), null); b.rest();
assert(b.took === 1 && game().at === 9 && on.ls.rpgSongs === '[{"id":"s1"}]' && !on.ls.rpgConf);
// B で進めて預ける → A は、次に開いたときに受けとる
B.ls.rpg = save({ at: 12, best: 12, xp: 500 }); await b.push(); a = await boot(A); assert(a.took === 1 && game().at === 12);
// 両方で進めた: だまって上書きせず、えらんでもらう
on = B; B.ls.rpg = save({ at: 14, best: 14 }); await b.push(); on = A; A.ls.rpg = save({ at: 13, best: 13 }); await a.push(); assert.equal(a.state, "clash"); assert.equal(JSON.parse(a.theirs.d.rpg).at, 14); assert.equal(game().at, 13, "えらぶまで、どちらも消えない");
await a.push(); assert.equal(a.state, "clash"); await a.choose(true); a.rest(); assert.equal(a.state, "on");
b = await boot(B); assert(b.took === 1 && game().at === 13, "えらんだほうに、そろう");
on = A; A.ls.rpg = save({ at: 15, best: 15 }); await a.push(); on = B; B.ls.rpg = save({ at: 16, best: 16 }); await b.push(); assert.equal(b.state, "clash"); await b.choose(false); b.rest(); assert(game().at === 15 && b.took === 2);
// 歩いた場所だけでは保存しない。通信できない間は、つながってから
{ const n = sent.length; B.ls.rpg = JSON.stringify({ ...game(), x: 777 }); await b.push(); assert.equal(sent.length, n); on.down = true; B.ls.rpg = save({ at: 17, best: 17 }); await b.push(); assert(b.offline && game().at === 17); on.down = false; await b.push(); assert(!b.offline); }
// ログアウト: 残すか消すかを、えらべる。別の人が入っても、混ざらない
await b.leave(true); assert(b.state === "out" && !on.ls.rpg && !on.ls.rpgSongs); B.ls.rpg = save({ at: 3, best: 3, name: "べつの人" }); assert.equal(await b.enter("signup", { name: "another", password: "password2" }), null); b.rest(); await b.leave(false); assert.equal(game().at, 3);
assert.equal(await b.enter("login", { name: "tester", password: "password1" }), null); b.rest(); assert(b.state === "clash" && game().name === "べつの人", "ほかの人の続きは、だまって混ぜない");
// SINGLO側の保存と、互いに消し合わない
on = A; await fetch("/api/auth/data", { method: "PUT", body: '{"fav":"[]"}' }); let r = await (await fetch("/api/auth/game")).json(); assert.equal(JSON.parse(r.game.d.rpg).at, 17); assert.deepEqual(await (await fetch("/api/auth/data")).json(), { data: { fav: "[]" } });
// 応援コード: 買った端末から預け、ほかの端末で受けとる。どちらの続きをえらんでも、なくならない
{ const C = device(), D = device(), one = '{"code":"AAAA-AAAA-AAA1","level":1}', two = '{"code":"BBBB-BBBB-BBB2","level":2}'; on = C; C.ls.rpg = save({ at: 5, best: 5 }); let c = await boot(C); await c.enter("signup", { name: "buyer", password: "password3" }); c.rest(); C.ls.rpgShop = two; await c.push();
  let d = await boot(D); D.ls.rpgShop = one; await d.enter("login", { name: "buyer", password: "password3" }); d.rest(); assert(D.ls.rpgShop === two && game().at === 5, "段の高いほうが残る"); D.ls.rpgShop = '{"code":"BBBB-BBBB-BBB2","level":2,"name":"x"}'; const n = sent.length; await d.push(); assert.equal(sent.length, n, "名前だけの変化では、預けなおさない");
  await d.leave(true); assert(!D.ls.rpgShop); D.ls.rpg = save({ at: 8, best: 8 }); await d.enter("login", { name: "buyer", password: "password3" }); assert.equal(d.state, "clash"); await d.choose(true); d.rest(); assert(D.ls.rpgShop === two && game().at === 8, "この端末の続きをえらんでも、買ったものは残る");
  const E = device(); on = E; const e = await boot(E); await e.enter("signup", { name: "later", password: "password4" }); e.rest(); on = E; E.ls.rpg = save({ at: 2, best: 2 }); await e.push(); const F = device(); F.ls.rpgShop = one; const f = await boot(F); await f.enter("login", { name: "later", password: "password4" }); f.rest(); assert(F.ls.rpgShop === one && game().at === 2); await f.push(); assert.equal((await (await fetch("/api/auth/game")).json()).game.d.rpgShop, one, "この端末だけのコードも、預ける"); on = A; }
// 預かるのは、決めたものだけ
for (const body of [{ d: { rpg: "{}", voice: "{}" }, rev: 9 }, { d: { rpg: "こわれた" }, rev: 9 }, { d: { rpg: 1 }, rev: 9 }, { d: {}, rev: 9 }, { d: { rpg: "{}" } }, { d: { rpg: "{}" }, rev: -1 }, { d: [], rev: 0 }]) assert.equal((await fetch("/api/auth/game", { method: "PUT", body: JSON.stringify(body) })).status, 400, JSON.stringify(body));
{ const c = on.cookie; on.cookie = ""; assert.equal((await fetch("/api/auth/game")).status, 401); assert.equal((await fetch("/api/auth/game", { method: "PUT", body: '{"d":{"rpg":"{}"},"rev":0}' })).status, 401); on.cookie = c; }
assert(await a.erase()); assert.equal(a.state, "out"); assert.equal(game().at, 15, "アカウントを消しても、この端末の続きは残る"); assert.match(await a.enter("login", { name: "tester", password: "password1" }), /違います/);
assert.deepEqual(KEYS, ["rpg", "rpgSongs", "rpgKeys", "rpgSlots", "rpgShop"]); assert.notEqual(sumOf({ rpg: "{}" }), sumOf({ rpg: "{}", rpgSlots: "[1]" })); assert(blank({}) && blank({ rpg: "{}" }) && !blank({ rpg: '{"best":2}' }) && !blank({ rpgSongs: "[1]" })); assert.notEqual(sumOf({ rpg: "{}" }), sumOf({ rpg: "{}", rpgSongs: "[]" })); assert.match(about({ rpg: save({ at: 9, best: 9 }) }).where, /第1話/); assert.equal(about({ rpg: "x" }), null);
assert(!sent.some((x) => /blob|audio|base64/.test(x)));
console.log("cloud: ok");
