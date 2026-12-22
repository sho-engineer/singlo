// 画面と通信の通しテスト: 本番ビルド ＋ 本物の Codex app-server ＋ 偽モデル。先に npm run build が必要。
import { spawn, type ChildProcess } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import http from "node:http";
import path from "node:path";
import assert from "node:assert/strict";
import { makeRepo, ROOT } from "./setup.ts";
import { fakeModel, type Step } from "./fake-model.ts";
import { hashPassword } from "../lib/auth.ts";

const { chromium } = createRequire(import.meta.url)("playwright");
const dir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const PORT = Number(process.env.PORT || 4010);
const BASE = `http://localhost:${PORT}`;
const PW = "correct horse battery";
const SHOTS = process.env.SHOTS || "";
const log = (...a: unknown[]) => console.log("  ·", ...a);

makeRepo();
const model = await fakeModel((users, outs): Step => {
  const say = users.slice(-2).join("\n");
  if (say.includes("レビューしてください")) return outs.length ? { text: "不具合は見つかりませんでした。" } : { shell: "git diff --stat" };
  if (say.includes("ゆっくり")) return outs.length < 4 ? { shell: `sleep 1.5; echo step${outs.length} >> slow.txt` } : { text: "ゆっくり終わりました。" };
  return outs.length === 0 ? { shell: "cat add.js && node --test" } : outs.length === 1 ? { shell: "sed -i 's/a - b/a + b/' add.js && node --test" } : { text: "add.js の引き算を足し算に直しました。\n\n確認したこと: テスト1件が成功。" };
});
const github = http.createServer((req, res) => {
  req.resume();
  const send = (s: number, j: object) => res.writeHead(s, { "content-type": "application/json" }).end(JSON.stringify(j));
  if (req.method === "GET" && /\/git\/ref\//.test(req.url!)) return send(404, {});
  if (/\/git\/commits\//.test(req.url!)) return send(200, { tree: { sha: "t" } });
  if (/\/pulls$/.test(req.url!)) return send(201, { html_url: "https://github.example/pr/12", number: 12 });
  send(201, { sha: "x" });
});
await new Promise<void>((r) => github.listen(0, "127.0.0.1", r));

const env = { ...process.env, DEVHUB_PASSWORD_HASH: await hashPassword(PW), DEVHUB_FAKE_MODEL_URL: model.url, DEVHUB_GITHUB_API: `http://127.0.0.1:${(github.address() as { port: number }).port}`, DEVHUB_GITHUB_TOKEN: "t", NEXT_TELEMETRY_DISABLED: "1" };
let server: ChildProcess;
const start = async () => {
  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { cwd: dir, env, stdio: ["ignore", "ignore", "pipe"] });
  server.stderr!.on("data", (d) => /unencrypted|ExperimentalWarning/.test(String(d)) || process.stderr.write(d));
  for (let i = 0; i < 100; i++) {
    if (await fetch(BASE + "/login").then((r) => r.ok, () => false)) return;
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error("起動しません");
};
const stop = () => new Promise<void>((r) => (server.once("exit", () => r()), server.kill("SIGKILL")));

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined });
try {
  await start();
  // ---------- 1. ログインなし・ほかのアプリの Cookie では、何もできない ----------
  const paths: Array<[string, string]> = [["GET", "/api/overview"], ["GET", "/api/tasks"], ["POST", "/api/tasks"], ["GET", "/api/branches?repo=me/demo"], ["GET", "/api/tasks/abcdefghij12"], ["POST", "/api/tasks/abcdefghij12/prompt"], ["GET", "/api/tasks/abcdefghij12/stream"], ["POST", "/api/logout"]];
  for (const cookie of ["", "singlo_session=abc; sid=xyz", "__Host-devhub=eyJlcG9jaCI6MCwiZXhwIjo5OTk5OTk5OTk5OTk5fQ.xxxx"])
    for (const [method, p] of paths) {
      const r = await fetch(BASE + p, { method, headers: { cookie, origin: BASE, "content-type": "application/json" }, body: method === "POST" ? "{}" : undefined });
      assert.equal(r.status, 401, `${method} ${p} (${cookie})`);
    }
  for (const p of ["/", "/tasks/abcdefghij12", "/anything"]) {
    const r = await fetch(BASE + p, { redirect: "manual" });
    assert.equal(r.status, 307, p);
    assert.match(r.headers.get("location")!, /\/login$/);
  }
  // Next.js の内部ヘッダーで入口を飛ばせない
  assert.equal((await fetch(BASE + "/api/tasks", { headers: { "x-middleware-subrequest": "proxy:proxy:proxy:proxy:proxy" } })).status, 401);
  const lp = await fetch(BASE + "/login");
  assert.match(lp.headers.get("content-security-policy")!, /frame-ancestors 'none'/);
  assert.match(lp.headers.get("x-robots-tag")!, /noindex/);
  // 待ち行列の入口は、鍵のない呼び出しでは何も動かない
  const flow = await fetch(BASE + "/.well-known/harness-agent/v1/flow", { method: "POST", headers: { "content-type": "application/json" }, body: '{"runId":"wrun_x"}' });
  assert.ok(flow.status >= 400, "flow " + flow.status);
  log("unauthenticated and foreign cookies rejected; queue route", flow.status);

  // ---------- 2. ログイン ----------
  const cross = await fetch(BASE + "/api/login", { method: "POST", headers: { origin: "https://evil.example", "content-type": "application/json" }, body: JSON.stringify({ user: "owner", password: PW }) });
  assert.equal(cross.status, 403);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: SHOTS ? 2 : 1 });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e: Error) => errors.push(e.message));
  page.on("console", (m: any) => m.type() === "error" && !/401/.test(m.text()) && errors.push(m.text()));
  await page.goto(BASE + "/");
  await page.getByLabel("ユーザー名").fill("owner");
  await page.getByLabel("パスワード").fill("wrong password");
  await page.getByRole("button", { name: "ログイン" }).click();
  await page.getByText("ログインできませんでした").waitFor();
  await page.getByLabel("パスワード").fill(PW);
  await page.getByRole("button", { name: "ログイン" }).click();
  await page.getByRole("heading", { name: "タスク" }).waitFor();
  const [c] = await ctx.cookies();
  assert.ok(c.httpOnly && c.secure && c.sameSite === "Strict" && c.name === "__Host-devhub");
  log("login; cookie is HttpOnly/Secure/Strict");

  // ---------- 3. 指示 → 進み具合 → 差分 → テスト ----------
  await page.getByRole("button", { name: "新しいタスク" }).click();
  await page.getByLabel("件名").fill("足し算の結果を直す");
  await page.getByLabel("指示").fill("add が引き算になっています。直して、テストを通してください。");
  if (SHOTS) await page.screenshot({ path: SHOTS + "/devhub-home.png" });
  await page.getByRole("button", { name: "作業を始める" }).click();
  await page.waitForURL(/\/tasks\//);
  await page.locator(".tool").first().waitFor({ timeout: 60000 });
  await page.locator(".state", { hasText: "確認待ち" }).waitFor({ timeout: 90000 });
  await page.getByText("add.js の引き算を足し算に直しました。").waitFor();
  await page.getByRole("tab", { name: "変更 1" }).click();
  await page.locator(".diff .add", { hasText: "a + b" }).waitFor();
  if (SHOTS) await page.screenshot({ path: SHOTS + "/devhub-diff.png" });
  await page.getByRole("tab", { name: "テスト 成功" }).click();
  await page.locator("pre.out", { hasText: "pass 1" }).waitFor();
  log("instruct → live log → diff → tests");

  // ---------- 4. 中断 → サーバー再起動 → スマホから再開 ----------
  await page.getByRole("tab", { name: "経過" }).click();
  await page.getByLabel("指示").fill("ゆっくり進めてください");
  await page.getByRole("button", { name: "送る" }).click();
  await page.locator(".tool code", { hasText: "sleep" }).first().waitFor({ timeout: 30000 });
  await page.getByRole("button", { name: "中断" }).click();
  await page.locator(".state", { hasText: "中断中" }).waitFor({ timeout: 60000 });
  await stop();
  await start();
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1, storageState: await ctx.storageState() });
  const sp = await phone.newPage();
  sp.on("pageerror", (e: Error) => errors.push(e.message));
  await sp.goto(page.url());
  await sp.getByText("add.js の引き算を足し算に直しました。").waitFor();
  await sp.getByRole("button", { name: "再開" }).click();
  await sp.locator(".state", { hasText: "作業中" }).waitFor();
  if (SHOTS) await sp.waitForTimeout(2500), await sp.screenshot({ path: SHOTS + "/devhub-phone.png" });
  await sp.locator(".state", { hasText: "確認待ち" }).waitFor({ timeout: 90000 }).catch(async (e: Error) => { console.log(await sp.locator("body").innerText()); throw e; });
  await sp.getByText("ゆっくり終わりました。").waitFor();
  assert.ok((await sp.evaluate(() => document.documentElement.scrollWidth)) <= 390, "横にはみ出さない");
  log("pause → server restart → resume from phone");

  // ---------- 5. レビュー → 承認 → 下書きPR ----------
  await sp.getByRole("button", { name: "レビュー" }).click();
  await sp.getByText("不具合は見つかりませんでした。").waitFor({ timeout: 60000 });
  await sp.locator(".state", { hasText: "確認待ち" }).waitFor({ timeout: 60000 });
  await sp.getByRole("button", { name: /承認して、下書きのPR/ }).click();
  await sp.getByRole("link", { name: "#12" }).waitFor({ timeout: 30000 });
  log("review → approve → draft PR (fake GitHub)");

  // ---------- 6. ログアウトで、全端末が無効になる ----------
  await page.goto(BASE + "/");
  await page.getByRole("button", { name: "ログアウト" }).click();
  await page.waitForURL(/login/);
  assert.equal((await phone.request.get(BASE + "/api/tasks")).status(), 401);
  assert.deepEqual(errors, []);
  // 総当たりは止まる
  let last = 0;
  for (let i = 0; i < 9; i++) last = (await fetch(BASE + "/api/login", { method: "POST", headers: { origin: BASE, "content-type": "application/json" }, body: '{"user":"owner","password":"x"}' })).status;
  assert.equal(last, 429);
  log("logout everywhere; brute force blocked");
  console.log("devhub e2e OK");
} finally {
  await browser.close();
  await stop();
  await model.close();
  github.close();
}
process.exit(0);
