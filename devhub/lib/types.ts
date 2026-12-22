export type Billing = "ai-gateway" | "api-key" | "chatgpt" | "test";
export type AgentId = "codex" | "claude-code";
export type Status = "ready" | "running" | "paused" | "review" | "failed" | "budget" | "closed";

export type Usage = { input: number; cached: number; output: number; steps: number; modelUsd: number; sandboxSec: number; sandboxUsd: number };
export type Ev =
  | { t: "user"; text: string }
  | { t: "text"; text: string }
  | { t: "think"; text: string }
  | { t: "tool"; id: string; name: string; input: string }
  | { t: "result"; id: string; ok: boolean; output: string }
  | { t: "note"; text: string }
  | { t: "error"; text: string };
export type FileChange = { status: "A" | "M" | "D"; path: string; add: number; del: number; binary: boolean };
export type TestRun = { command: string; exitCode: number; output: string; ms: number; at: number; diffHash: string };

export type Task = {
  id: string;
  title: string;
  repo: string;
  base: string;
  baseSha?: string;
  branch: string;
  agent: AgentId;
  model: string;
  billing: Billing;
  price: Price | null;
  testCommand: string;
  status: Status;
  runId?: string;
  submissionId?: string;
  /** 再開を頼んだ時点で、流れがどこまで進んでいたか */
  mark?: number;
  turn: number;
  turnStartedAt?: number;
  createdAt: number;
  updatedAt: number;
  usage: Usage;
  files: FileChange[];
  diffHash?: string;
  secrets: string[];
  test?: TestRun;
  pr?: { url: string; number: number };
  error?: string;
};
/** 1トークンあたりの USD */
export type Price = { input: number; cached: number; output: number; source: string };
export const ZERO: Usage = { input: 0, cached: 0, output: 0, steps: 0, modelUsd: 0, sandboxSec: 0, sandboxUsd: 0 };

/** 利用者に見せてよいエラー */
export class HubError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
