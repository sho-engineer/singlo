// すべてのテストを、一時DBのサーバーに対して順に実行し、結果を docs/test-results.md に書く。
// 使い方: npm run build && npm run test:all （ポート3000が空いていること。--no-write で結果ファイルを書かない）
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startServer } from "../tests/server.js";
import { encodeWav } from "../audio/dsp.js";

if (await fetch("http://127.0.0.1:3000").then(() => true, () => false)) throw Error("ポート3000が使用中です。止めてから実行してください");
// 仮想マイク用の音階（YouTube採点のテストで使う）
const sr = 48000, notes = [60, 62, 64, 65, 67, 65, 64, 62], len = Math.round(sr * 0.6), x = new Float32Array(len * 32);
for (let k = 0, ph = 0; k < 32; k++) {
  const f = 440 * 2 ** ((notes[k % 8] - 69) / 12);
  for (let i = 0; i < len; i++) {
    ph += (2 * Math.PI * f) / sr;
    x[k * len + i] = i < sr * 0.5 ? (0.3 * (0.7 + 0.3 * Math.sin((i / sr) * 2)) * (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.2 * Math.sin(3 * ph))) / 1.6 : 0;
  }
}
const wav = join(mkdtempSync(join(tmpdir(), "singlo-wav-")), "sing.wav");
writeFileSync(wav, Buffer.from(encodeWav([x], sr)));

const files = [...readdirSync(".").filter((f) => f === "test.js" || f.endsWith(".test.js")), ...readdirSync("tests").filter((f) => f.endsWith(".test.js")).map((f) => "tests/" + f)].sort();
const s = await startServer({ port: 3000, env: { ADMIN_USERS: "admin1" } });
const rows = [];
try {
  for (const f of files) {
    const t = Date.now();
    const r = spawnSync(process.execPath, ["--no-warnings", f], { encoding: "utf8", timeout: 420000, env: { ...process.env, SING_WAV: wav } });
    const ok = r.status === 0;
    rows.push([f, ok, ((Date.now() - t) / 1000).toFixed(1)]);
    console.log((ok ? "合格 " : "失敗 ") + f + " " + rows.at(-1)[2] + "秒");
    if (!ok) console.log((r.stdout + r.stderr).slice(-3000));
  }
} finally {
  await s.stop();
}
const bad = rows.filter((r) => !r[1]).length;
if (!process.argv.includes("--no-write"))
  writeFileSync("docs/test-results.md", ["# テスト結果（自動生成）", "", `- 実行: ${new Date().toISOString()} / Node ${process.version} / 仮想マイク・ヘッドレス Chromium`, `- 結果: ${rows.length - bad} / ${rows.length} 合格`, `- 対象の画面: dist/index.html ${createHash("sha256").update(readFileSync("dist/index.html")).digest("hex").slice(0, 12)}`, "", "| テスト | 結果 | 秒 |", "|---|---|---|", ...rows.map(([f, ok, sec]) => `| \`${f}\` | ${ok ? "合格" : "**失敗**"} | ${sec} |`), ""].join("\n"));
process.exit(bad ? 1 : 0);
