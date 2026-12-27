import { youtubeSearch } from "./youtube-api.js";
import express from "express";
import { auth } from "./auth.js";
import { rankHandler, sqliteRank } from "./rank.js";
import { feedbackHandler, sqliteBox } from "./feedback.js";
import { officeGate, sqliteGate } from "./office.js";
import { payHandler, sqlitePay } from "./pay.js";
import { statsHandler, sqliteStats } from "./stats.js";
import { listenHandler, memoryCount, MAX } from "./listen.js";
import { spotHandler, memorySpots } from "./spots.js";
import { talkHandler } from "./talk.js";
import { songHandler, memoryCards } from "./songcard.js";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { DatabaseSync } from "node:sqlite";
const db = new DatabaseSync(process.env.DB || "usage.sqlite");
db.exec(
  "CREATE TABLE IF NOT EXISTS usage(day TEXT PRIMARY KEY, coach_calls INTEGER NOT NULL)",
);
const app = express();
let busy = false;
app.set("trust proxy", "loopback");
auth(app, db);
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
const office = officeGate(sqliteGate(db), memoryCount());
app.all("/api/office", express.json({ limit: "8kb" }), async (req, res, next) => {
  try {
    const out = await office.handler({ method: req.method, headers: req.headers, ip: req.ip, body: req.body });
    res.set("Cache-Control", "no-store").status(out.status);
    if (out.cookie) res.set("Set-Cookie", out.cookie);
    out.json ? res.json(out.json) : res.end();
  } catch (e) {
    next(e);
  }
});
const feedback = feedbackHandler(sqliteBox(db), memoryCount(), office.owner);
app.all("/api/feedback", express.json({ limit: "8kb" }), async (req, res, next) => {
  try {
    const out = await feedback({ method: req.method, headers: req.headers, ip: req.ip, body: req.body, query: req.query });
    res.set("Cache-Control", "no-store").status(out.status);
    out.json ? res.json(out.json) : res.end();
  } catch (e) {
    next(e);
  }
});
const pay = payHandler(sqlitePay(db), memoryCount(), office.owner);
app.all("/api/pay", express.text({ type: () => true, limit: "256kb" }), async (req, res, next) => {
  try {
    let body; if (req.method === "POST" && !req.headers["stripe-signature"]) try { body = JSON.parse(req.body); } catch { return res.status(400).end(); }
    const out = await pay({ method: req.method, headers: req.headers, ip: req.ip, body, raw: typeof req.body === "string" ? req.body : "", query: req.query });
    res.set("Cache-Control", "no-store").status(out.status);
    out.json ? res.json(out.json) : res.end();
  } catch (e) {
    next(e);
  }
});
const stats = statsHandler(sqliteStats(db), memoryCount(), office.owner);
app.all("/api/stats", express.json({ limit: "4kb" }), async (req, res, next) => {
  try {
    const out = await stats({ method: req.method, headers: req.headers, ip: req.ip, body: req.body, query: req.query });
    res.set("Cache-Control", "no-store").status(out.status);
    out.json ? res.json(out.json) : res.end();
  } catch (e) {
    next(e);
  }
});
const spot = spotHandler(memorySpots(), memoryCount());
app.all("/api/spot", express.json({ limit: "1kb" }), async (req, res, next) => {
  try {
    const out = await spot({ method: req.method, headers: req.headers, ip: req.ip, query: req.query, body: req.body });
    res.set("Cache-Control", "no-store").status(out.status);
    out.json ? res.json(out.json) : res.end();
  } catch (e) {
    next(e);
  }
});
const card = songHandler(memoryCards(), memoryCount()), talk = talkHandler(memoryCards(), memoryCount());
app.all("/api/talk", express.json({ limit: "1kb" }), async (req, res, next) => {
  try {
    const out = await talk({ method: req.method, headers: req.headers, ip: req.ip, body: req.body });
    res.set("Cache-Control", "no-store").status(out.status);
    out.json ? res.json(out.json) : res.end();
  } catch (e) {
    next(e);
  }
});
app.all("/api/song", express.json({ limit: "1kb" }), async (req, res, next) => {
  try {
    const out = await card({ method: req.method, headers: req.headers, ip: req.ip, body: req.body });
    res.set("Cache-Control", "no-store").status(out.status);
    out.json ? res.json(out.json) : res.end();
  } catch (e) {
    next(e);
  }
});
const listen = listenHandler(memoryCount());
app.all("/api/listen", express.raw({ type: "application/octet-stream", limit: MAX }), async (req, res, next) => {
  try {
    const out = await listen({ method: req.method, headers: req.headers, ip: req.ip, body: req.body });
    res.set("Cache-Control", "no-store").status(out.status);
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
  if (busy) return res.sendStatus(429);
  busy = true;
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
youtubeSearch(app, { count: memoryCount() });
app.get("/zero", (req, res) => res.redirect("/" + (req.originalUrl.match(/\?.*/)?.[0] || ""))); // 前のURL
app.use(express.static("dist"));
app.use((req, res, next) => (req.method === "GET" && !req.path.startsWith("/api/") ? res.status(404).sendFile("404.html", { root: "dist" }) : next())); // 本番（Vercel）と同じ、見つからないときのページ
const server = app.listen(process.env.PORT || 3000, "0.0.0.0");
import { WebSocketServer } from "ws";
import { randomUUID } from "node:crypto";
const rooms = new Map();
const ws = new WebSocketServer({
  server,
  path: "/api/remote",
  maxPayload: 256,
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
