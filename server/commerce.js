// 商用化: 楽曲カタログと権利（地域・期間・用途）、プラン、決済アダプター、利用上限、原価、KPI。
// 実際の課金はしない。決済は「テスト決済」アダプターだけが動き、本番アダプター（Stripe）はキーがある時だけ接続扱い。
import { testPaymentsAllowed } from "./env.js";
import { createHmac, timingSafeEqual } from "node:crypto";
import { songs } from "../music.js";
import { PLAN_DEFAULTS, TIERS } from "../accessdefs.js";
import { day, month, id, fail, now } from "./core.js";

// 原価の単価（円）。管理画面から変更できる。初期値は目安で、実契約の価格ではない。
export const DEFAULT_COSTS = {
  storagePerGBMonth: 3.5,
  egressPerGB: 13,
  aiTrainerCall: 0.6,
  jobCpuSecond: 0.002,
  songRoyaltyPerPlay: 0,
};
export const USES = ["play", "score", "lyrics", "record", "share", "duet", "battle", "cup", "offline"];

export const songKey = (s) => "s:" + s.id;
export function songInfo(key) {
  const m = /^s:(\d+)$/.exec(key || "");
  const s = m && songs[+m[1]];
  return s ? { key, title: s.title, artist: s.artist, seconds: (s.end * 60) / s.bpm } : null;
}

