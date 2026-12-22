// /api/v1 の組み立て。各機能のルートをまとめ、共通のエラー処理・書き込み保護・監視を付ける。
import express from "express";
import { migrate } from "./db.js";
import { core, HttpError } from "./core.js";
import { commerce as makeCommerce } from "./commerce.js";
import { access as makeAccess } from "./access.js";
import { family as makeFamily } from "./family.js";
import { game as makeGame } from "./game.js";
import { scores as makeScores } from "./scores.js";
import { social as makeSocial } from "./social.js";
import { media as makeMedia } from "./media.js";
import { jobs as makeJobs } from "./jobs.js";
import { admin as makeAdmin } from "./admin.js";
import { CURRENT, ALGOS } from "../algos.js";

import { APP_ENV, checkEnv } from "./env.js";
export { APP_ENV };
export const VERSION = "2.0.0";

export function platform(app, db) {
  checkEnv();
  const schema = migrate(db);
  const c = core(db);
  // 管理者: 環境変数 ADMIN_USERS（カンマ区切りのユーザー名）を起動時に反映
  for (const name of (process.env.ADMIN_USERS || "").split(",").map((s) => s.trim()).filter(Boolean))
    db.prepare("UPDATE users SET role = 'admin' WHERE name = ?").run(name);
  const commerce = makeCommerce(c);
  const access = (c.access = makeAccess(c, commerce));
  const game = makeGame(c);
  const scores = makeScores(c, commerce, game);
  let social;
  const jobs = makeJobs(c, { social: () => social, commerce: () => commerce });
  social = makeSocial(c, { commerce, award: game.award });
  social.sweepGuests();
  const media = makeMedia(c, { commerce, game });
  const family = makeFamily(c, { commerce, scores });
  const admin = makeAdmin(c, { commerce, scores, jobs });

  const r = express.Router();
  r.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    // 他サイトからの書き込みを拒否（Webhook は署名で確認するので除く）
    if (req.method !== "GET" && !req.path.startsWith("/billing/webhook/") && req.headers["sec-fetch-site"] !== "same-origin")
      return res.status(403).json({ error: "forbidden" });
    next();
  });
  // Webhook は署名検証のため生の本文を残す
  r.use("/billing/webhook", express.text({ type: "*/*", limit: "256kb" }), (req, res, next) => {
    req.rawBody = typeof req.body === "string" ? req.body : "";
    next();
  });
  r.use(express.json({ limit: "256kb" }));
  const raw = express.raw({ type: "audio/*", limit: "25mb" });
  const wrap = (fn) => async (req, res, next) => {
    try {
      const out = await fn(req, res);
      if (!res.headersSent) res.json(out ?? { ok: true });
    } catch (e) {
      next(e);
    }
  };
  r.get(
    "/config",
    wrap(() => ({
      env: APP_ENV,
      version: VERSION,
      schema,
      algo: { current: CURRENT, versions: Object.fromEntries(Object.entries(ALGOS).map(([k, v]) => [k, v.label])) },
      payment: { provider: commerce.providers[process.env.PAYMENT_PROVIDER === "stripe" ? "stripe" : "test"].label, stripeConnected: commerce.providers.stripe.connected },
      ai: { trainer: process.env.CODEX_ENABLED === "1" ? "connected" : "not-connected" },
      google: !!process.env.GOOGLE_CLIENT_ID,
    })),
  );
  social.routes(r, wrap);
  scores.routes(r, wrap);
  game.routes(r, wrap);
  media.routes(r, wrap, raw);
  jobs.routes(r, wrap);
  commerce.routes(r, wrap);
  access.routes(r, wrap);
  family.routes(r, wrap);
  admin.routes(r, wrap);
  r.use((req, res) => res.status(404).json({ error: "not found" }));
  const logError = db.prepare("INSERT INTO errors(route, message, created) VALUES(?, ?, ?)");
  r.use((e, req, res, next) => {
    const status = e instanceof HttpError ? e.status : e.type === "entity.too.large" ? 413 : e.status === 400 ? 400 : 500;
    const known = e instanceof HttpError;
    if (!known && status >= 500) {
      logError.run(req.method + " " + req.path, String(e.stack || e.message).slice(0, 2000), Date.now());
      console.error("api", req.method, req.path, e.message);
    }
    res.status(status).json({ error: !known && status >= 500 ? "サーバーで問題が起きました" : e.message, ...(e.need && { need: e.need }) });
  });
  app.use("/api/v1", r);

  // 死活監視
  app.get("/api/health", (req, res) => {
    try {
      db.prepare("SELECT 1").get();
      res.json({ ok: true, env: APP_ENV, version: VERSION, schema, uptime: Math.round(process.uptime()) });
    } catch (e) {
      res.status(503).json({ ok: false });
    }
  });
  return { c, commerce, access, family, game, scores, social, media, jobs, admin };
}
