// 開発・テスト専用の「サンドボックス」。この PC の作業フォルダーで直接実行するため、隔離はない。
// Vercel 上では使えない。モデルの接続先も自分の PC（偽モデル）に限るので、課金は起こらない。
import { spawn as nodeSpawn } from "node:child_process";
import { mkdir, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { Readable, Writable } from "node:stream";
import path from "node:path";
import type { HarnessV1NetworkSandboxSession } from "@ai-sdk/harness";

const LOOPBACK = new Set(["127.0.0.1", "localhost", "[::1]"]);
const missing = (e: unknown) => ["ENOENT", "ENOTDIR"].includes((e as NodeJS.ErrnoException).code || "");

export async function localSandbox(root: string, id: string): Promise<HarnessV1NetworkSandboxSession> {
  if (process.env.VERCEL) throw new Error("ローカル実行環境は Vercel 上では使えません");
  const home = path.join(root, id, "home");
  const work = path.join(root, id, "work");
  await mkdir(home, { recursive: true });
  await mkdir(work, { recursive: true });
  const at = (p: string) => (path.isAbsolute(p) ? p : path.join(work, p));
  // ホストの環境変数（鍵）は渡さない
  const baseEnv = { PATH: process.env.PATH || "", HOME: home, LANG: "C.UTF-8", TMPDIR: "/tmp", ...(process.env.npm_config_registry && { npm_config_registry: process.env.npm_config_registry }), ...pick(["HTTPS_PROXY", "https_proxy", "SSL_CERT_FILE", "NODE_EXTRA_CA_CERTS", "npm_config_cafile"]), NO_PROXY: "127.0.0.1,localhost" };

  const launch = (o: { command: string; workingDirectory?: string; env?: Record<string, string>; abortSignal?: AbortSignal }, stdin: boolean) => {
    o.abortSignal?.throwIfAborted();
    const child = nodeSpawn("bash", ["-c", o.command], { cwd: o.workingDirectory ? at(o.workingDirectory) : work, env: { ...baseEnv, ...o.env } as unknown as NodeJS.ProcessEnv, stdio: [stdin ? "pipe" : "ignore", "pipe", "pipe"], detached: true });
    const kill = () => {
      try {
        process.kill(-child.pid!, "SIGKILL");
      } catch {}
    };
    o.abortSignal?.addEventListener("abort", kill, { once: true });
    const exit = new Promise<{ exitCode: number }>((resolve, reject) => {
      child.once("error", reject);
      child.once("close", (code) => {
        o.abortSignal?.removeEventListener("abort", kill);
        resolve({ exitCode: code ?? 137 });
      });
    });
    exit.catch(() => {});
    return { child, exit, kill };
  };

  const tools = {
    description: "開発用のローカル実行（隔離なし）",
    async readFile({ path: p }: { path: string }) {
      const b = await tools.readBinaryFile({ path: p });
      return b && (new Response(b as BodyInit).body as ReadableStream<Uint8Array>);
    },
    async readBinaryFile({ path: p }: { path: string }) {
      try {
        return new Uint8Array(await readFile(at(p)));
      } catch (e) {
        if (missing(e)) return null;
        throw e;
      }
    },
    async readTextFile({ path: p, startLine, endLine }: { path: string; startLine?: number; endLine?: number }) {
      const b = await tools.readBinaryFile({ path: p });
      if (!b) return null;
      const text = new TextDecoder().decode(b);
      return startLine || endLine ? text.split("\n").slice((startLine ?? 1) - 1, endLine).join("\n") : text;
    },
    async writeFile({ path: p, content }: { path: string; content: ReadableStream<Uint8Array> }) {
      await tools.writeBinaryFile({ path: p, content: new Uint8Array(await new Response(content).arrayBuffer()) });
    },
    async writeBinaryFile({ path: p, content }: { path: string; content: Uint8Array }) {
      await mkdir(path.dirname(at(p)), { recursive: true });
      await writeFile(at(p), content);
    },
    async writeTextFile({ path: p, content }: { path: string; content: string }) {
      await tools.writeBinaryFile({ path: p, content: new TextEncoder().encode(content) });
    },
    async stat({ path: p }: { path: string }) {
      try {
        const s = await stat(at(p));
        return { type: s.isFile() ? ("file" as const) : s.isDirectory() ? ("directory" as const) : ("other" as const), size: s.size };
      } catch (e) {
        if (missing(e)) return null;
        throw e;
      }
    },
    async listDirectory({ path: p }: { path: string }) {
      try {
        const list = await readdir(at(p), { withFileTypes: true });
        return list.map((d) => ({ name: d.name, type: d.isSymbolicLink() ? ("symlink" as const) : d.isFile() ? ("file" as const) : d.isDirectory() ? ("directory" as const) : ("other" as const) }));
      } catch (e) {
        if (missing(e)) return null;
        throw e;
      }
    },
    async deleteFile({ path: p }: { path: string }) {
      if (!(await tools.stat({ path: p }))) return false;
      await rm(at(p));
      return true;
    },
    async run(o: { command: string; workingDirectory?: string; env?: Record<string, string>; abortSignal?: AbortSignal; maxOutputLength?: number }) {
      const { child, exit } = launch(o, false);
      const max = o.maxOutputLength ?? Infinity;
      const out = { stdout: "", stderr: "", stdoutLength: 0, stderrLength: 0 };
      for (const k of ["stdout", "stderr"] as const) {
        child[k]!.setEncoding("utf8").on("data", (s: string) => {
          out[`${k}Length`] += s.length;
          if (out[k].length < max) out[k] = (out[k] + s).slice(0, max);
        });
      }
      const { exitCode } = await exit;
      return { exitCode, ...out };
    },
    async spawn(o: { command: string; workingDirectory?: string; env?: Record<string, string>; abortSignal?: AbortSignal; stdin?: boolean }) {
      const { child, exit, kill } = launch(o, !!o.stdin);
      return {
        pid: child.pid,
        stdout: Readable.toWeb(child.stdout!) as unknown as ReadableStream<Uint8Array>,
        stderr: Readable.toWeb(child.stderr!) as unknown as ReadableStream<Uint8Array>,
        ...(o.stdin && { stdin: Writable.toWeb(child.stdin!) as unknown as WritableStream<Uint8Array> }),
        wait: () => exit,
        kill: async () => kill(),
      };
    },
  };
  const assertLoopback = (list: ReadonlyArray<{ match: { host: string } }>) => {
    for (const t of list) if (!LOOPBACK.has(t.match.host)) throw new Error(`ローカル実行では外部のモデル（${t.match.host}）に接続できません`);
  };
  return {
    ...tools,
    id,
    defaultWorkingDirectory: work,
    ports: [],
    getPortUrl: async () => {
      throw new Error("ポートは公開しません");
    },
    getPortEndpoint: async () => {
      throw new Error("ポートは公開しません");
    },
    stop: async () => {},
    destroy: async () => rm(path.join(root, id), { recursive: true, force: true }),
    setNetworkPolicy: async () => {},
    setRequestTransformations: async (l: ReadonlyArray<{ match: { host: string } }>) => assertLoopback(l),
    addRequestTransformations: async (l: ReadonlyArray<{ match: { host: string } }>) => assertLoopback(l),
    restricted: () => tools,
  } as unknown as HarnessV1NetworkSandboxSession;
}

function pick(names: string[]) {
  return Object.fromEntries(names.filter((n) => process.env[n]).map((n) => [n, process.env[n]!]));
}
