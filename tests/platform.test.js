// node tests/platform.test.js: /api/v1 の結合テスト（実際のサーバー処理を一時 DB で動かす）
import assert from "node:assert/strict";
import express from "express";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHmac } from "node:crypto";
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "singlo-"));
process.env.ADMIN_USERS = "alice";
const { auth } = await import("../auth.js");
const { platform } = await import("../server/platform.js");
const { songs } = await import("../music.js");
const { ALGOS, CURRENT } = await import("../algos.js");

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
  let payload = body;
  if (body !== undefined && !Buffer.isBuffer(body) && typeof body !== "string") {
    h["Content-Type"] = "application/json";
    payload = JSON.stringify(body);
  }
  const r = await fetch(base + path, { method, headers: h, body: payload });
  const set = r.headers.get("set-cookie");
  if (set) jar[who] = set.split(";")[0];
  const text = await r.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: r.status, json, headers: r.headers };
}
const ok = async (p, status = 200) => {
  const r = await p;
  assert.equal(r.status, status, JSON.stringify(r.json));
  return r.json;
};
const v1 = (who, m, path, body, h) => call(who, m, "/api/v1" + path, body, h);

// 1曲分の採点を「実際に歌った時間が経った」状態で送る（走行トークンの開始時刻だけ過去にずらす）
const kira = songs[0],
  seconds = (kira.end * 60) / kira.bpm;
async function sing(who, total, opts = {}) {
  const { run } = await ok(v1(who, "POST", "/runs", { song_key: opts.song || "s:0", algo: CURRENT }));
  if (!opts.fast) db.prepare("UPDATE runs SET started = ? WHERE token = ?").run(Date.now() - (seconds + 5) * 1000, run);
  const max = ALGOS[CURRENT].max;
  const k = total / 100;
  const items = max.map((m) => +(m * k).toFixed(3));
  const sum = items.reduce((s, x) => s + x, 0);
  const body = {
    id: "score-" + who + "-" + Math.random().toString(36).slice(2, 10),
    run,
    song_key: opts.song || "s:0",
    algo: CURRENT,
    items,
    bonus: 0,
    total: +sum.toFixed(3),
    duration: seconds,
    voiced: 25,
    key_shift: opts.key || 0,
    speed: 1,
    mode: "normal",
    visibility: opts.visibility || "public",
  };
  return { body, res: await v1(who, "POST", "/scores", body) };
}