export function commerce(c) {
  const { db } = c;
  // 内蔵曲（パブリックドメイン）を権利情報つきでカタログに登録
  const seed = db.prepare(
    "INSERT OR IGNORE INTO catalog(song_key, title, artist, rights_holder, license, regions, permissions, source, status, updated) VALUES(?, ?, ?, ?, ?, ?, ?, ?, 'active', ?)",
  );
  for (const s of songs)
    seed.run(
      songKey(s),
      s.title,
      s.artist,
      "Public domain（編曲・音源は SINGLO が合成）",
      "public-domain",
      JSON.stringify(["*"]),
      JSON.stringify(Object.fromEntries(USES.map((u) => [u, true]))),
      "built-in",
      now(),
    );

  function license(key) {
    const r = db.prepare("SELECT * FROM catalog WHERE song_key = ?").get(key);
    return r && { ...r, regions: JSON.parse(r.regions), permissions: JSON.parse(r.permissions) };
  }
  // 配信可否: 有効・地域・期間・用途がそろったときだけ true
  function playable(key, region, use = "play", t = now()) {
    const l = license(key);
    if (!l || l.status !== "active") return false;
    if (!l.regions.includes("*") && !l.regions.includes(region || "")) return false;
    if (l.valid_from && t < l.valid_from) return false;
    if (l.valid_to && t > l.valid_to) return false;
    return l.permissions[use] === true;
  }
  // プランの定義: 初期値（accessdefs.js）に管理画面の設定を重ねる
  function plans() {
    const saved = c.setting("plans", {});
    return Object.fromEntries(Object.entries(PLAN_DEFAULTS).map(([k, v]) => [k, { ...v, ...saved[k], limits: { ...v.limits, ...saved[k]?.limits } }]));
  }
  // 契約が有効な間だけ有料プラン（期限切れ・解約後は Free に戻る）
  function ownPlan(uid) {
    const s = db.prepare("SELECT plan, status, period_end FROM subscriptions WHERE user = ?").get(uid);
    return s && s.status === "active" && (!s.period_end || s.period_end > now()) && TIERS.includes(s.plan) ? s.plan : "free";
  }
  function plan(u) {
    const all = plans();
    if (!u || u.guest) return { id: "free", ...all.free };
    let p = ownPlan(u.id);
    if (u.family_owner && ownPlan(u.family_owner) === "family") p = "family";
    return { id: p, ...all[p] };
  }
  // 利用上限: 超えたら 402。数えるのは実際に使った分だけ
  function quota(u, metric, limitKey) {
    const lim = plan(u).limits[limitKey];
    if (c.used(u.id, metric) >= lim)
      fail(402, `今日の上限（${lim}回）に達しました。プランを上げると増やせます`);
  }

  // --- 決済アダプター ---
  const providers = {
    // テスト用: 実際のお金は動かない。署名つき Webhook でサブスクリプション状態を変える
    test: {
      get connected() {
        return testPaymentsAllowed();
      },
      label: "テスト決済（実際の課金なし）",
      checkout(u, planId) {
        const session = id(10);
        c.setSetting("checkout:" + session, { user: u.id, plan: planId, at: now() });
        return { url: "/billing/test-checkout.html?session=" + session, session, test: true };
      },
      verify(req) {
        const secret = process.env.TEST_WEBHOOK_SECRET || "singlo-test-webhook";
        const sig = String(req.headers["x-singlo-signature"] || "");
        const want = createHmac("sha256", secret).update(req.rawBody || "").digest("hex");
        return sig.length === want.length && timingSafeEqual(Buffer.from(sig), Buffer.from(want));
      },
    },
    // 本番用: STRIPE_SECRET_KEY が設定されたときだけ有効（未設定時は「未接続」と表示）
    stripe: {
      get connected() {
        return !!process.env.STRIPE_SECRET_KEY && !!process.env.STRIPE_WEBHOOK_SECRET;
      },
      label: "Stripe",
      async checkout(u, planId) {
        if (!this.connected) fail(503, "Stripe は未接続です（契約とキーの設定が必要）");
        const price = process.env["STRIPE_PRICE_" + planId.toUpperCase()];
        if (!price) fail(503, "Stripe の価格 ID が未設定です");
        const body = new URLSearchParams({
          mode: "subscription",
          "line_items[0][price]": price,
          "line_items[0][quantity]": "1",
          client_reference_id: String(u.id),
          "metadata[user]": String(u.id),
          "metadata[plan]": planId,
          "subscription_data[metadata][user]": String(u.id),
          "subscription_data[metadata][plan]": planId,
          success_url: (process.env.PUBLIC_URL || "") + "/?billing=done",
          cancel_url: (process.env.PUBLIC_URL || "") + "/?billing=cancel",
        });
        const r = await fetch("https://api.stripe.com/v1/checkout/sessions", {
          method: "POST",
          headers: { Authorization: "Bearer " + process.env.STRIPE_SECRET_KEY },
          body,
        });
        if (!r.ok) fail(502, "Stripe エラー");
        const j = await r.json();
        return { url: j.url, session: j.id, test: false };
      },
      verify(req) {
        // Stripe-Signature: t=...,v1=...
        const head = String(req.headers["stripe-signature"] || "");
        const t = /t=(\d+)/.exec(head)?.[1],
          v1 = /v1=([0-9a-f]+)/.exec(head)?.[1];
        if (!t || !v1 || !process.env.STRIPE_WEBHOOK_SECRET) return false;
        const want = createHmac("sha256", process.env.STRIPE_WEBHOOK_SECRET)
          .update(t + "." + (req.rawBody || ""))
          .digest("hex");
        return v1.length === want.length && timingSafeEqual(Buffer.from(v1), Buffer.from(want));
      },
    },
  };
  const providerName = () => (process.env.PAYMENT_PROVIDER === "stripe" ? "stripe" : "test");

  function setPlan(userId, planId, provider, status, periodEnd, externalId, test) {
    db.prepare(
      "INSERT INTO subscriptions VALUES(?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(user) DO UPDATE SET plan = excluded.plan, provider = excluded.provider, status = excluded.status, period_end = excluded.period_end, external_id = excluded.external_id, test = excluded.test, updated = excluded.updated",
    ).run(userId, planId, provider, status, periodEnd, externalId, test ? 1 : 0, now());
    db.prepare("UPDATE users SET plan = ? WHERE id = ?").run(status === "active" ? planId : "free", userId);
  }

  function costs(from = month() + "-01") {
    const unit = { ...DEFAULT_COSTS, ...c.setting("costs", {}) };
    const sum = (metric) =>
      db.prepare("SELECT coalesce(sum(n), 0) n FROM usage_counters WHERE metric = ? AND day >= ?").get(metric, from).n;
    const storageBytes = db.prepare("SELECT coalesce(sum(bytes), 0) b FROM media").get().b;
    const lines = [
      { item: "保存容量（録音）", qty: storageBytes / 1e9, unit: "GB・月", price: unit.storagePerGBMonth },
      { item: "配信の通信量", qty: sum("egress_bytes") / 1e9, unit: "GB", price: unit.egressPerGB },
      { item: "AIボイストレーナー（外部AI）", qty: sum("trainer_ai"), unit: "回", price: unit.aiTrainerCall },
      { item: "音声処理ジョブ", qty: sum("job_cpu_s"), unit: "CPU秒", price: unit.jobCpuSecond },
      { item: "楽曲使用料", qty: sum("plays_licensed"), unit: "再生", price: unit.songRoyaltyPerPlay },
    ].map((l) => ({ ...l, yen: +(l.qty * l.price).toFixed(2) }));
    return { from, unit, lines, total: +lines.reduce((s, l) => s + l.yen, 0).toFixed(2) };
  }

  function kpi() {
    const d = (n) => day(now() - n * 864e5);
    const active = (from) =>
      db.prepare("SELECT count(DISTINCT user) n FROM activity WHERE day >= ?").get(from).n;
    const users = db.prepare("SELECT count(*) n, sum(guest) g FROM users").get();
    const signups7 = db.prepare("SELECT count(*) n FROM users WHERE created >= ?").get(now() - 7 * 864e5).n;
    // D1 継続率: 8〜2日前に登録した人のうち、登録翌日に来た人の割合
    const cohort = db
      .prepare("SELECT id, created FROM users WHERE created BETWEEN ? AND ?")
      .all(now() - 8 * 864e5, now() - 2 * 864e5);
    const back = cohort.filter((u) =>
      db.prepare("SELECT 1 FROM activity WHERE user = ? AND day = ?").get(u.id, day(u.created + 864e5)),
    ).length;
    const subs = db.prepare("SELECT plan, test, count(*) n FROM subscriptions WHERE status = 'active' GROUP BY plan, test").all();
    const mrr = (test) =>
      subs.filter((s) => !!s.test === test).reduce((t, s) => t + (plans()[s.plan]?.price || 0) * s.n, 0);
    return {
      users: users.n,
      guests: users.g || 0,
      dau: active(d(0)),
      wau: active(d(6)),
      mau: active(d(29)),
      signups7,
      d1Retention: cohort.length ? back / cohort.length : null,
      scores7: db.prepare("SELECT count(*) n FROM scores WHERE created >= ?").get(now() - 7 * 864e5).n,
      avgScore7: db.prepare("SELECT avg(total) a FROM scores WHERE created >= ? AND flagged = 0").get(now() - 7 * 864e5).a,
      flagged7: db.prepare("SELECT count(*) n FROM scores WHERE created >= ? AND flagged = 1").get(now() - 7 * 864e5).n,
      subscriptions: subs,
      mrrReal: mrr(false),
      mrrTest: mrr(true),
      openReports: db.prepare("SELECT count(*) n FROM reports WHERE status = 'open'").get().n,
    };
  }

  function routes(r, wrap) {
    r.get(
      "/catalog",
      wrap((req) => {
        const u = c.user(req);
        const region = String(req.query.region || u?.country || "JP");
        const rows = db.prepare("SELECT * FROM catalog ORDER BY song_key").all();
        return {
          region,
          songs: rows.map((x) => ({
            key: x.song_key,
            title: x.title,
            artist: x.artist,
            license: x.license,
            rights: x.rights_holder,
            playable: playable(x.song_key, region),
          })),
        };
      }),
    );
    r.get(
      "/plans",
      wrap((req) => {
        const u = c.user(req);
        const p = providers[providerName()];
        return {
          plans: Object.entries(plans()).map(([k, v]) => ({ id: k, ...v })),
          current: u ? plan(u) : null,
          subscription: u ? db.prepare("SELECT plan, provider, status, period_end, test FROM subscriptions WHERE user = ?").get(u.id) || null : null,
          provider: { id: providerName(), label: p.label, connected: p.connected },
          stripe: { connected: providers.stripe.connected },
          usage: u
            ? {
                uploads: c.used(u.id, "upload"),
                trainer: c.used(u.id, "trainer"),
                jobs: c.used(u.id, "job"),
                storageMB: +(db.prepare("SELECT coalesce(sum(bytes),0) b FROM media WHERE owner = ?").get(u.id).b / 1e6).toFixed(2),
              }
            : null,
        };
      }),
    );
    r.post(
      "/billing/checkout",
      wrap(async (req) => {
        const u = c.need(req);
        if (u.guest) fail(403, "ゲストはプランを変更できません。アカウント登録をしてください");
        const planId = req.body?.plan;
        if (!Object.hasOwn(PLAN_DEFAULTS, String(planId)) || planId === "free") fail(400);
        c.limit("checkout:" + u.id, 5, 60);
        const p = providers[providerName()];
        if (!p.connected) fail(503, "決済が設定されていません（" + p.label + "）");
        const out = await p.checkout(u, planId);
        c.audit(u.id, "billing.checkout", planId, { provider: providerName(), test: out.test });
        return out;
      }),
    );
    // テスト決済の「支払う」ボタン: テスト用 Webhook を同じ署名方式で発行して処理する
    r.post(
      "/billing/test/complete",
      wrap((req) => {
        if (providerName() !== "test" || !testPaymentsAllowed()) fail(404);
        const u = c.need(req);
        const s = c.setting("checkout:" + req.body?.session, null);
        if (!s || s.user !== u.id) fail(404, "決済セッションが見つかりません");
        const event = { id: "evt_test_" + req.body.session, type: "subscription.activated", user: u.id, plan: s.plan };
        handleEvent(event, "test");
        return { ok: true, plan: s.plan, test: true };
      }),
    );
    r.post(
      "/billing/cancel",
      wrap((req) => {
        const u = c.need(req);
        const sub = db.prepare("SELECT * FROM subscriptions WHERE user = ?").get(u.id);
        if (!sub) fail(404);
        if (sub.provider === "stripe" && !sub.test) fail(501, "Stripe の解約はカスタマーポータルから行います（未接続）");
        handleEvent({ id: "evt_cancel_" + id(6), type: "subscription.canceled", user: u.id, plan: sub.plan }, sub.provider);
        return { ok: true };
      }),
    );
    r.post(
      "/billing/webhook/:provider",
      wrap((req) => {
        const name = req.params.provider;
        const p = providers[name];
        if (!p) fail(404);
        if (!p.verify(req)) fail(400, "署名が正しくありません");
        const e = JSON.parse(req.rawBody || "{}");
        if (name === "stripe") {
          // Stripe のイベントを共通形式へ
          const obj = e.data?.object || {};
          const userId = Number(obj.client_reference_id || obj.metadata?.user);
          const type =
            e.type === "checkout.session.completed" || (e.type === "customer.subscription.updated" && ["active", "trialing"].includes(obj.status))
              ? "subscription.activated"
              : e.type === "customer.subscription.deleted" || e.type === "customer.subscription.updated"
                ? "subscription.canceled"
                : null;
          if (!type || !userId || !obj.metadata?.plan) return { ignored: true };
          return handleEvent({ id: e.id, type, user: userId, plan: obj.metadata?.plan, external: obj.subscription || obj.id }, name);
        }
        return handleEvent(e, name);
      }),
    );
  }
  // 決済イベントの処理（同じイベント ID は1回だけ）
  function handleEvent(e, provider) {
    const fresh = db
      .prepare("INSERT OR IGNORE INTO payment_events VALUES(?, ?, ?, ?, ?, ?)")
      .run(String(e.id), provider, String(e.type), e.user ?? null, JSON.stringify(e), now()).changes;
    if (!fresh) return { duplicate: true };
    const test = provider === "test";
    if (e.type === "subscription.activated" && Object.hasOwn(PLAN_DEFAULTS, String(e.plan)))
      setPlan(e.user, e.plan, provider, "active", now() + 30 * 864e5, e.external || null, test);
    if (e.type === "subscription.canceled") setPlan(e.user, e.plan || "free", provider, "canceled", now(), null, test);
    c.audit(null, "billing." + e.type, e.user, { provider, plan: e.plan, test });
    return { ok: true };
  }

  return { routes, playable, license, plan, plans, ownPlan, quota, costs, kpi, providers, handleEvent, setPlan };
}
