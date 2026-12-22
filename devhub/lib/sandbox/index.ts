// 作業場所の用意。タスクごとに独立したサンドボックスを1つ作り、許可したリポジトリだけを取り込む。
import { createHash } from "node:crypto";
import { createHarnessSandboxTemplate } from "@ai-sdk/harness/agent";
import type { HarnessV1NetworkSandboxSession } from "@ai-sdk/harness";
import { codex } from "@ai-sdk/harness-codex";
import { claudeCode } from "@ai-sdk/harness-claude-code";
import { createVercelNetworkSandboxSession, resumeVercelNetworkSandboxSession } from "@ai-sdk/sandbox-vercel";
import { env } from "../config.ts";
import { getTask, putTask } from "../repo.ts";
import { HubError, type AgentId, type Billing, type FileChange, type Task } from "../types.ts";
import { localSandbox } from "./local.ts";

export type Box = HarnessV1NetworkSandboxSession;
export const boxId = (taskId: string) => "devhub-" + taskId;
export const q = (s: string) => "'" + s.replace(/'/g, `'\\''`) + "'";

const MODEL_HOST: Record<Billing, string[]> = { "ai-gateway": ["ai-gateway.vercel.sh"], "api-key": ["api.openai.com", "api.anthropic.com"], chatgpt: ["chatgpt.com"], test: [] };
/** 外へ出られる先。ここに書いたもの以外は、サンドボックスの外側で止まる */
export const allowedHosts = (billing: Billing) => ["github.com", "codeload.github.com", "registry.npmjs.org", ...MODEL_HOST[billing], ...env.extraHosts()];

export async function openSandbox(agent: AgentId, sandboxId: string): Promise<Box> {
  const task = await getTask(sandboxId.replace(/^devhub-/, ""));
  if (!task || boxId(task.id) !== sandboxId) throw new HubError(404, "タスクが見つかりません");
  let box: Box;
  if (env.sandbox() === "local") box = await localSandbox(env.localRoot(), sandboxId);
  else {
    try {
      box = await resumeVercelNetworkSandboxSession({ sandboxId });
    } catch {
      box = await createVercelNetworkSandboxSession({
        sandboxId,
        image: "vercel/sandbox/node:24",
        timeout: 15 * 60_000,
        networkPolicy: { allow: allowedHosts(task.billing) },
        template: await createHarnessSandboxTemplate({ harnesses: [agent === "codex" ? codex : claudeCode] }),
      });
    }
  }
  await ensureRepo(box, task);
  return box;
}

const repoDir = (box: Box) => box.defaultWorkingDirectory.replace(/\/$/, "") + "/repo";

export async function sh(box: Box, command: string, o: { max?: number; ms?: number; cwd?: string } = {}) {
  const r = await box.run({ command, workingDirectory: o.cwd ?? repoDir(box), maxOutputLength: o.max ?? 200_000, abortSignal: AbortSignal.timeout(o.ms ?? 60_000) });
  return r;
}
async function must(box: Box, command: string, what: string, o?: Parameters<typeof sh>[2]) {
  const r = await sh(box, command, o);
  if (r.exitCode !== 0) throw new HubError(502, what + "に失敗しました: " + r.stderr.slice(0, 300));
  return r.stdout;
}

async function ensureRepo(box: Box, task: Task) {
  if (await box.stat({ path: repoDir(box) + "/.git/devhub-ready" })) return;
  if (!env.repos().includes(task.repo)) throw new HubError(403, "このリポジトリは許可されていません");
  const local = env.localRepos()[task.repo];
  const url = local || `https://github.com/${task.repo}.git`;
  const token = env.githubToken();
  if (!local && token) {
    // 鍵はサンドボックスの中に置かない。外へ出るときに、このリポジトリの「読み取り」だけに付け足す
    const headers = { Authorization: "Basic " + Buffer.from("x-access-token:" + token).toString("base64") };
    const add = box.addRequestTransformations;
    if (!add) throw new HubError(500, "このサンドボックスは鍵の保護に対応していません");
    await add.call(box, [
      { match: { host: "github.com", method: ["GET"], path: { exact: `/${task.repo}.git/info/refs` }, queryString: [{ key: { exact: "service" }, value: { exact: "git-upload-pack" } }] }, transform: { headers } },
      { match: { host: "github.com", method: ["POST"], path: { exact: `/${task.repo}.git/git-upload-pack` } }, transform: { headers } },
    ]);
  }
  const dir = repoDir(box);
  const o = { cwd: box.defaultWorkingDirectory, ms: 240_000 };
  await must(box, `rm -rf ${q(dir)} && git clone --quiet --depth 50 --single-branch --branch ${q(task.base)} -- ${q(url)} ${q(dir)}`, "リポジトリの取り込み", o);
  await must(box, `git checkout -q -b ${q(task.branch)} && git config user.name devhub && git config user.email devhub@localhost`, "作業ブランチの作成");
  const sha = (await must(box, "git rev-parse HEAD", "基準の確認")).trim();
  const now = (await getTask(task.id)) || task;
  await putTask({ ...now, baseSha: sha });
  await must(box, "touch .git/devhub-ready", "準備");
}

export type RawChange = FileChange & { mode: string; blob: string };

/** 基準からの変更点（未追跡のファイルも含む。.gitignore の対象は除く） */
export async function readChanges(box: Box, baseSha: string) {
  if (!/^[0-9a-f]{40}$/.test(baseSha)) throw new HubError(500, "基準のコミットが不明です");
  await must(box, "git add -A", "変更の確認");
  const diff = await must(box, `git -c core.quotepath=off diff --cached --no-color --no-ext-diff --no-textconv --no-renames ${baseSha}`, "差分の取得", { max: 1_500_000 });
  const raw = (await must(box, `git diff --cached --raw --no-renames --abbrev=40 -z ${baseSha}`, "変更一覧の取得", { max: 1_000_000 })).split("\0");
  const stat = new Map<string, { add: number; del: number; binary: boolean }>();
  for (const row of (await must(box, `git diff --cached --numstat --no-renames -z ${baseSha}`, "変更量の取得", { max: 1_000_000 })).split("\0")) {
    const [a, d, ...p] = row.split("\t");
    if (p.length) stat.set(p.join("\t"), { add: Number(a) || 0, del: Number(d) || 0, binary: a === "-" });
  }
  const files: RawChange[] = [];
  for (let i = 0; i + 1 < raw.length; i += 2) {
    const m = raw[i]!.match(/^:\d{6} (\d{6}) [0-9a-f]{40} ([0-9a-f]{40}) ([A-Z])/);
    if (!m) continue;
    const path = raw[i + 1]!;
    files.push({ status: m[3] === "A" ? "A" : m[3] === "D" ? "D" : "M", path, mode: m[1]!, blob: m[2]!, ...(stat.get(path) || { add: 0, del: 0, binary: false }) });
  }
  const diffHash = createHash("sha256").update(files.map((f) => `${f.status} ${f.mode} ${f.blob} ${f.path}`).join("\n")).digest("hex").slice(0, 32);
  return { diff, files, diffHash };
}

/** ファイルの中身。受け取った側で git の番号を計算し直し、一覧と同じものか確かめる */
export async function readBlob(box: Box, f: RawChange) {
  const b64 = await must(box, `git cat-file blob ${f.blob} | base64 -w0`, "ファイルの読み取り", { max: 14_000_000 });
  const data = Buffer.from(b64, "base64");
  const sha = createHash("sha1").update(`blob ${data.length}\0`).update(data).digest("hex");
  if (sha !== f.blob) throw new HubError(409, `${f.path} の内容を確認できませんでした`);
  return data;
}
