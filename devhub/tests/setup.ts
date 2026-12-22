// 実際の環境変数を引き継がないようにして、テスト専用の設定にする
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
export const ROOT = mkdtempSync(path.join(tmpdir(), "devhub-test-"));
for (const k of Object.keys(process.env)) if (/^(DEVHUB_|KV_|UPSTASH_|OPENAI_|ANTHROPIC_|AI_GATEWAY|VERCEL|CODEX_|GITHUB_TOKEN)/.test(k)) delete process.env[k];
export const REPO_DIR = path.join(ROOT, "origin");
export function makeRepo() {
  mkdirSync(REPO_DIR);
  const git = (...a: string[]) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@localhost", "-c", "commit.gpgsign=false", ...a], { cwd: REPO_DIR, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  writeFileSync(path.join(REPO_DIR, "add.js"), "export const add = (a, b) => a - b;\n");
  writeFileSync(path.join(REPO_DIR, "add.test.js"), 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { add } from "./add.js";\ntest("add", () => assert.equal(add(2, 3), 5));\n');
  writeFileSync(path.join(REPO_DIR, "package.json"), '{"type":"module","scripts":{"test":"node --test"}}\n');
  writeFileSync(path.join(REPO_DIR, "old.txt"), "消すファイル\n");
  git("add", "-A");
  git("commit", "-qm", "init");
  return git("rev-parse", "HEAD").trim();
}
Object.assign(process.env, {
  DEVHUB_SECRET: "test-secret-test-secret-test-secret-0001",
  DEVHUB_ADMIN_USER: "owner",
  DEVHUB_REPOS: "me/demo",
  DEVHUB_LOCAL_REPOS: "me/demo=" + REPO_DIR,
  DEVHUB_SANDBOX: "local",
  DEVHUB_LOCAL_ROOT: path.join(ROOT, "boxes"),
  DEVHUB_DATA_DIR: path.join(ROOT, "data"),
});
