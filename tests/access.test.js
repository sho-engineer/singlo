// node tests/access.test.js: ゲスト・ログイン・プランの受入テスト（画面を通さず API を直接たたいて、制限を回避できないことを確かめる）
import assert from "node:assert/strict";
import express from "express";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "singlo-access-"));
process.env.ADMIN_USERS = "boss";
const { auth } = await import("../auth.js");
const { platform } = await import("../server/platform.js");
const { songs } = await import("../music.js");
const { ALGOS, CURRENT } = await import("../algos.js");
const { GUEST_DEFAULTS, MODES, NORMAL, FEATURES } = await import("../accessdefs.js");

const db = new DatabaseSync(":memory:");
const app = express();
app.set("trust proxy", "loopback");
let P;
auth(app, db, { onRemove: (id) => P.social.deleteUser(id) });
P = platform(app, db);
const server = app.listen(0);
const base = "http://localhost:" + server.address().port;
const jar = {};
async function call(who, method, path, body, headers = {}) {
  const h = { "Sec-Fetch-Site": "same-origin", ...headers };
  if (jar[who]) h.cookie = jar[who];
  if (body !== undefined && !Buffer.isBuffer(body)) {
    h["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const r = await fetch(base + path, { method, headers: h, body });
  const set = r.headers.get("set-cookie");
  if (set) jar[who] = set.split(";")[0];
  const text = await r.text();
  let json = text;
  try {
    json = JSON.parse(text);
  } catch {}
  return { status: r.status, json };
}
const v1 = (who, m, path, body, h) => call(who, m, "/api/v1" + path, body, h);
const ok = async (p) => {
  const r = await p;
  assert.equal(r.status, 200, JSON.stringify(r.json));
  return r.json;
};
const denied = async (p, status, need) => {
  const r = await p;
  assert.equal(r.status, status, JSON.stringify(r.json));
  assert.equal(r.json.need, need);
};
const chart = (who, id, mode = NORMAL, extra = "") => v1(who, "GET", `/songs/${id}/chart?mode=${encodeURIComponent(mode)}${extra}`);
async function sing(who, sid = 0, { mode, ratio = 0.8, profile, run } = {}) {
  run ||= (await ok(v1(who, "POST", "/runs", { song_key: "s:" + sid, algo: CURRENT, mode }))).run;
  const seconds = (songs[sid].end * 60) / songs[sid].bpm;
  db.prepare("UPDATE runs SET started = ? WHERE token = ?").run(Date.now() - (seconds + 5) * 1000, run);
  const items = ALGOS[CURRENT].max.map((m) => +(m * ratio).toFixed(3));
  return v1(who, "POST", "/scores", {
    id: "sc-" + Math.random().toString(36).slice(2, 12),
    run, song_key: "s:" + sid, algo: CURRENT, items, bonus: 0,
    total: +items.reduce((a, b) => a + b, 0).toFixed(3),
    duration: seconds, voiced: Math.min(25, seconds * 0.8), key_shift: 0, speed: 1, mode: "normal", visibility: "public", profile,
  });
}
const signup = (n) => ok(call(n, "POST", "/api/auth/signup", { name: n, password: "password123" }));
async function subscribe(who, plan) {
  const { session } = await ok(v1(who, "POST", "/billing/checkout", { plan }));
  await ok(v1(who, "POST", "/billing/test/complete", { session }));
}
const wav = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(400)]);
const upload = (who) => v1(who, "POST", "/media", wav, { "Content-Type": "audio/wav", "X-Song": "s:0" });

