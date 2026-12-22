import { test } from "node:test";
import assert from "node:assert/strict";
import "./setup.ts";
import { hashPassword, login, readToken, requireAdmin, revokeAll, totpAt } from "../lib/auth.ts";
import { cost, monthUsage, release, reserve, addUsage, priceOf } from "../lib/budget.ts";
import { scanDiff, redact } from "../lib/scan.ts";
import { seal, unseal } from "../lib/secretbox.ts";
import { store } from "../lib/store.ts";
import { allowed, openPr } from "../lib/github.ts";
import { allowedHosts } from "../lib/sandbox/index.ts";
import { overCap } from "../lib/agents/registry.ts";
import { ZERO, type Task } from "../lib/types.ts";

process.env.DEVHUB_PASSWORD_HASH = await hashPassword("correct horse battery");
const good = { user: "owner", password: "correct horse battery" };
const price = { input: 1e-6, cached: 1e-7, output: 1e-5, source: "t" };
const task = (o: Partial<Task> = {}) => ({ id: "t" + Math.random().toString(36).slice(2, 14), billing: "ai-gateway", price, usage: ZERO, ...o }) as Task;

test("ログイン: 誤り・改ざん・期限・全端末の無効化", async () => {
  await assert.rejects(login({ ...good, password: "x" }, "a"), /ログインできません/);
  await assert.rejects(login({ ...good, user: "Owner" }, "a"), /ログインできません/);
  const t = await login(good, "a");
  await requireAdmin(t);
  await assert.rejects(requireAdmin(t.slice(0, -2) + "xx"));
  await assert.rejects(requireAdmin(undefined));
  const [body] = t.split(".");
  const forged = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body!, "base64url").toString()), exp: 9e15 })).toString("base64url");
  assert.equal(readToken(forged + "." + t.split(".")[1]), null);
  await revokeAll();
  await assert.rejects(requireAdmin(t), /ログインが必要/);
});
test("パスワードをそのまま登録する方法でも、正しいものだけ通る", async () => {
  const saved = process.env.DEVHUB_PASSWORD_HASH;
  delete process.env.DEVHUB_PASSWORD_HASH;
  try {
    await assert.rejects(login({ user: "owner", password: "" }, "p"), /未設定/);
    process.env.DEVHUB_PASSWORD = "short";
    await assert.rejects(login({ user: "owner", password: "short" }, "p"), /未設定/);
    process.env.DEVHUB_PASSWORD = "long enough phrase";
    await assert.rejects(login({ user: "owner", password: "long enough phrasf" }, "p"), /ログインできません/);
    await requireAdmin(await login({ user: "owner", password: "long enough phrase" }, "p"));
  } finally {
    delete process.env.DEVHUB_PASSWORD;
    process.env.DEVHUB_PASSWORD_HASH = saved;
  }
});
test("総当たりを止める", async () => {
  for (let i = 0; i < 8; i++) await assert.rejects(login({ ...good, password: "x" }, "b"), /ログインできません/);
  await assert.rejects(login(good, "b"), /試行回数/);
});
test("認証アプリの番号（RFC 6238 の例）と、使い回しの拒否", async () => {
  assert.equal(totpAt("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ", 1), "287082");
  process.env.DEVHUB_TOTP_SECRET = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  const code = totpAt(process.env.DEVHUB_TOTP_SECRET, Math.floor(Date.now() / 30000));
  await assert.rejects(login({ ...good, code: "000000" }, "c"), /ログインできません/);
  await login({ ...good, code }, "c");
  await assert.rejects(login({ ...good, code }, "c"), /ログインできません/);
  delete process.env.DEVHUB_TOTP_SECRET;
});
test("予算: 許可・単価不明・月の上限・同時実行の先取り", async () => {
  await assert.rejects(reserve(task()), /許可されていません/);
  process.env.DEVHUB_ALLOW_PAID = "1";
  await assert.rejects(reserve(task({ price: null })), /単価が分からない/);
  process.env.DEVHUB_MONTH_USD = "2.5";
  const a = task(), b = task(), c = task();
  await reserve(a);
  await reserve(b);
  await assert.rejects(reserve(c), /予算の上限/);
  await release(a.id);
  await release(b.id);
  await addUsage(2, 0.1);
  await assert.rejects(reserve(c), /予算の上限/);
  assert.equal((await monthUsage()).model, 2);
  await assert.rejects(reserve(task({ usage: { ...ZERO, modelUsd: 4.9 } })), /予算の上限/);
  await reserve(task({ billing: "test" }));
});
test("費用の計算と、1回の上限", async () => {
  assert.ok(Math.abs(cost(price, { input: 1000, cached: 400, output: 100 }) - 0.00164) < 1e-9);
  const step = { usage: { inputTokens: 1000, outputTokens: 100, inputTokenDetails: { cacheReadTokens: 400 } }, runtimeContext: { priceIn: 1e-6, priceCached: 1e-7, priceOut: 1e-5, turnCap: 0.003 } };
  assert.equal(overCap([step]), false);
  assert.equal(overCap([step, step]), true);
  process.env.DEVHUB_PRICES = '{"m":{"input":1,"output":10}}';
  assert.deepEqual(await priceOf("m", "api-key"), { input: 1e-6, cached: 1e-6, output: 1e-5, source: "設定値" });
  assert.equal(await priceOf("m", "chatgpt"), null);
});
test("許可していないリポジトリ・危険なブランチ名・通信先", async () => {
  assert.throws(() => allowed("other/repo"), /許可されていません/);
  process.env.DEVHUB_GITHUB_TOKEN = "x";
  await assert.rejects(openPr({ repo: "me/demo", base: "main", baseSha: "", branch: "main", title: "", body: "", files: [] }), /名前が不正/);
  assert.ok(!allowedHosts("chatgpt").includes("api.openai.com"));
  assert.ok(!allowedHosts("ai-gateway").includes("api.github.com"));
});
test("鍵の検出・伏せ字・暗号化", () => {
  const k = "ghp_" + "Z".repeat(36);
  assert.equal(scanDiff(`+++ b/a.txt\n+x ${k}\n-${k}`).length, 1);
  assert.ok(!redact(k).includes("Z"));
  assert.equal(unseal(seal("秘密")), "秘密");
});
test("保存先: 期限と排他", async () => {
  const s = store();
  assert.equal(await s.add("x", 1, 60), true);
  assert.equal(await s.add("x", 1, 60), false);
  await s.set("y", 1, 0.001);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(await s.get("y"), null);
  assert.equal(await s.add("y", 2, 60), true);
});