try {
  // --- アカウント・ゲスト・同意 ---
  for (const n of ["alice", "bob", "carol"])
    await ok(call(n, "POST", "/api/auth/signup", { name: n, password: "password123" }));
  db.prepare("UPDATE users SET role = 'admin' WHERE name = 'alice'").run();
  let me = (await ok(v1("bob", "GET", "/me"))).me;
  assert.equal(me.name, "bob");
  assert.equal(me.needsConsent, true);
  const legal = await ok(v1("bob", "GET", "/legal"));
  await ok(v1("bob", "POST", "/me/consent", legal));
  assert.equal((await ok(v1("bob", "GET", "/me"))).me.needsConsent, false);
  const g = await ok(v1("guest", "POST", "/guest"));
  assert.match(g.user.name, /^guest-/);
  assert.equal((await v1("guest", "POST", "/media", Buffer.alloc(200), { "Content-Type": "audio/wav", "X-Song": "s:0" })).status, 401);
  await ok(call("guest", "POST", "/api/auth/signup", { name: "dave", password: "password123" }));
  assert.equal((await ok(v1("guest", "GET", "/me"))).me.guest, false);
  // 対戦・録音・デュエットは Plus（テスト決済で契約）。プランごとの細かい確認は access.test.js
  for (const n of ["alice", "bob", "carol"]) {
    const { session } = await ok(v1(n, "POST", "/billing/checkout", { plan: "plus" }));
    await ok(v1(n, "POST", "/billing/test/complete", { session }));
  }
  assert.equal((await v1("bob", "PUT", "/me/profile", { display: "x" }, { "Sec-Fetch-Site": "cross-site" })).status, 403);

  // --- プロフィール ---
  await ok(v1("bob", "PUT", "/me/profile", { display: "ボブ", country: "US", avatar: { hair: "bun", color: "#45f0c2", evil: 1 }, bio: "hi" }));
  await ok(v1("alice", "PUT", "/me/profile", { country: "JP" }));
  await ok(v1("carol", "PUT", "/me/profile", { country: "JP" }));
  const prof = (await ok(v1("alice", "GET", "/users/bob"))).user;
  assert.equal(prof.display, "ボブ");
  assert.equal(prof.avatar.hair, "bun");
  assert.equal(prof.avatar.evil, undefined);

  // --- フレンド・ブロック ---
  const code = (await ok(v1("bob", "GET", "/friends"))).code;
  await ok(v1("alice", "POST", "/friends/request", { code }));
  assert.equal((await ok(v1("bob", "GET", "/friends"))).incoming[0].name, "alice");
  await ok(v1("bob", "POST", "/friends/accept", { name: "alice" }));
  assert.equal((await ok(v1("alice", "GET", "/friends"))).friends[0].name, "bob");
  await ok(v1("carol", "POST", "/blocks", { name: "bob" }));
  assert.equal((await v1("bob", "POST", "/friends/request", { name: "carol" })).status, 404);
  assert.equal((await v1("carol", "GET", "/users/bob")).status, 404);

  // --- 採点・不正対策 ---
  const a1 = await sing("alice", 88);
  assert.equal(a1.res.status, 200, JSON.stringify(a1.res.json));
  assert.equal(a1.res.json.score.flagged, false);
  assert(a1.res.json.progress.xp > 0);
  const again = await ok(v1("alice", "POST", "/scores", a1.body)); // 再送
  assert.equal(again.duplicate, true);
  const b1 = await sing("bob", 92);
  assert.equal(b1.res.json.score.flagged, false);
  const c1 = await sing("carol", 95);
  const fast = await sing("carol", 99, { fast: true });
  assert.equal(fast.res.json.score.flagged, true);
  assert.equal(fast.res.json.score.flag_reason, "finished faster than the song");
  const bad = await sing("bob", 80);
  const tamper = { ...bad.body, id: bad.body.id + "x", total: 100 };
  assert.equal((await v1("bob", "POST", "/scores", tamper)).status, 400);
  const over = { ...bad.body, id: bad.body.id + "y", items: [41, 15, 15, 15, 10, 5], total: 101 };
  assert.equal((await v1("bob", "POST", "/scores", over)).status, 400);
  const replay = { ...bad.body, id: bad.body.id + "z" };
  assert.equal((await v1("bob", "POST", "/scores", replay)).status, 409);

  // --- ランキング ---
  let world = (await ok(v1("alice", "GET", "/rankings?song=s:0&period=week"))).entries;
  assert.deepEqual(world.map((e) => e.user.name), ["carol", "bob", "alice"]); // 不正疑いの 99 点は入らない
  const forCarol = (await ok(v1("carol", "GET", "/rankings?song=s:0"))).entries;
  assert(!forCarol.some((e) => e.user.name === "bob")); // ブロック相手は見えない
  const jp = (await ok(v1("alice", "GET", "/rankings?song=s:0&scope=country&country=JP"))).entries;
  assert.deepEqual(jp.map((e) => e.user.name), ["carol", "alice"]);
  const fr = (await ok(v1("alice", "GET", "/rankings?song=s:0&scope=friends"))).entries;
  assert.deepEqual(fr.map((e) => e.user.name), ["bob", "alice"]);
  assert.equal((await ok(v1("alice", "GET", "/rankings?period=month"))).entries.length, 3);

  // --- ゲーム進行（実測の採点から）---
  let gs = await ok(v1("alice", "GET", "/game"));
  assert(gs.xp > 0 && gs.level >= 1);
  assert(gs.stats.pitch > 0.8);
  assert.equal(gs.missions.find((m) => m.code === "sing2").progress, 1);
  assert.equal(gs.missions.find((m) => m.code === "pitch80").done, true); // 88点 → 音程 88% ≥ 80%
  assert(gs.achievements.some((a) => a.code === "first"));
  assert.equal((await v1("alice", "POST", "/game/outfit", { item: "jacket-navy" })).status, 402);
  await ok(v1("alice", "POST", "/game/outfit", { item: "cap-mint" }));

  // --- 非同期対戦 ---
  const battle = await ok(v1("alice", "POST", "/battles", { score_id: a1.body.id, opponent: "bob" }));
  assert.equal((await v1("bob", "POST", "/battles/" + battle.id + "/answer", { score_id: b1.body.id })).status, 400); // 挑戦状より前の歌は不可
  const b2 = await sing("bob", 90);
  const done = await ok(v1("bob", "POST", "/battles/" + battle.id + "/answer", { score_id: b2.body.id }));
  assert.equal(done.winner, "bob");
  const keyed = await sing("bob", 70, { key: 2 });
  const battle2 = await ok(v1("alice", "POST", "/battles", { score_id: a1.body.id }));
  assert.equal((await v1("bob", "POST", "/battles/" + battle2.id + "/answer", { score_id: keyed.body.id })).status, 400); // キー違い

  // --- 大会・国別対抗 ---
  await ok(v1("alice", "POST", "/admin/tournaments", { title: "冬のカップ", song_key: "s:0", starts: Date.now() - 3600e3, ends: Date.now() + 3600e3 }));
  assert.equal((await v1("bob", "POST", "/admin/tournaments", { song_key: "s:0" })).status, 403);
  const tour = (await ok(v1("bob", "GET", "/tournaments"))).tournaments[0];
  assert.equal(tour.status, "live");
  assert.equal(tour.players[0].user.name, "carol");
  assert.deepEqual(tour.countries.map((x) => [x.country, x.players]), [["US", 1], ["JP", 2]]); // 国別は上位5人の平均

  // --- 録音・デュエット・公開範囲 ---
  const wav = (() => {
    const rate = 8000,
      n = rate * 2,
      b = Buffer.alloc(44 + n * 2);
    b.write("RIFF", 0);
    b.writeUInt32LE(36 + n * 2, 4);
    b.write("WAVEfmt ", 8);
    b.writeUInt32LE(16, 16);
    b.writeUInt16LE(1, 20);
    b.writeUInt16LE(1, 22);
    b.writeUInt32LE(rate, 24);
    b.writeUInt32LE(rate * 2, 28);
    b.writeUInt16LE(2, 32);
    b.writeUInt16LE(16, 34);
    b.write("data", 36);
    b.writeUInt32LE(n * 2, 40);
    for (let i = 0; i < n; i++) b.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 220 * i) / rate) * 12000), 44 + i * 2);
    return b;
  })();
  const up = (who, extra = {}) => v1(who, "POST", "/media", wav, { "Content-Type": "audio/wav", "X-Song": "s:0", ...extra });
  const ma = await ok(up("alice", { "X-Kind": "duet" }));
  assert.equal(ma.processed, false);
  const mp = await ok(up("alice", { "X-Processed": "1", "X-Source": "reverb" }));
  assert.equal(mp.processed, true);
  assert.equal((await call("bob", "GET", ma.url)).status, 404); // 非公開
  const duet = await ok(v1("alice", "POST", "/duets", { part_a: ma.id }));
  assert.equal((await call("bob", "GET", duet.a.part.url)).status, 200); // デュエットのリンク経由なら聴ける
  assert.equal((await v1("carol", "GET", "/duets/" + duet.token)).status, 200);
  const mb = await ok(up("bob"));
  const joined = await ok(v1("bob", "POST", "/duets/" + duet.token + "/join", { part_b: mb.id }));
  assert.equal(joined.complete, true);
  assert.equal((await v1("carol", "POST", "/duets/" + duet.token + "/join", { part_b: mb.id })).status, 400);
  await ok(up("alice"));
  await ok(v1("alice", "PUT", "/admin/plans/plus", { limits: { uploadsPerDay: 3 } }));
  assert.equal((await up("alice")).status, 402); // 管理画面で決めた1日の上限
  await ok(v1("alice", "PUT", "/media/" + mp.id, { visibility: "unlisted" }));
  const shared = (await ok(v1("alice", "GET", "/media"))).media.find((m) => m.id === mp.id);
  assert.equal((await call("carol", "GET", shared.url)).status, 200);
  assert.equal((await call("carol", "GET", "/api/v1/media/" + mp.id + "/audio")).status, 404);

  // --- 非同期ジョブ（進捗・自動再試行・手動再試行・結果）---
  const wait = async (who, jid) => {
    for (let i = 0; i < 100; i++) {
      const j = await ok(v1(who, "GET", "/jobs/" + jid));
      if (["done", "failed"].includes(j.status)) return j;
      await new Promise((r) => setTimeout(r, 50));
    }
    throw Error("job timeout");
  };
  let j = await ok(v1("bob", "POST", "/jobs", { type: "selftest", input: { failTimes: 1 } }));
  j = await wait("bob", j.id);
  assert.equal(j.status, "done");
  assert.equal(j.attempts, 2);
  j = await ok(v1("bob", "POST", "/jobs", { type: "selftest", input: { failTimes: 9 } }));
  j = await wait("bob", j.id);
  assert.equal(j.status, "failed");
  assert.match(j.error, /意図的/);
  const retried = await ok(v1("bob", "POST", "/jobs/" + j.id + "/retry"));
  assert.equal(retried.status, "queued");
  j = await ok(v1("bob", "POST", "/jobs", { type: "audio-stats", input: { media: mb.id } }));
  j = await wait("bob", j.id);
  assert.equal(j.status, "done", j.error);
  assert.equal(j.result.seconds, 2);
  assert(Math.abs(j.result.range[0] - 57) < 0.5); // 220Hz = A3 = 57
  j = await ok(v1("bob", "POST", "/jobs", { type: "export" }));
  j = await wait("bob", j.id);
  const dl = await call("bob", "GET", j.result.download);
  assert.equal(dl.status, 200);
  assert.equal(dl.json.user.name, "bob");
  assert.equal((await call("carol", "GET", j.result.download)).status, 404);

  // --- 通報とモデレーション ---
  const rep = await ok(v1("carol", "POST", "/reports", { target_type: "score", target_id: c1.body.id, reason: "テスト通報" }));
  assert.equal((await v1("bob", "GET", "/admin/reports")).status, 403);
  await ok(v1("alice", "POST", "/admin/reports/" + rep.id + "/resolve", { action: "hide" }));
  world = (await ok(v1("alice", "GET", "/rankings?song=s:0"))).entries;
  assert.equal(world[0].user.name, "bob");
  const flagged = (await ok(v1("alice", "GET", "/admin/scores"))).scores;
  assert(flagged.some((s) => s.id === fast.body.id));

  // --- 楽曲の権利: 停止した曲は配信・採点できない ---
  await ok(v1("alice", "PUT", "/admin/catalog/s:1", { status: "suspended" }));
  const cat = (await ok(v1("bob", "GET", "/api-should-404".replace("/api-should-404", "/catalog")))).songs;
  assert.equal(cat.find((s) => s.key === "s:1").playable, false);
  assert.equal(cat.find((s) => s.key === "s:0").playable, true);
  assert.equal((await v1("bob", "POST", "/runs", { song_key: "s:1" })).status, 403);
  await ok(v1("alice", "PUT", "/admin/catalog/s:2", { regions: ["US"] }));
  assert.equal((await ok(v1("carol", "GET", "/catalog"))).songs.find((s) => s.key === "s:2").playable, false); // JP
  assert.equal((await ok(v1("bob", "GET", "/catalog"))).songs.find((s) => s.key === "s:2").playable, true); // US
  await ok(v1("alice", "PUT", "/admin/catalog/s:3", { valid_to: Date.now() - 1000 }));
  assert.equal((await ok(v1("bob", "GET", "/catalog"))).songs.find((s) => s.key === "s:3").playable, false);

  // --- プランと決済（テスト決済のみ・実課金なし）---
  let plans = await ok(v1("bob", "GET", "/plans"));
  assert.equal(plans.provider.id, "test");
  assert.equal(plans.stripe.connected, false);
  const co = await ok(v1("bob", "POST", "/billing/checkout", { plan: "plus" }));
  assert.equal(co.test, true);
  await ok(v1("bob", "POST", "/billing/test/complete", { session: co.session }));
  plans = await ok(v1("bob", "GET", "/plans"));
  assert.equal(plans.current.id, "plus");
  assert.equal(plans.subscription.test, 1);
  const evt = JSON.stringify({ id: "evt_1", type: "subscription.activated", user: 3, plan: "pro" });
  const sig = createHmac("sha256", "singlo-test-webhook").update(evt).digest("hex");
  await ok(call("x", "POST", "/api/v1/billing/webhook/test", evt, { "X-Singlo-Signature": sig, "Content-Type": "application/json", "Sec-Fetch-Site": "cross-site" }));
  const dup = await ok(call("x", "POST", "/api/v1/billing/webhook/test", evt, { "X-Singlo-Signature": sig, "Content-Type": "application/json" }));
  assert.equal(dup.duplicate, true);
  assert.equal((await call("x", "POST", "/api/v1/billing/webhook/test", evt, { "X-Singlo-Signature": "00", "Content-Type": "application/json" })).status, 400);
  // 本番環境ではテスト決済は既定で無効（ALLOW_TEST_PAYMENTS=1 のときだけ）
  {
    const { testPaymentsAllowed } = await import("../server/env.js");
    assert.equal(testPaymentsAllowed(), true);
  }
  process.env.PAYMENT_PROVIDER = "stripe";
  assert.equal((await v1("alice", "POST", "/billing/checkout", { plan: "pro" })).status, 503);
  delete process.env.PAYMENT_PROVIDER;
  await ok(v1("bob", "POST", "/billing/cancel"));
  assert.equal((await ok(v1("bob", "GET", "/plans"))).current.id, "free");

  // --- 管理: KPI・原価・監査・バックアップ ---
  const ov = await ok(v1("alice", "GET", "/admin/overview"));
  assert.equal(ov.kpi.users, 5); // 引き継ぎのないゲストは7日で消える
  assert(ov.kpi.flagged7 >= 1);
  assert.equal(ov.kpi.mrrReal, 0);
  assert(ov.costs.lines.find((l) => l.item.startsWith("保存容量")).qty > 0);
  await ok(v1("alice", "PUT", "/admin/costs", { storagePerGBMonth: 10, bogus: "x" }));
  assert.equal((await ok(v1("alice", "GET", "/admin/costs"))).unit.storagePerGBMonth, 10);
  const audit = (await ok(v1("alice", "GET", "/admin/audit"))).audit.map((a) => a.action);
  assert(audit.includes("admin.catalog") && audit.includes("score.flagged") && audit.includes("billing.subscription.activated"));
  const bk = await ok(v1("alice", "POST", "/admin/backup"));
  assert.match(bk.file, /\.sqlite$/);
  const ban = (await ok(v1("alice", "GET", "/admin/users?q=carol"))).users[0];
  await ok(v1("alice", "POST", "/admin/users/" + ban.id + "/ban", { ban: true }));
  assert.equal((await v1("carol", "GET", "/game")).status, 401);
  assert(!(await ok(v1("bob", "GET", "/rankings?song=s:0"))).entries.some((e) => e.user.name === "carol"));

  // --- ギルドとレイド ---
  const gd = await ok(v1("alice", "POST", "/guilds", { name: "ミントの森" }));
  await ok(v1("bob", "POST", "/guilds/" + gd.guild.id + "/join"));
  await sing("bob", 85);
  const raid = (await ok(v1("alice", "GET", "/guilds/mine"))).raid;
  assert(raid.damage > 0 && raid.ranking[0].name === "bob");

  // --- 書き出しと退会 ---
  const ex = await ok(v1("bob", "GET", "/me/export"));
  assert(ex.scores.length >= 3 && ex.media.length === 1);
  assert.equal((await v1("bob", "DELETE", "/me", { confirm: "wrong" })).status, 400);
  await ok(v1("bob", "DELETE", "/me", { confirm: "bob" }));
  for (const t of ["scores", "media", "friends", "game", "guild_members", "xp_log"])
    assert.equal(db.prepare(`SELECT count(*) n FROM ${t} WHERE ${t === "friends" ? "requester = 2 OR addressee" : t === "media" ? "owner" : "user"} = 2`).get().n, 0, t);
  assert.equal((await v1("bob", "GET", "/me")).json.me, null);

  // --- 監視 ---
  const h = await ok(call("x", "GET", "/api/health"));
  assert.equal(h.ok, true);
  assert.equal(h.schema, 9);
  console.log("platform API: accounts, guest, consent, profile, friends, blocks, scores + anti-cheat, rankings, game, battles, tournaments, media, duets, jobs, moderation, catalog rights, billing (test), admin, guild raid, export, delete OK");
} finally {
  server.close();
}
process.exit(0);
