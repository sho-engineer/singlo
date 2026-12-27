// 応援パックの支払い。カードの番号・氏名・メールはStripeの画面だけで扱い、ここには来ない。
// 買った人には「応援コード」を渡す。保存するのは、コードのハッシュ、支払いの番号と金額、のせたい名前だけ
// 売り場が開く条件: STRIPE_SECRET_KEY・STRIPE_WEBHOOK_SECRET・SHOP_SELLER・SHOP_MAIL がそろい、本物の鍵なら SHOP_OPEN=1 もあること
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { PLANS, NAME_MAX, planOf, levelFor, yen } from "./rpg/plans.js";
const ABC = "0123456789ABCDEFGHJKMNPQRSTVWXYZ", SID = /^cs_(test|live)_[A-Za-z0-9]{10,120}$/, API = "https://api.stripe.com";
const sha = (x) => createHash("sha256").update(x).digest("hex");
export const newCode = () => [...randomBytes(12)].map((b) => ABC[b % 32]).join("").replace(/(.{4})(?=.)/g, "$1-");
export const tidy = (x) => { if (typeof x !== "string" || x.length > 40) return null; const s = x.normalize("NFKC").toUpperCase().replace(/[^0-9A-Z]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1"); return s.length === 12 && [...s].every((c) => ABC.includes(c)) ? s : null; };
const hashOf = (code) => { const c = tidy(code); return c && sha("support:" + c).slice(0, 40); };
const nameIn = (x) => [...(typeof x === "string" ? x : "").slice(0, 400).normalize("NFC").replace(/[\p{C}\p{Zl}\p{Zp}]/gu, "").replace(/\s+/g, " ").trim()].slice(0, NAME_MAX).join("");
// 署名は、届いた文をそのまま使って確かめる。5分より古いものは受けとらない
export function signed(raw, header, secret, now = Date.now()) {
  const all = String(header || "").split(",").map((x) => x.split("=")), t = all.find((x) => x[0] === "t")?.[1]; if (!/^\d{9,11}$/.test(t || "") || Math.abs(now / 1000 - t) > 300) return false;
  const want = createHmac("sha256", secret).update(t + "." + raw).digest(); return all.some(([k, v]) => { if (k !== "v1" || !/^[0-9a-f]{64}$/.test(v || "")) return false; return timingSafeEqual(Buffer.from(v, "hex"), want); });
}
// store: { all(箱) → {欄: 文}, put(箱, 欄, 文), drop(箱, 欄) }。どの書きこみも、くり返しても同じ結果になる
export function payHandler(store, count, owner, env = process.env, now = Date.now) {
  const v = (k) => env[k]?.trim() || "", key = v("STRIPE_SECRET_KEY"), hook = v("STRIPE_WEBHOOK_SECRET"), test = /^[sr]k_test_/.test(key), real = /^[sr]k_live_/.test(key), seller = v("SHOP_SELLER"), mail = v("SHOP_MAIL"), here = !!store && !!count;
  const on = here && (test || (real && v("SHOP_OPEN") === "1")) && hook.length > 10 && !!seller && !!mail, P = test ? "paytest:" : "pay:", box = (h) => P + "c:" + h, NAMES = P + "names";
  async function stripe(path, form) {
    const r = await fetch((v("STRIPE_API") || API) + path, { method: form ? "POST" : "GET", signal: AbortSignal.timeout(15000), headers: { Authorization: "Bearer " + key, ...(form && { "Content-Type": "application/x-www-form-urlencoded" }) }, body: form && new URLSearchParams(form).toString() });
    if (!r.ok) throw Error("stripe " + r.status); return r.json();
  }
  // 支払いの合計から、いまの段を決める。返金した分は引く
  const read = async (h) => { const all = await store.all(box(h)); let sum = 0; for (const k in all) sum += (k.startsWith("p:") ? 1 : k.startsWith("r:") ? -1 : 0) * Number(all[k]); return { sum, level: levelFor(sum) }; };
  const names = async () => { const all = await store.all(NAMES); return Object.entries(all).map(([id, x]) => ({ id, ...JSON.parse(x) })); };
  const settle = async (h) => { const { level } = await read(h), was = (await store.all(NAMES))[h]; if (!was) return; const x = JSON.parse(was); if (!level) await store.drop(NAMES, h); else if (x.big !== (level === 3)) await store.put(NAMES, h, JSON.stringify({ ...x, big: level === 3 })); };
  // 支払いずみの申し込みを、その応援コードに足す
  async function grant(s, only) {
    const h = s?.metadata?.support, pi = typeof s?.payment_intent === "string" ? s.payment_intent : s?.payment_intent?.id;
    if (!/^[0-9a-f]{40}$/.test(h || "") || (only && h !== only) || s.payment_status !== "paid" || s.currency !== "jpy" || !(s.amount_total > 0) || !/^pi_\w+$/.test(pi || "") || !!s.livemode === test) return false;
    await store.put(box(h), "p:" + pi, String(s.amount_total)); await settle(h); return true;
  }
  const state = async (h) => { const { level } = await read(h), x = level ? (await store.all(NAMES))[h] : null, n = x && JSON.parse(x); return { level, name: n?.name || "", shown: !!n?.ok }; };
  const handle = async ({ method, headers, ip, body, query, raw }) => {
    if (headers["stripe-signature"]) { // Stripeからの知らせ
      if (!here || !key || !hook) return { status: 503 }; if (method !== "POST") return { status: 405 };
      if (typeof raw !== "string" || !signed(raw, headers["stripe-signature"], hook, now())) return { status: 400 };
      let e; try { e = JSON.parse(raw); } catch { return { status: 400 }; } const o = e?.data?.object;
      if (["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(e?.type)) await grant(o);
      if (e?.type === "charge.refunded" && /^[0-9a-f]{40}$/.test(o?.metadata?.support || "") && /^pi_\w+$/.test(o.payment_intent || "") && !!o.livemode !== test) { await store.put(box(o.metadata.support), "r:" + o.payment_intent, String(o.amount_refunded)); await settle(o.metadata.support); }
      return { status: 200, json: { ok: true } };
    }
    if (method === "GET") {
      if (query?.roll !== undefined) { const all = here ? (await names()).filter((x) => x.ok).sort((a, b) => b.big - a.big || a.at - b.at) : []; return { status: 200, json: { names: all.slice(0, 2000).map((x) => [x.name, x.big ? 1 : 0]) }, cache: 60 }; }
      return { status: 200, json: on ? { enabled: true, test, seller, mail } : { enabled: false } };
    }
    if (method !== "POST") return { status: 405 };
    if (headers["sec-fetch-site"] !== "same-origin") return { status: 403 };
    if (!here) return { status: 503 };
    const act = body?.do, who = sha("pay:" + new Date(now()).toISOString().slice(0, 10) + ":" + ip);
    if (headers["x-office"]) { // 運営の部屋: のせる前に、名前を確かめる
      const no = await owner(headers); if (no) return { status: no };
      if (act === "judge") { const x = (await store.all(NAMES))[body.id]; if (!x) return { status: 404 }; if (body.ok === true) await store.put(NAMES, body.id, JSON.stringify({ ...JSON.parse(x), ok: true })); else await store.drop(NAMES, body.id); } else if (act !== "names") return { status: 400 };
      return { status: 200, json: { names: (await names()).sort((a, b) => a.ok - b.ok || b.at - a.at) } };
    }
    if (act === "buy") {
      if (!on) return { status: 503 }; const plan = planOf(body.plan); if (!plan) return { status: 400 };
      if ((await count("pay:" + who, 3600)) > 20) return { status: 429 };
      const had = body.code === undefined ? null : hashOf(body.code); if (body.code !== undefined && !had) return { status: 400 };
      const { sum, level } = had ? await read(had) : { sum: 0, level: 0 }; if (level >= plan.level) return { status: 409 };
      const code = level ? body.code : newCode(), h = hashOf(code), price = plan.price - sum, host = String(headers["x-forwarded-host"] || headers.host || "").split(",")[0].trim(); if (!/^[a-z0-9.-]+(:\d+)?$/i.test(host)) return { status: 400 };
      const home = (/^localhost(:|$)/.test(host) ? "http://" : "https://") + host + "/app/", title = `サビどろぼう　${plan.name}${level ? "（差額）" : ""}`;
      const s = await stripe("/v1/checkout/sessions", { mode: "payment", locale: "ja", "payment_method_types[0]": "card", "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": "jpy", "line_items[0][price_data][unit_amount]": String(price), "line_items[0][price_data][product_data][name]": title,
        "line_items[0][price_data][product_data][description]": PLANS.filter((p) => p.level <= plan.level).flatMap((p) => p.what).join("／").slice(0, 400), "metadata[support]": h, "metadata[plan]": plan.id, "payment_intent_data[metadata][support]": h, "payment_intent_data[description]": `${title}　応援コード ${code}`,
        "custom_text[submit][message]": `お支払いは${yen(price)}（税込み）の1回だけです。支払いのあと、すぐに使えます。お客さまの都合による返品はお受けできません。18歳未満の方は、保護者の同意をもらってから買ってください。`, success_url: home + "?paid={CHECKOUT_SESSION_ID}", cancel_url: home + "?paid=no" });
      if (!/^https?:\/\//.test(s.url || "")) throw Error("stripe url"); return { status: 200, json: { url: s.url, code } };
    }
    const h = hashOf(body?.code); if (!["check", "name"].includes(act)) return { status: 400 };
    if ((await count("payc:" + who, 3600)) > 90) return { status: 429 }; if (!h) return { status: 404 };
    if (act === "check") {
      if (body.sid !== undefined && key) { if (!SID.test(body.sid)) return { status: 400 }; await grant(await stripe("/v1/checkout/sessions/" + body.sid), h); }
      const s = await state(h); return s.level ? { status: 200, json: s } : { status: 404 };
    }
    const { level } = await read(h); if (!level) return { status: 404 }; const name = nameIn(body.name);
    if (name) { const was = (await store.all(NAMES))[h]; if (!was || JSON.parse(was).name !== name) await store.put(NAMES, h, JSON.stringify({ name, big: level === 3, ok: false, at: now() })); } else await store.drop(NAMES, h);
    return { status: 200, json: await state(h) };
  };
  return handle;
}
export const redisPay = (pipe) => ({
  all: async (k) => { const f = (await pipe([["HGETALL", "singlo:" + k]]))[0] || [], o = {}; if (!Array.isArray(f)) return f; for (let i = 0; i < f.length; i += 2) o[f[i]] = f[i + 1]; return o; },
  put: (k, f, x) => pipe([["HSET", "singlo:" + k, f, x]]), drop: (k, f) => pipe([["HDEL", "singlo:" + k, f]]),
});
export function sqlitePay(db) {
  db.exec("CREATE TABLE IF NOT EXISTS pay(k TEXT NOT NULL, f TEXT NOT NULL, x TEXT NOT NULL, PRIMARY KEY(k, f))");
  return { all: async (k) => Object.fromEntries(db.prepare("SELECT f, x FROM pay WHERE k = ?").all(k).map((r) => [r.f, r.x])), put: async (k, f, x) => { db.prepare("INSERT INTO pay(k, f, x) VALUES(?, ?, ?) ON CONFLICT(k, f) DO UPDATE SET x = excluded.x").run(k, f, x); }, drop: async (k, f) => { db.prepare("DELETE FROM pay WHERE k = ? AND f = ?").run(k, f); } };
}
