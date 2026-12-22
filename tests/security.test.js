// 全ルートを自動で洗い出し、権限・他サイトからの書き込み・管理機能の露出を確かめる。
// --write を付けると、結果から docs/api.md と docs/schema.sql を作る。
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { startServer, signup, H } from "./server.js";

process.env.DATA_DIR = mkdtempSync(join(tmpdir(), "singlo-sec-"));
const { auth } = await import("../auth.js");
const { platform } = await import("../server/platform.js");
const express = (await import("express")).default;

// ---------- ルートの洗い出し ----------
const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE usage(day TEXT PRIMARY KEY, coach_calls INTEGER NOT NULL)");
const app = express();
auth(app, db);
let api;
const use = app.use.bind(app);
app.use = (p, h) => (p === "/api/v1" && (api = h), use(p, h));
platform(app, db);
const routes = api.stack.filter((l) => l.route).flatMap((l) => Object.keys(l.route.methods).map((m) => ({ method: m.toUpperCase(), path: l.route.path })));
assert.ok(routes.length > 60, "routes " + routes.length);

const s = await startServer({ port: 3971 });
try {
  const user = await signup(s.base, "plain1");
  const call = (r, cookie, extra = {}) => fetch(s.base + "/api/v1" + r.path.replace(":provider", "stripe").replace(/:\w+/g, "none"), { method: r.method, headers: { ...H, ...(cookie && { cookie }), ...extra }, body: r.method === "GET" ? undefined : "{}" });
  // 公開してよいもの。ここにないルートが未ログインで通ったら失敗
  const OPEN = new Set(["GET /config", "GET /me", "GET /legal", "GET /access", "POST /guest", "GET /plans", "GET /catalog"]);
  const table = [];
  for (const r of routes) {
    const key = r.method + " " + r.path;
    const anon = (await call(r)).status;
    let need = anon === 401 ? "ログイン" : "公開";
    if (r.path.startsWith("/admin")) {
      assert.equal(anon, 401, key);
      assert.equal((await call(r, user)).status, 403, key + " は管理者以外に403");
      need = "管理者";
    }
    if (r.path.startsWith("/billing/webhook")) {
      assert.ok([400, 401, 403, 503].includes(anon), key + " 署名なしは拒否 " + anon);
      need = "署名";
    } else if (r.method !== "GET") {
      assert.equal((await call(r, user, { "sec-fetch-site": "cross-site" })).status, 403, key + " 他サイトから");
      const h = { cookie: user, "Content-Type": "application/json" };
      assert.equal((await fetch(s.base + "/api/v1" + r.path.replace(/:\w+/g, "none"), { method: r.method, headers: h, body: "{}" })).status, 403, key + " 出どころ不明");
    }
    if (need === "公開" && r.method !== "GET" && !OPEN.has(key)) assert.ok(anon >= 400, key + " が未ログインで成功 " + anon);
    assert.ok(anon < 500 || anon === 503, key + " 未ログインで " + anon);
    table.push({ ...r, need, file: "" });
  }
  // 壊れた入力で500を出さない
  for (const r of routes) {
    if (r.path === "/me" && r.method === "DELETE") continue; // 退会は最後
    for (const body of ["[]", "null", '{"__proto__":{"x":1},"id":{"$ne":1},"name":["a"],"song":"s:999"}', "{bad"]) {
      if (r.method === "GET") break;
      const res = await fetch(s.base + "/api/v1" + r.path.replace(/:\w+/g, "%27%20OR%201=1--"), { method: r.method, headers: { ...H, cookie: user }, body });
      assert.ok(res.status < 500 || res.status === 503, `${r.method} ${r.path} ${body} → ${res.status}`);
    }
    if (r.method === "GET") {
      const res = await call({ ...r, path: r.path + "?limit=-1&q[]=a&sort=';--&page=1e999" }, user);
      assert.ok(res.status < 500 || res.status === 503, `GET ${r.path} → ${res.status}`);
    }
  }
  // 静的配信からファイルが漏れない
  for (const p of ["/server.js", "/.env", "/usage.sqlite", "/data/", "/..%2f..%2fetc/passwd", "/server/db.js", "/songdata.js", "/devhub", "/devhub/package.json"]) {
    const t = await (await fetch(s.base + p)).text();
    assert.ok(!/DatabaseSync|root:x|SQLite format|singlo-devhub|DEVHUB_/.test(t), p);
  }
  // 一般向けのアプリに、開発管理アプリの入口も手がかりもない
  if (existsSync("dist/assets")) {
    const all = readdirSync("dist", { recursive: true }).filter((f) => /\.(js|html|json|css|webmanifest)$/.test(f)).map((f) => readFileSync(join("dist", f), "utf8")).join("\n");
    assert.ok(!/devhub|HarnessAgent|codex app-server|DEVHUB/i.test(all), "配信物に開発管理アプリの手がかりがない");
    assert.ok(!/sk_live|service_account|KV_REST_API_TOKEN/.test(all));
  }
  for (const f of readdirSync("api")) assert.ok(!/devhub|codex/i.test(readFileSync("api/" + f, "utf8")), "Vercel の API に Codex の操作がない: " + f);
  // Codex を使う相談機能は、有効化していなければ動かず、点数以外を受け付けない
  assert.equal((await fetch(s.base + "/api/coach", { method: "POST", headers: { ...H, cookie: user }, body: '["rm -rf"]' })).status, 503);

  // 総当たり
  let st = 0;
  for (let i = 0; i < 25; i++) st = (await fetch(s.base + "/api/auth/login", { method: "POST", headers: H, body: '{"name":"plain1","password":"wrongwrong"}' })).status;
  assert.equal(st, 429);

  if (process.argv.includes("--write")) {
    const group = (p) => p.split("/")[1];
    const md = ["# API 仕様（/api/v1）", "", "この一覧は `node tests/security.test.js --write` が、実際に登録されているルートを呼び出した結果から作っています。", "", "- 形式は JSON。書き込みは同じサイトの画面からだけ受け付けます（`Sec-Fetch-Site: same-origin`）。", "- エラーは `{ \"error\": \"説明\", \"need\"?: \"login | plus | pro | family\" }`。`need` は、使うために必要な段階です。", "- 401 = ログインが必要、402 = プランか回数の上限、403 = 権限なし、409 = 状態が合わない、429 = 回数制限。", "- 曲・プランごとの制限は、必要な権限とは別にサーバーで確かめます（`server/access.js`）。", ""];
    for (const g of [...new Set(table.map((r) => group(r.path)))]) {
      md.push(`## ${g}`, "", "| メソッド | パス | 必要な権限 |", "|---|---|---|");
      for (const r of table.filter((x) => group(x.path) === g)) md.push(`| ${r.method} | \`/api/v1${r.path}\` | ${r.need} |`);
      md.push("");
    }
    md.push("## /api/v1 以外", "", "| メソッド | パス | 内容 |", "|---|---|---|", "| GET | `/api/health` | 死活監視 |", "| GET/POST/PUT/DELETE | `/api/auth/*` | 登録・ログイン・Google ログイン・同期データ・退会 |", "| GET/POST | `/api/rank` | みんなの人気（回数だけ。個人は保存しない） |", "| GET | `/api/youtube?q=` | YouTube Data API の検索 |", "| POST | `/api/coach` | AI相談（Pro。既定は無効で503） |", "| WS | `/api/live` ほか | ルーム・スマホマイク・リアルタイム対戦（`server/live.js`） |", "| GET | `/api/songs?id=` | Vercel 用。曲の譜面（ゲストは指定曲だけ） |", "");
    writeFileSync("docs/api.md", md.join("\n"));
    const tables = db.prepare("SELECT sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type DESC, name").all();
    writeFileSync("docs/schema.sql", "-- 移行（server/db.js）をすべて適用した後の形。node tests/security.test.js --write で更新\n" + tables.map((t) => t.sql.replace(/\s+/g, " ").replace(/, /g, ",\n  ").replace("(", "(\n  ") + ";").join("\n\n") + "\n");
  }
  console.log(`security OK: ${routes.length} routes（公開 ${table.filter((t) => t.need === "公開").length} / ログイン ${table.filter((t) => t.need === "ログイン").length} / 管理者 ${table.filter((t) => t.need === "管理者").length} / 署名 ${table.filter((t) => t.need === "署名").length}）`);
  console.log("  公開: " + table.filter((t) => t.need === "公開").map((t) => t.method + " " + t.path).join(", "));
} finally {
  await s.stop();
}
process.exit(0);
