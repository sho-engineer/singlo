// 試験用の「にせのStripe」。申し込みを受け、/pay/<番号> で支払いずみにし、本物と同じ形の知らせ（署名つき）を送る。本物のお金は動かない
import { createServer } from "node:http"; import { createHmac, randomBytes } from "node:crypto";
export const stamp = (raw, secret, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${createHmac("sha256", secret).update(t + "." + raw).digest("hex")}`;
export function fakeStripe({ port = 0, key = "sk_test_fake", secret = "whsec_fake_secret", hook = null } = {}) {
  const all = new Map(), tell = async (type, object) => { if (!hook) return; const raw = JSON.stringify({ type, data: { object } }); await fetch(hook, { method: "POST", headers: { "Content-Type": "application/json", "Stripe-Signature": stamp(raw, secret) }, body: raw }); };
  const server = createServer(async (req, res) => {
    const out = (c, x, h = {}) => { res.writeHead(c, { "Content-Type": "application/json", ...h }); res.end(typeof x === "string" ? x : JSON.stringify(x)); }, u = new URL(req.url, "http://x"), id = u.pathname.split("/").pop();
    if (u.pathname.startsWith("/v1/") && req.headers.authorization !== "Bearer " + key) return out(401, {});
    if (req.method === "POST" && u.pathname === "/v1/checkout/sessions") { let t = ""; for await (const c of req) t += c; const f = Object.fromEntries(new URLSearchParams(t)), s = { id: "cs_test_" + randomBytes(12).toString("hex"), livemode: false, currency: "jpy", amount_total: +f["line_items[0][price_data][unit_amount]"], payment_status: "unpaid", payment_intent: null, metadata: { support: f["metadata[support]"], plan: f["metadata[plan]"] } }; s.url = `http://localhost:${server.address().port}/pay/${s.id}`; s.form = f; all.set(s.id, s); return out(200, s); }
    const s = all.get(id); if (!s) return out(404, {});
    if (u.pathname.startsWith("/v1/")) return out(200, s);
    if (u.searchParams.has("ok")) { await server.settle(id); return out(303, "", { Location: s.form.success_url.replace("{CHECKOUT_SESSION_ID}", id) }); }
    out(200, `<!doctype html><meta charset="utf-8"><title>にせの支払い画面</title><h1>${s.form["line_items[0][price_data][product_data][name]"]}</h1><p>${s.amount_total}円</p><a id="ok" href="?ok">支払う</a> <a id="no" href="${s.form.cancel_url}">戻る</a>`, { "Content-Type": "text/html" });
  });
  server.settle = async (id) => { const s = all.get(id); s.payment_status = "paid"; s.payment_intent = "pi_" + randomBytes(8).toString("hex"); await tell("checkout.session.completed", s); return s; };
  server.refund = async (id, amount) => { const s = all.get(id); await tell("charge.refunded", { payment_intent: s.payment_intent, amount_refunded: amount ?? s.amount_total, livemode: false, metadata: { support: s.metadata.support } }); };
  server.all = all; return new Promise((ok) => server.listen(port, () => ok(server)));
}
if (process.argv[1]?.endsWith("pay.fake.js")) { await fakeStripe({ port: +process.env.PORT || 3099, hook: process.env.HOOK }); console.log("fake stripe"); }
