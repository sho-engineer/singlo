import { randomBytes } from "node:crypto";
import { AGENTS } from "./agents/registry.ts";
import { addUsage, cost, monthUsage, priceOf, release, reserve } from "./budget.ts";
import { BILLING, env } from "./config.ts";
import { allowed, branchExists, branches, openPr } from "./github.ts";
import { getTask, getTurns, putDiff, putTask, putTurn } from "./repo.ts";
import { boxId, openSandbox, readBlob, readChanges, sh } from "./sandbox/index.ts";
import { redact, scanDiff } from "./scan.ts";
import { store, withLock } from "./store.ts";
import { HubError, ZERO, type AgentId, type Billing, type Ev, type Task } from "./types.ts";

const text = (v: unknown, max: number, name: string) => {
  const s = typeof v === "string" ? v.trim() : "";
  if (!s || s.length > max) throw new HubError(400, `${name}を${max}文字以内で入力してください`);
  return s;
};
export async function mustTask(id: string) {
  const t = await getTask(id);
  if (!t) throw new HubError(404, "タスクが見つかりません");
  return t;
}
async function audit(action: string, taskId = "") {
  await withLock("audit", async () => {
    const list = (await store().get<unknown[]>("audit")) || [];
    await store().set("audit", [{ at: Date.now(), action, taskId }, ...list].slice(0, 300));
  });
}
const patch = (id: string, f: (t: Task) => Partial<Task>) =>
  withLock("task:" + id, async () => {
    const t = await mustTask(id);
    const next = { ...t, ...f(t) };
    await putTask(next);
    return next;
  });

export async function createTask(b: Record<string, unknown>): Promise<Task> {
  const repo = allowed(text(b.repo, 140, "リポジトリ"));
  const base = text(b.base, 200, "ブランチ");
  const agent = AGENTS[b.agent as AgentId];
  if (!Object.hasOwn(AGENTS, String(b.agent)) || !agent.enabled) throw new HubError(400, "このAIは使えません");
  const billing = b.billing as Billing;
  const way = agent.billings().find((x) => x.id === billing);
  if (!way?.ready) throw new HubError(400, way?.why || "支払い方法を選んでください");
  if (BILLING[billing].paid && b.costOk !== true) throw new HubError(402, "追加費用の確認が必要です");
  const model = String(b.model);
  if (!agent.models(billing).includes(model)) throw new HubError(400, "このモデルは選べません");
  if (!(await branches(repo)).includes(base)) throw new HubError(400, "ブランチが見つかりません");
  const id = Date.now().toString(36) + randomBytes(5).toString("hex");
  const branch = agent.branchPrefix + id;
  // 1つの作業ブランチを使えるのは、1つのタスクだけ
  if ((await branchExists(repo, branch)) || !(await store().add(`branch:${repo}:${branch}`, id, 366 * 86400))) throw new HubError(409, "同じ作業ブランチが使われています");
  const task: Task = {
    id, repo, base, branch, model, billing, agent: agent.id,
    title: text(b.title, 100, "件名"),
    testCommand: typeof b.testCommand === "string" ? b.testCommand.trim().slice(0, 300) : "",
    price: await priceOf(model, billing),
    status: "ready", turn: 0, createdAt: Date.now(), updatedAt: Date.now(), usage: ZERO, files: [], secrets: [],
  };
  await putTask(task);
  await audit("タスク作成", id);
  return task;
}

const callOptions = (t: Task) => {
  const priced = BILLING[t.billing].paid || t.billing === "test" ? t.price : null;
  return { taskId: t.id, model: t.model, priceIn: priced?.input || 0, priceCached: priced?.cached || 0, priceOut: priced?.output || 0, turnCap: priced ? env.turnCap() : 0 };
};
const sessionOf = async (t: Task) => {
  if (!t.runId) throw new HubError(409, "まだ実行していません");
  return AGENTS[t.agent].agent.createSession({ runId: t.runId });
};

/** 指示を送る。動いている最中なら、いまの作業への追加の指示になる */
export async function instruct(id: string, raw: unknown): Promise<{ task: Task; run: boolean }> {
  const prompt = text(raw, 20_000, "指示");
  return withLock("start:" + id, async () => {
    let t = await mustTask(id);
    const { agent } = AGENTS[t.agent];
    if (t.status === "running") {
      const session = await sessionOf(t);
      await agent.steer({ session, prompt });
      return { task: t, run: false };
    }
    if (["paused", "budget"].includes(t.status)) throw new HubError(409, "中断中です。先に「再開」か「取り消し」を選んでください");
    if (t.status === "closed") throw new HubError(409, "終了したタスクです");
    await reserve(t);
    try {
      const session = t.runId ? await sessionOf(t) : await agent.createSession({ sessionId: t.id, sandboxId: boxId(t.id) });
      const { submissionId } = await agent.prompt({ session, prompt, options: callOptions(t) });
      t = await patch(id, (x) => ({ runId: session.runId, submissionId, mark: 0, status: "running", turn: x.turn + 1, turnStartedAt: Date.now(), error: undefined }));
      await putTurn(id, t.turn, [{ t: "user", text: redact(prompt) }]);
    } catch (e) {
      await release(id);
      throw e;
    }
    await audit("指示", id);
    return { task: t, run: true };
  });
}

