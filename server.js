import { youtubeSearch } from "./youtube-api.js";
import express from "express";
import { auth } from "./auth.js";
import { rankHandler, sqliteRank } from "./rank.js";
import { platform } from "./server/platform.js";
import { live } from "./server/live.js";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { APP_ENV, DB_PATH } from "./server/env.js";
mkdirSync(dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
db.exec(
  "CREATE TABLE IF NOT EXISTS usage(day TEXT PRIMARY KEY, coach_calls INTEGER NOT NULL)",
);
const app = express();
let busy = false;
app.disable("x-powered-by");
// セキュリティ用のヘッダー（マイクと画面共有は自分のページだけ、他サイトへの埋め込みは禁止）
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "SAMEORIGIN",
    "Permissions-Policy": "microphone=(self), display-capture=(self), camera=(), geolocation=()",
    "Cross-Origin-Opener-Policy": "same-origin-allow-popups",
  });
  if (APP_ENV === "production") res.set("Strict-Transport-Security", "max-age=31536000");
  next();
});
app.set("trust proxy", "loopback");
let P;
auth(app, db, { onRemove: (id) => P.social.deleteUser(id) });
P = platform(app, db);
const rank = rankHandler(sqliteRank(db));
app.all("/api/rank", express.json({ limit: "2kb" }), async (req, res, next) => {
  try {
    const out = await rank({
      method: req.method,
      headers: req.headers,
      ip: req.ip,
      body: req.body,
    });
    res.set("Cache-Control", "no-store").status(out.status || 200);
    out.json ? res.json(out.json) : res.end();
  } catch (e) {
    next(e);
  }
});
app.use(express.json({ limit: "1kb" }));
app.post("/api/coach", (req, res) => {
  if (process.env.CODEX_ENABLED !== "1") return res.sendStatus(503);
  if (
    req.headers["sec-fetch-site"] !== "same-origin" ||
    !Array.isArray(req.body) ||
    req.body.length !== 7 ||
    !req.body.every(
      (v, i) =>
        Number.isFinite(v) && v >= 0 && v <= [40, 15, 15, 15, 10, 5, 1][i],
    )
  )
    return res.sendStatus(400);
  // AI相談は高度AIボイトレの機能。プランと1日の回数をサーバーで確かめる（外部AIの費用がかかるため）
  const user = P.c.user(req);
  const need = P.access.missing(user, "trainerPro");
  if (need) return res.status(need === "login" ? 401 : 402).json({ need });
  try {
    P.commerce.quota(user, "trainer", "trainerPerDay");
  } catch (e) {
    return res.status(e.status || 500).json({ error: e.message });
  }
  if (busy) return res.sendStatus(429);
  busy = true;
  P.c.count(user.id, "trainer");
  P.c.count(user.id, "trainer_ai");
  db.exec(
    "INSERT INTO usage VALUES(date('now'),1) ON CONFLICT(day) DO UPDATE SET coach_calls=coach_calls+1",
  );
  let child = spawn("codex", ["app-server"], {
      stdio: ["pipe", "pipe", "ignore"],
    }),
    out = "",
    timer = setTimeout(() => finish(504), 45000),
    finished = false;
  function finish(code) {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    child.kill();
    busy = false;
    res.status(code).json({ text: out });
  }
  child.on("error", () => finish(503));
  child.on("exit", () => finish(502));
  child.stdin.on("error", () => finish(502));
  function send(id, method, params) {
    child.stdin.write(
      JSON.stringify({ id, method, params, jsonrpc: "2.0" }) + "\n",
    );
  }
  send(1, "initialize", { clientInfo: { name: "singlo", version: "1.0.0" } });
  createInterface({ input: child.stdout }).on("line", (line) => {
    let m;
    try {
      m = JSON.parse(line);
    } catch {
      return;
    }
    if (m.error) return finish(502);
    if (m.id === 1) {
      send(undefined, "initialized", {});
      send(2, "thread/start", {
        sandbox: "read-only",
        approvalPolicy: "never",
        ephemeral: true,
      });
    }
    if (m.id === 2 && m.result?.thread)
      send(3, "turn/start", {
        threadId: m.result.thread.id,
        input: [
          {
            type: "text",
            text:
              "ツール使用禁止。日本語でボイトレ提案を100字以内。診断禁止。音程40、リズム15、安定15、抑揚15、持続10、語尾5の点数と発声率0-1。発声率が低いときは入力確認を優先。" +
              JSON.stringify(req.body),
            text_elements: [],
          },
        ],
      });
    if (m.method === "item/completed" && m.params.item.type === "agentMessage")
      out = m.params.item.text;
    if (m.method === "turn/completed") finish(out ? 200 : 502);
  });
});
// ゲストが検索できるのは指定曲だけ（それ以外の動画検索はログインが必要）
youtubeSearch(app, async (req, q) => P.access.songMissing(P.c.user(req), "h:" + q));
app.use(express.static("dist"));
const server = app.listen(process.env.PORT || 3000, "0.0.0.0");
import { WebSocketServer } from "ws";
// WebSocket は2種類（旧リモコン /api/remote と部屋 /api/live）。パスで振り分ける（同じ server に直接付けると互いに 400 を返すため）
const liveRooms = live(null, { may: (req, feature) => P.access.missing(P.c.user(req), feature) });
import { randomUUID } from "node:crypto";
const rooms = new Map();
const ws = new WebSocketServer({ noServer: true, maxPayload: 256 });
server.on("upgrade", (req, socket, head) => {
  const path = new URL(req.url, "http://x").pathname;
  const target = path === "/api/remote" ? ws : path === "/api/live" ? liveRooms.wss : null;
  if (!target) return socket.destroy();
  target.handleUpgrade(req, socket, head, (c) => target.emit("connection", c, req));
});
ws.on("connection", (client, req) => {
  client.on("error", () => client.terminate());
  if (
    !req.headers.origin ||
    !["http://", "https://"].some(
      (x) => req.headers.origin === x + req.headers.host,
    )
  )
    return client.close();
  let room,
    host = false,
    last = 0;
  const timer = setTimeout(() => client.close(), 15 * 60 * 1000);
  client.on("message", (buf) => {
    let msg = String(buf);
    if (!room) {
      if (msg === "new" && rooms.size < 100) {
        host = true;
        room = { id: randomUUID(), owner: client, users: new Set() };
        rooms.set(room.id, room);
        client.send(room.id);
      } else {
        room = rooms.get(msg);
        if (!room || room.users.size >= 8) {
          room = null;
          return client.close();
        }
        room.users.add(client);
        client.send("ok");
        room.owner.send("count" + room.users.size);
      }
    } else if (
      !host &&
      Date.now() - last > 150 &&
      /^(add([0-9]|1[0-9]|2[01])|pause|up|down)$/.test(msg)
    ) {
      last = Date.now();
      room.owner.send(msg);
    }
  });
  client.on("close", () => {
    clearTimeout(timer);
    if (!room) return;
    if (host) {
      rooms.delete(room.id);
      for (let c of room.users) c.close();
    } else {
      room.users.delete(client);
      room.owner.send("count" + room.users.size);
    }
  });
});
