import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
let child = spawn("codex", ["app-server"], {
  stdio: ["pipe", "pipe", "inherit"],
});
let timer = setTimeout(() => {
  child.kill();
  process.exitCode = 1;
}, 10000);
child.stdin.write(
  JSON.stringify({
    jsonrpc: "2.0",
    method: "initialize",
    id: 1,
    params: { clientInfo: { name: "singlo", version: "1.0.0" } },
  }) + "\n",
);
createInterface({ input: child.stdout }).on("line", (line) => {
  let m = JSON.parse(line);
  if (m.id === 1) {
    console.log("initialize", !!m.result);
    clearTimeout(timer);
    child.kill();
    process.exitCode = m.result ? 0 : 1;
  }
});