/** 実行の流れを、画面と記録に使う形へ直す */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function toEvent(p: any): Ev | null {
  const cut = (v: unknown, n: number) => redact((typeof v === "string" ? v : JSON.stringify(v) || "").slice(0, n));
  switch (p.type) {
    case "text-delta":
      return { t: "text", text: redact(p.text) };
    case "reasoning-delta":
      return { t: "think", text: redact(p.text) };
    case "tool-call": {
      const k = p.toolMetadata?.canonicalTool;
      return { t: "tool", id: p.toolCallId, name: p.toolName, input: cut(k?.command ?? p.input?.patch ?? p.input, 6000) };
    }
    case "tool-result":
      return { t: "result", id: p.toolCallId, ok: (p.output?.exitCode ?? 0) === 0, output: cut(p.output?.output ?? p.output, 8000) };
    case "tool-error":
      return { t: "result", id: p.toolCallId, ok: false, output: cut(String(p.error?.message || p.error), 2000) };
    case "error":
      return { t: "error", text: cut(String(p.error?.message || p.error), 1000) };
    default:
      return null;
  }
}
export function pushEvent(list: Ev[], e: Ev) {
  const last = list.at(-1);
  if (last && (e.t === "text" || e.t === "think") && last.t === e.t) last.text += e.text;
  else list.push({ ...e });
}

/** いまの回の流れを最初から読む。何度つなぎ直しても同じ内容になる */
export async function watch(id: string, signal: AbortSignal, onEvent?: (e: Ev) => void) {
  const t = await mustTask(id);
  const { agent } = AGENTS[t.agent];
  const session = await sessionOf(t);
  const stream = await agent.readStream({ session, start: t.submissionId ? { type: "submission", submissionId: t.submissionId } : { type: "latest-api-response" }, end: { type: "session-idle" }, abortSignal: signal });
  const events: Ev[] = [];
  const use = { input: 0, cached: 0, output: 0, steps: 0 };
  let finish = "";
  let stoppedBy = "";
  let parts = 0;
  for await (const p of stream.fullStream) {
    parts++;
    if (p.type === "finish-step") {
      use.steps++;
      use.input += p.usage.inputTokens || 0;
      use.cached += p.usage.inputTokenDetails?.cacheReadTokens || 0;
      use.output += p.usage.outputTokens || 0;
    } else if (p.type === "finish") {
      finish = p.rawFinishReason || p.finishReason;
      stoppedBy = String((p as { stoppedBy?: unknown }).stoppedBy || "");
    }
    const e = toEvent(p);
    if (e) {
      pushEvent(events, e);
      onEvent?.(e);
    }
  }
  if (signal.aborted) throw new Error("aborted");
  return { events, use, finish, stoppedBy, parts };
}

/** 実行を進め、終わったら差分・テスト・費用をまとめる */
export async function runTurn(id: string) {
  const t = await mustTask(id);
  const { agent } = AGENTS[t.agent];
  try {
    const session = await sessionOf(t);
    // 再起動の直後などは、待ち行列側が先に続きを動かしていることがある（skipped）。その場合は終わるまで見届ける
    const until = Date.now() + 280_000;
    for (;;) {
      const outcome = await agent.drive({ session });
      if ((await settle(id)).status !== "running" || Date.now() > until) return;
      if (outcome === "skipped") await new Promise((r) => setTimeout(r, 1000));
    }
  } catch (e) {
    // 失敗の詳しい中身は記録だけに残し、画面には要点を出す
    console.error("[devhub]", id, e);
    await settle(id, e instanceof HubError ? e.message : "実行中に問題が起きました: " + redact(String((e as Error)?.message || e)).slice(0, 300)).catch(() => {});
  }
}

