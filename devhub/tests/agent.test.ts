// 本物の Codex app-server ＋ 偽モデル。指示 → 変更 → テスト → 差分 → 中断・再開 → 承認 → PR の一連を確かめる
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { makeRepo, ROOT } from "./setup.ts";
import { fakeModel, type Step } from "./fake-model.ts";

const sha = makeRepo();
let model: Awaited<ReturnType<typeof fakeModel>>;
let github: http.Server;
const calls: Array<{ method: string; url: string; body: any; auth?: string }> = [];
let T: typeof import("../lib/tasks.ts");
let R: typeof import("../lib/repo.ts");

before(async () => {
  model = await fakeModel((users, outs): Step => {
    const say = users.at(-1) || "";
    if (say.includes("直して")) return outs.length === 0 ? { shell: "sed -i 's/a - b/a + b/' add.js && rm old.txt && printf 'new' > '新しい ファイル.txt'" } : { text: "add.js を直しました。" };
    // 中断後の再開では、Codex が「続きから」という短い発言を足してくる
    if (say.includes("ゆっくり") || users.at(-2)?.includes("ゆっくり")) return outs.length < 3 ? { shell: `sleep 1; echo step${outs.length} >> slow.txt` } : { text: "ゆっくり終わりました。" };
    if (say.includes("覚えて")) return { text: "最初の指示は「" + (users.find((u) => u.includes("直して")) ? "直して" : "不明") + "」でした。" };
    if (say.includes("使いすぎ")) return outs.length < 50 ? { shell: "true" } : { text: "終わり" };
    if (say.includes("環境")) return outs.length === 0 ? { shell: "env" } : { text: "見ました" };
    if (say.includes("鍵")) return outs.length === 0 ? { shell: "echo 'token=ghp_" + "a".repeat(36) + "' > leak.txt" } : { text: "書きました" };
    return { text: "はい" };
  });
  github = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    calls.push({ method: req.method!, url: req.url!, body: raw && JSON.parse(raw), auth: req.headers.authorization });
    const send = (s: number, j: object) => res.writeHead(s, { "content-type": "application/json" }).end(JSON.stringify(j));
    if (req.method === "GET" && /\/git\/ref\//.test(req.url!)) return send(404, { message: "Not Found" });
    if (/\/git\/commits\//.test(req.url!)) return send(200, { tree: { sha: "basetree" } });
    if (/\/pulls$/.test(req.url!)) return send(201, { html_url: "https://github.example/pr/7", number: 7 });
    return send(201, { sha: "s" + calls.length });
  });
  await new Promise<void>((r) => github.listen(0, "127.0.0.1", r));
  Object.assign(process.env, { DEVHUB_FAKE_MODEL_URL: model.url, DEVHUB_GITHUB_API: `http://127.0.0.1:${(github.address() as any).port}`, DEVHUB_GITHUB_TOKEN: "write-token-only-on-host", OPENAI_API_KEY: "sk-host-only-key" });
  T = await import("../lib/tasks.ts");
  R = await import("../lib/repo.ts");
});
after(async () => {
  await model.close();
  github.close();
  setTimeout(() => process.exit(), 500).unref();
});
const make = (title = "直す") => T.createTask({ repo: "me/demo", base: "main", agent: "codex", billing: "test", model: "fake-model", title, testCommand: "npm test" });
const go = async (id: string, prompt: string) => {
  const r = await T.instruct(id, prompt);
  if (r.run) await T.runTurn(id);
  return T.mustTask(id);
};
const until = async (f: () => Promise<boolean>) => {
  for (let i = 0; i < 300; i++) {
    if (await f()) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("時間切れ");
};

test("指示 → コード変更 → テスト → 差分 → 承認後のPR", async () => {
  let t = await make();
  assert.match(t.branch, /^codex\//);
  t = await go(t.id, "足し算を直して");
  assert.equal(t.status, "review", t.error);
  assert.equal(t.baseSha, sha);
  assert.equal(t.test?.exitCode, 0, t.test?.output);
  assert.deepEqual(t.files.map((f) => f.status + " " + f.path).sort(), ["A 新しい ファイル.txt", "D old.txt", "M add.js"].sort());
  assert.match((await R.getDiff(t.id))!, /\+export const add = \(a, b\) => a \+ b;/);
  const [turn] = await R.getTurns(t);
  assert.deepEqual([...new Set(turn!.map((e) => e.t))], ["user", "tool", "result", "text"]);
  assert.equal(t.usage.steps, 2);
  assert.ok(t.usage.modelUsd > 0);

  // 承認前は、GitHub に何も書いていない
  assert.equal(calls.filter((c) => c.method !== "GET").length, 0);
  await assert.rejects(T.approvePr(t.id, { diffHash: "ちがう" }), /差分が変わっています/);
  const done = await T.approvePr(t.id, { diffHash: t.diffHash, title: "足し算の修正", body: "説明" });
  assert.equal(done.pr?.number, 7);
  const refs = calls.find((c) => /\/git\/refs$/.test(c.url))!;
  assert.equal(refs.body.ref, "refs/heads/" + t.branch);
  const tree = calls.find((c) => /\/git\/trees$/.test(c.url))!.body;
  assert.equal(tree.base_tree, "basetree");
  assert.equal(tree.tree.find((x: any) => x.path === "old.txt").sha, null);
  assert.ok(calls.some((c) => /blobs$/.test(c.url) && Buffer.from(c.body.content, "base64").toString().includes("a + b")));
  const pr = calls.find((c) => /pulls$/.test(c.url))!.body;
  assert.equal(pr.draft, true);
  assert.equal(pr.base, "main");
  assert.ok(!calls.some((c) => /heads\/main|merge/.test(c.url + JSON.stringify(c.body)) && c.method !== "GET"), "main へは書かない");

  // 続きの指示: 前の会話を覚えている（同じ Codex のスレッド）
  t = await go(t.id, "最初に何を頼んだか覚えていますか");
  const last = (await R.getTurns(t)).at(-1)!;
  assert.match(JSON.stringify(last), /最初の指示は「直して」/);
});

test("中断して、再開できる", async () => {
  let t = await make("中断");
  await T.instruct(t.id, "ゆっくり進めて");
  const run = T.runTurn(t.id);
  const seen: string[] = [];
  const live = T.watch(t.id, AbortSignal.timeout(60_000), (e) => seen.push(e.t));
  await until(async () => seen.includes("result"));
  await T.control(t.id, "pause");
  await run;
  await live;
  t = await T.mustTask(t.id);
  assert.equal(t.status, "paused", t.error);
  const half = t.usage.steps;
  assert.ok(half >= 1 && half < 4, "途中で止まる: " + half);
  await assert.rejects(T.instruct(t.id, "次"), /中断中/);
  await T.control(t.id, "resume");
  await T.runTurn(t.id);
  t = await T.mustTask(t.id);
  assert.equal(t.status, "review", t.error);
  const replay = await T.watch(t.id, AbortSignal.timeout(20_000));
  assert.equal(t.usage.steps, replay.use.steps, "再開しても二重に数えない");
  assert.ok(t.usage.steps > half);
  assert.match((await R.getDiff(t.id))!, /step2/);
});

test("取り消し", async () => {
  let t = await make("取消");
  await T.instruct(t.id, "ゆっくり進めて");
  const run = T.runTurn(t.id);
  const seen: string[] = [];
  void T.watch(t.id, AbortSignal.timeout(60_000), (e) => seen.push(e.t)).catch(() => {});
  await until(async () => seen.includes("result"));
  await T.control(t.id, "cancel");
  await run;
  t = await T.mustTask(t.id);
  assert.equal(t.status, "review", t.error);
  assert.ok(t.usage.steps < 4);
});

test("1回の上限額で止まり、続けるには再開が必要", async () => {
  process.env.DEVHUB_TURN_USD = "0.005"; // 1手あたり約 $0.0016
  let t = await make("上限");
  t = await go(t.id, "使いすぎるほど作業して");
  delete process.env.DEVHUB_TURN_USD;
  assert.equal(t.status, "budget", t.error);
  assert.ok(t.usage.steps >= 3 && t.usage.steps <= 5, "手数: " + t.usage.steps);
  await assert.rejects(T.instruct(t.id, "次"), /中断中/);
  // 止まっている作業も、取り消せる
  const c = await T.control(t.id, "cancel");
  if (c.run) await T.runTurn(t.id);
  t = await T.mustTask(t.id);
  assert.equal(t.status, "review", t.error);
});

test("鍵は作業場所に渡らず、鍵らしい文字列はPRにできない", async () => {
  let t = await make("鍵");
  t = await go(t.id, "環境を見て");
  const seen = JSON.stringify(model.requests.map((r) => r.body)) + JSON.stringify(await R.getTurns(t));
  assert.ok(!seen.includes("sk-host-only-key") && !seen.includes("write-token-only-on-host") && !seen.includes("test-secret"), "ホストの鍵が漏れていない");
  t = await go(t.id, "鍵を書いて");
  assert.equal(t.secrets.length, 1);
  assert.ok(!(await R.getDiff(t.id))!.includes("ghp_aaaa"), "画面の差分では伏せる");
  await assert.rejects(T.approvePr(t.id, { diffHash: t.diffHash, withoutTests: true }), /鍵らしき/);
});

test("テストが通っていない変更は、明示的な確認なしにPRにできない", async () => {
  let t = await make("失敗");
  t = await go(t.id, "ゆっくり進めて"); // add.js は壊れたまま
  assert.notEqual(t.test?.exitCode, 0);
  await assert.rejects(T.approvePr(t.id, { diffHash: t.diffHash }), /テストが通っていません/);
});

test("ローカル実行では外部のモデルに接続できない（課金が起きない）", async () => {
  const { localSandbox } = await import("../lib/sandbox/local.ts");
  const box = await localSandbox(ROOT + "/x", "b");
  await assert.rejects(async () => box.addRequestTransformations!([{ match: { host: "api.openai.com" }, transform: { headers: {} } }]), /接続できません/);
});