try {
  // ---- 1. ゲストは各カテゴリ・各モードの指定曲（最大3曲）を、何度でも歌える ----
  await ok(v1("g", "POST", "/guest"));
  const own = Object.entries(GUEST_DEFAULTS.categories).filter(([k]) => !k.startsWith("YouTube"));
  for (const [name, list] of own) {
    assert(list.length >= 1 && list.length <= 3, name);
    for (const key of list) {
      const c = await ok(chart("g", key.slice(2)));
      assert.equal(c.notes.length, songs[+key.slice(2)].notes.length);
    }
  }
  for (const m of MODES) {
    assert.equal(GUEST_DEFAULTS.modes[m].length, 3, m);
    for (const key of GUEST_DEFAULTS.modes[m]) await ok(chart("g", key.slice(2), m));
    await ok(v1("g", "POST", "/runs", { song_key: GUEST_DEFAULTS.modes[m][0], algo: CURRENT, mode: m }));
    // そのモードで指定されていない曲は不可（別のモードの指定曲でも）
    const other = songs.find((s) => !GUEST_DEFAULTS.modes[m].includes("s:" + s.id));
    await denied(chart("g", other.id, m), 401, "login");
  }
  const s1 = await sing("g");
  assert.equal(s1.status, 200, JSON.stringify(s1.json));
  assert.equal(s1.json.temporary, true);
  assert.equal((await sing("g")).status, 200); // 何度でも

  // ---- 2. 対象外の曲と機能は API からも使えない ----
  const allowed = new Set(own.flatMap(([, l]) => l));
  const blocked = songs.filter((s) => !allowed.has("s:" + s.id));
  assert(blocked.length >= 3);
  for (const who of ["g", "nobody"])
    for (const s of blocked) {
      await denied(chart(who, s.id), 401, "login");
      await denied(chart(who, s.id, "存在しないモード"), 401, "login");
      await denied(chart(who, s.id, "constructor"), 401, "login");
    }
  await denied(v1("g", "POST", "/runs", { song_key: "s:" + blocked[0].id, algo: CURRENT }), 401, "login");
  // 走行トークンなし・別の曲の走行トークンでは記録できない
  { const r = await sing("g", blocked[0].id, { run: "fake" }); assert.equal(r.status, 403, JSON.stringify(r.json)); }
  const { run } = await ok(v1("g", "POST", "/runs", { song_key: "s:0", algo: CURRENT }));
  assert.equal((await sing("g", blocked[0].id, { run })).status, 403);
  // 試聴は冒頭だけ
  const pv = await ok(v1("g", "GET", `/songs/${blocked[0].id}/chart?preview=1`));
  assert(pv.preview && pv.notes.length < songs[blocked[0].id].notes.length / 2);
  await denied(chart("g", 0, NORMAL, "&harmony=3up"), 401, "login");
  for (const [m, path, body] of [
    ["GET", "/scores/mine"], ["GET", "/game"], ["GET", "/friends"], ["GET", "/playlists"], ["GET", "/battles"], ["GET", "/family"],
    ["PUT", "/me/profile", { display: "x" }], ["PUT", "/playlists/abcdef", { name: "x" }], ["POST", "/guilds", { name: "guild" }],
    ["POST", "/battles", { score_id: "x" }], ["POST", "/duets", { part_a: "x" }], ["POST", "/jobs", { type: "export" }],
    ["POST", "/features/correct/use", {}], ["POST", "/features/__proto__/use", {}], ["PUT", "/scores/" + s1.json.score.id, { visibility: "public" }],
  ])
    await denied(v1("g", m, path, body), 401, "login");
  await denied(upload("g"), 401, "login");
  assert.equal((await call("g", "GET", "/api/auth/data")).status, 401); // クラウド保存も不可
  assert.equal((await v1("g", "GET", "/rankings?song=s:0")).json.entries.length, 0); // ゲストの点はランキングに出ない

  // ---- 3. 登録後に、同意した場合だけ採点を引き継ぐ。ログイン直後に対象外だった曲を歌える ----
  const t = await ok(v1("g", "POST", "/guest/ticket"));
  assert.equal(t.scores, 2);
  await signup("anna");
  jar.anna2 = jar.anna;
  assert.equal((await v1("anna", "POST", "/guest/claim", { ticket: t.ticket })).status, 400); // 同意の指定なし
  assert.equal((await ok(v1("anna", "POST", "/guest/claim", { ticket: t.ticket, consent: true }))).moved, 2);
  assert.equal((await v1("anna", "POST", "/guest/claim", { ticket: t.ticket, consent: true })).status, 404); // 1回だけ
  const mine = (await ok(v1("anna", "GET", "/scores/mine"))).scores;
  assert.equal(mine.length, 2);
  assert(mine.every((s) => s.visibility === "private"));
  assert((await ok(v1("anna", "GET", "/game"))).xp > 0);
  assert.equal((await v1("g", "GET", "/me")).json.me, null); // ゲストの記録は残らない
  await ok(chart("anna", blocked[0].id));
  assert.equal((await sing("anna", blocked[0].id)).status, 200);
  // 同意しない場合は移さずに消す
  await ok(v1("g2", "POST", "/guest"));
  await sing("g2");
  const t2 = await ok(v1("g2", "POST", "/guest/ticket"));
  const before = db.prepare("SELECT count(*) n FROM scores").get().n;
  assert.equal((await ok(v1("anna", "POST", "/guest/claim", { ticket: t2.ticket, consent: false }))).moved, 0);
  assert.equal(db.prepare("SELECT count(*) n FROM scores").get().n, before - 1);

  // ---- 4. プラン変更が権限に正しく反映される ----
  const expected = (plan) => Object.fromEntries(FEATURES.map((f) => [f.key, ["guest", "free", "plus", "pro", "family"].indexOf(f.from) <= ["guest", "free", "plus", "pro", "family"].indexOf(plan) ? null : f.from]));
  const features = async (who) => (await ok(v1(who, "GET", "/access"))).features;
  assert.deepEqual(await features("anna"), expected("free"));
  await denied(upload("anna"), 402, "plus");
  await denied(v1("anna", "POST", "/battles", { score_id: mine[0].id }), 402, "plus");
  await denied(chart("anna", 0, NORMAL, "&harmony=3up"), 402, "pro");
  assert.equal(mine[0].items, null); // 詳細採点の内訳は Plus から
  await subscribe("anna", "plus");
  assert.deepEqual(await features("anna"), expected("plus"));
  const rec = await ok(upload("anna"));
  assert.equal((await ok(v1("anna", "GET", "/scores/mine"))).scores[0].items.length, 6);
  await denied(v1("anna", "POST", "/features/correct/use", {}), 402, "pro");
  await subscribe("anna", "pro");
  assert.deepEqual(await features("anna"), expected("pro"));
  await ok(v1("anna", "POST", "/features/correct/use", {}));
  const h = await ok(chart("anna", 0, NORMAL, "&harmony=3up"));
  assert(h.practiceOnly && h.lead.length === h.notes.length);
  await denied(v1("anna", "GET", "/family"), 402, "family");
  // 期限切れ → Free
  db.prepare("UPDATE subscriptions SET period_end = ? WHERE provider = 'test'").run(Date.now() - 1000);
  assert.deepEqual(await features("anna"), expected("free"));
  await denied(upload("anna"), 402, "plus");
  assert.equal((await ok(v1("anna", "GET", "/media"))).media.length, 1); // 下げても自分の録音は残り、消せる
  await subscribe("anna", "pro");
  await ok(v1("anna", "POST", "/billing/cancel"));
  assert.deepEqual(await features("anna"), expected("free"));

  // ---- 5. 管理画面の設定がすぐ効く。一般の利用者は変更できない ----
  await signup("boss");
  assert.equal((await v1("anna", "PUT", "/admin/plans/free", { features: ["record"] })).status, 403);
  assert.equal((await v1("anna", "PUT", "/admin/guest-songs", {})).status, 403);
  assert.equal((await v1("anna", "GET", "/admin/access")).status, 403);
  await denied(chart("nobody", 3), 401, "login");
  await ok(v1("boss", "PUT", "/admin/guest-songs", { section: "categories", name: "定番", songs: ["s:3", "s:7"] }));
  await ok(chart("nobody", 3));
  await denied(chart("nobody", 8), 401, "login");
  for (const bad of [
    { section: "categories", name: "定番", songs: ["s:0", "s:1", "s:2", "s:3"] },
    { section: "categories", name: "日本語", songs: ["s:0"] },
    { section: "modes", name: "サビ", songs: ["s:99"] },
    { section: "modes", name: "__proto__", songs: ["s:0"] },
  ])
    assert.equal((await v1("boss", "PUT", "/admin/guest-songs", bad)).status, 400, JSON.stringify(bad));
  await ok(v1("boss", "PUT", "/admin/catalog/s:5", { plan: "plus" }));
  await denied(chart("anna", 5), 402, "plus");
  await denied(v1("anna", "POST", "/runs", { song_key: "s:5", algo: CURRENT }), 402, "plus");
  await subscribe("anna", "plus");
  await ok(chart("anna", 5));
  const plus = (await ok(v1("boss", "GET", "/admin/access"))).plans.plus;
  await ok(v1("boss", "PUT", "/admin/plans/plus", { price: 580, features: [...plus.features, "harmony"] }));
  assert.equal((await features("anna")).harmony, null);
  assert.equal((await ok(v1("anna", "GET", "/plans"))).plans.find((p) => p.id === "plus").price, 580);
  for (const [id, body] of [["free", { price: 100 }], ["plus", { price: -1 }], ["plus", { limits: { nope: 1 } }], ["plus", { features: ["admin"] }]])
    assert.equal((await v1("boss", "PUT", "/admin/plans/" + id, body)).status, 400);

  // ---- 6. ほかの利用者の録音・履歴・プロフィールに触れない ----
  await signup("eve");
  await subscribe("eve", "family");
  assert.equal((await call("eve", "GET", rec.url)).status, 404);
  assert.equal((await call("nobody", "GET", rec.url)).status, 404);
  assert.equal((await v1("eve", "PUT", "/media/" + rec.id, { visibility: "public" })).status, 404);
  assert.equal((await v1("eve", "DELETE", "/media/" + rec.id)).status, 404);
  assert.equal((await ok(v1("eve", "GET", "/media"))).media.length, 0);
  assert.equal((await ok(v1("eve", "GET", "/scores/mine"))).scores.length, 0);
  assert.equal((await v1("eve", "PUT", "/scores/" + mine[0].id, { visibility: "public" })).status, 404);
  assert.equal((await ok(v1("eve", "GET", "/users/anna"))).user.best.length, 1); // 公開した1曲だけ（引き継いだ分は非公開）

  // ---- 7. Family: 複数プロフィール・家族対戦・プロフィール別の成長 ----
  const kid = await ok(v1("eve", "POST", "/family/profiles", { name: "はる" }));
  await denied(v1("anna", "POST", "/family/profiles", { name: "x" }), 402, "family");
  const fb = await ok(v1("eve", "POST", "/family/battles", { song_key: "s:0" }));
  assert.equal((await sing("eve", 0, { ratio: 0.7 })).status, 200);
  assert.equal((await sing("eve", 0, { ratio: 0.85, profile: kid.id })).status, 200);
  assert.equal((await sing("eve", 0, { ratio: 0.9, profile: "someone" })).status, 404);
  assert.equal((await sing("anna", 0, { profile: kid.id })).status, 402);
  const [bt] = (await ok(v1("eve", "GET", "/family/battles"))).battles;
  assert.equal(bt.id, fb.id);
  assert.deepEqual(bt.standings.map((x) => [x.name, x.runs]), [["はる", 1], ["eve", 1]]);
  const growth = (await ok(v1("eve", "GET", "/family/growth"))).growth;
  assert.deepEqual(growth.map((x) => x.runs), [1, 1]);
  for (let i = 0; i < 4; i++) await ok(v1("eve", "POST", "/family/profiles", { name: "p" + i }));
  assert.equal((await v1("eve", "POST", "/family/profiles", { name: "多すぎ" })).status, 409);
  await ok(v1("eve", "POST", "/billing/cancel"));
  await denied(v1("eve", "GET", "/family/growth"), 402, "family");

  // ---- 8. 退会すると、採点・録音・プロフィールもすべて消える ----
  await ok(call("eve", "DELETE", "/api/auth/account"));
  for (const t of ["scores WHERE user", "profiles WHERE owner", "family_battles WHERE owner", "subscriptions WHERE user"])
    assert.equal(db.prepare(`SELECT count(*) n FROM ${t} NOT IN (SELECT id FROM users)`).get().n, 0, t);
  // 7日たったゲストは自動で消える
  await ok(v1("old", "POST", "/guest"));
  db.prepare("UPDATE users SET created = 0 WHERE guest = 1").run();
  assert(P.social.sweepGuests() >= 1);
  console.log("access: guest songs per category/mode, API bypass, claim with consent, plan changes, expiry, admin settings, isolation between users, family, account removal OK");
} finally {
  server.close();
}
process.exit(0);