export function settle(id: string, failure = "") {
  return withLock(
    "settle:" + id,
    async () => {
      const t = await mustTask(id);
      if (t.status !== "running") return t;
      let got: Awaited<ReturnType<typeof watch>> | null = null;
      try {
        got = await watch(id, AbortSignal.timeout(failure ? 5000 : 60_000));
      } catch {
        if (!failure) return t; // まだ動いている
      }
      // 再開を頼んだあと、まだ1つも進んでいない（前に止まった場所が見えているだけ）
      if (!failure && t.mark && got && got.parts <= t.mark) return t;
      const turnUsage = got?.use || { input: 0, cached: 0, output: 0, steps: 0 };
      // 再開した回は、前に数えた分を引く
      const counted = (await store().get<typeof turnUsage>(`counted:${id}:${t.turn}`)) || { input: 0, cached: 0, output: 0, steps: 0 };
      const delta = { input: Math.max(0, turnUsage.input - counted.input), cached: Math.max(0, turnUsage.cached - counted.cached), output: Math.max(0, turnUsage.output - counted.output), steps: Math.max(0, turnUsage.steps - counted.steps) };
      await store().set(`counted:${id}:${t.turn}`, turnUsage, 30 * 86400);
      const modelUsd = t.billing === "chatgpt" ? 0 : cost(t.price, delta);
      const before = (await getTurns(t))[t.turn - 1] || [];
      const events = [...before.filter((e) => e.t === "user"), ...(got?.events || [])];
      const paused = !!(await store().get(`pause:${id}`));
      const cancelled = !!(await store().get(`cancel:${id}`));
      let status: Task["status"] = failure ? "failed" : cancelled ? "review" : paused ? "paused" : got?.stoppedBy === "stop-condition" ? "budget" : got?.finish === "failed" || events.some((e) => e.t === "error") ? "failed" : "review";
      let change: Partial<Task> = {};
      const started = t.turnStartedAt || Date.now();
      try {
        const box = await openSandbox(t.agent, boxId(id));
        change = await inspect(id, box, status === "review" && !cancelled);
        await box.stop(); // 使わない間の料金を止める。中身は残り、次の指示で続きから動く
      } catch (e) {
        if (status === "review") status = "failed";
        failure ||= e instanceof HubError ? e.message : "作業場所を確認できませんでした";
      }
      const sec = env.sandbox() === "local" ? 0 : (Date.now() - started) / 1000;
      const sandboxUsd = (sec / 3600) * env.sandboxUsdHour();
      if (status === "budget") events.push({ t: "note", text: `この回の上限（$${env.turnCap()}）に達したため止めました。続ける場合は「再開」を押してください。` });
      if (cancelled) events.push({ t: "note", text: "取り消しました。ここまでの変更は残っています。" });
      if (failure) events.push({ t: "error", text: failure });
      await putTurn(id, t.turn, events);
      if (t.billing !== "test") await addUsage(modelUsd, sandboxUsd);
      await release(id);
      await store().del("cancel:" + id);
      return patch(id, (x) => ({
        ...change,
        status,
        error: failure || undefined,
        usage: { input: x.usage.input + delta.input, cached: x.usage.cached + delta.cached, output: x.usage.output + delta.output, steps: x.usage.steps + delta.steps, modelUsd: x.usage.modelUsd + modelUsd, sandboxSec: x.usage.sandboxSec + sec, sandboxUsd: x.usage.sandboxUsd + sandboxUsd },
      }));
    },
    300,
    2000,
  );
}

async function inspect(id: string, box: Awaited<ReturnType<typeof openSandbox>>, runTests: boolean): Promise<Partial<Task>> {
  const t = await mustTask(id);
  if (!t.baseSha) return {};
  const out: Partial<Task> = {};
  if (runTests && t.testCommand) {
    const at = Date.now();
    const r = await sh(box, t.testCommand + " 2>&1", { ms: 180_000, max: 200_000 }).catch(() => ({ exitCode: 124, stdout: "時間切れで止めました（3分）" }));
    out.test = { command: t.testCommand, exitCode: r.exitCode, output: redact(r.stdout.slice(-20_000)), ms: Date.now() - at, at: Date.now(), diffHash: "" };
  }
  const c = await readChanges(box, t.baseSha);
  if (out.test) out.test.diffHash = c.diffHash;
  await putDiff(id, redact(c.diff));
  out.files = c.files.map(({ status, path, add, del, binary }) => ({ status, path, add, del, binary }));
  out.diffHash = c.diffHash;
  out.secrets = scanDiff(c.diff);
  return out;
}

