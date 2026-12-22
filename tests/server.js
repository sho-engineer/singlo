// 一時フォルダーのDBで、独立したサーバーを起動する（ほかのテストや手元のデータに触れない）
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
export async function startServer({ port, env = {} }) {
  const dir = mkdtempSync(join(tmpdir(), "singlo-test-"));
  const child = spawn(process.execPath, ["server.js"], { cwd: new URL("..", import.meta.url).pathname, env: { PATH: process.env.PATH, PORT: String(port), DB: join(dir, "t.sqlite"), DATA_DIR: join(dir, "data"), ADMIN_USERS: "boss1", ...env }, stdio: ["ignore", "ignore", "pipe"] });
  let err = "";
  child.stderr.on("data", (d) => (err += d));
  const base = "http://127.0.0.1:" + port;
  for (let i = 0; ; i++) {
    if (await fetch(base + "/api/health").then((r) => r.ok, () => false)) break;
    if (i > 100) throw Error("起動しません: " + err);
    await new Promise((r) => setTimeout(r, 100));
  }
  return { base, dir, pid: child.pid, stop: () => new Promise((r) => (child.once("exit", r), child.kill())) };
}
export const H = { "Content-Type": "application/json", "sec-fetch-site": "same-origin" };
export async function signup(base, name) {
  const r = await fetch(base + "/api/auth/signup", { method: "POST", headers: H, body: JSON.stringify({ name, password: "password123" }) });
  if (!r.ok) throw Error("signup " + r.status + " " + (await r.text()));
  const cookie = r.headers.getSetCookie()[0].split(";")[0];
  const legal = await (await fetch(base + "/api/v1/legal")).text();
  await fetch(base + "/api/v1/me/consent", { method: "POST", headers: { ...H, cookie }, body: legal });
  return cookie;
}