export async function control(id: string, action: string): Promise<{ task: Task; run: boolean }> {
  const t = await mustTask(id);
  const { agent } = AGENTS[t.agent];
  const s = store();
  if (action === "pause") {
    if (t.status !== "running") throw new HubError(409, "動いていません");
    await agent.pause({ session: await sessionOf(t) });
    await s.set("pause:" + id, 1, 7 * 86400);
    return { task: t, run: false };
  }
  // 再開の前に、どこまで進んでいたかを控える
  const mark = async () => (await watch(id, AbortSignal.timeout(20_000))).parts;
  if (action === "cancel") {
    if (!["running", "paused", "budget"].includes(t.status)) throw new HubError(409, "動いていません");
    const session = await sessionOf(t);
    const from = t.status === "running" ? 0 : await mark();
    await s.set("cancel:" + id, 1, 3600);
    await s.del("pause:" + id);
    await agent.cancel({ session });
    if (t.status === "running") return { task: t, run: false };
    await agent.continue({ session });
    return { task: await patch(id, () => ({ status: "running", turnStartedAt: Date.now(), mark: from })), run: true };
  }
  if (action === "resume") {
    if (!["paused", "budget"].includes(t.status)) throw new HubError(409, "中断していません");
    await reserve(t);
    const from = await mark();
    await s.del("pause:" + id);
    await agent.continue({ session: await sessionOf(t) });
    return { task: await patch(id, () => ({ status: "running", turnStartedAt: Date.now(), mark: from })), run: true };
  }
  if (action === "test") {
    if (!["review", "failed"].includes(t.status) || !t.testCommand || !t.baseSha) throw new HubError(409, "いまはテストを実行できません");
    const box = await openSandbox(t.agent, boxId(id));
    const c = await inspect(id, box, true);
    await box.stop();
    return { task: await patch(id, () => c), run: false };
  }
  if (action === "close") {
    if (t.status === "running") throw new HubError(409, "先に中断してください");
    if (t.baseSha) await (await openSandbox(t.agent, boxId(id))).destroy();
    await audit("タスク終了", id);
    return { task: await patch(id, () => ({ status: "closed" })), run: false };
  }
  throw new HubError(400, "不明な操作です");
}

/** 管理者が見た差分と、これから公開する差分が同じときだけ、下書きのPRを作る */
export async function approvePr(id: string, b: Record<string, unknown>) {
  return withLock(
    "pr:" + id,
    async () => {
      const t = await mustTask(id);
      if (t.pr) return t;
      if (t.status !== "review" || !t.files.length || !t.baseSha) throw new HubError(409, "PRにできる変更がありません");
      if (b.diffHash !== t.diffHash) throw new HubError(409, "差分が変わっています。もう一度確認してください");
      if (t.secrets.length) throw new HubError(409, "鍵らしき文字列が含まれています。取り除いてからPRにしてください");
      const failed = !t.test || t.test.exitCode !== 0 || t.test.diffHash !== t.diffHash;
      if (failed && b.withoutTests !== true) throw new HubError(409, "テストが通っていません。このままPRにする場合は、確認にチェックを入れてください");
      const box = await openSandbox(t.agent, boxId(id));
      const c = await readChanges(box, t.baseSha);
      if (c.diffHash !== t.diffHash) throw new HubError(409, "差分が変わっています。もう一度確認してください");
      const files = [];
      for (const f of c.files) {
        if (!["100644", "100755", "120000", "000000"].includes(f.mode) || f.path.split("/").some((x) => x === ".." || x === ".git" || !x)) throw new HubError(409, `${f.path} は扱えない種類のファイルです`);
        files.push({ path: f.path, mode: f.mode, data: f.status === "D" ? null : await readBlob(box, f) });
      }
      const testLine = t.test ? `\`${t.test.command}\` → ${t.test.exitCode === 0 ? "成功" : "失敗（終了コード " + t.test.exitCode + "）"}` : "未実行";
      const pr = await openPr({
        repo: t.repo, base: t.base, baseSha: t.baseSha, branch: t.branch, files,
        title: text(b.title ?? t.title, 100, "件名"),
        body: `${String(b.body || "").slice(0, 5000)}\n\n---\n- 作業: ${AGENTS[t.agent].label}（開発管理アプリから管理者が承認）\n- テスト: ${testLine}\n- 変更: ${c.files.length}ファイル\n`,
      });
      await box.stop();
      await audit("PR作成", id);
      return patch(id, () => ({ pr }));
    },
    300,
  );
}

export async function overview() {
  return {
    usage: await monthUsage(),
    caps: { turn: env.turnCap(), task: env.taskCap(), month: env.monthCap(), sandboxHour: env.sandboxUsdHour() },
    allowPaid: env.allowPaid(),
    repos: env.repos(),
    agents: Object.values(AGENTS).map((a) => ({ id: a.id, label: a.label, enabled: a.enabled, billings: a.billings().map((b) => ({ ...b, ...BILLING[b.id], models: a.models(b.id) })) })),
  };
}
