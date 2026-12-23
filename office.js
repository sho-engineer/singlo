// 運営の部屋の入口。登録した端末のパスキー（Face ID・指紋・端末の暗証番号）が無ければ入れない。
// 鍵（FEEDBACK_KEY）は「最初の1台」と「10分だけ開けた追加の受付」でしか使えない。鍵だけでは中を読めない。
// 端末をすべて無くしたら、Vercel の FEEDBACK_KEY を変えると登録が全部消えた状態に戻る（登録は鍵ごとに分けて保存している）
import { createHash, createPublicKey, randomBytes, timingSafeEqual, verify } from "node:crypto";
const sha = (x) => createHash("sha256").update(x).digest(), hex = (x) => sha(x).toString("hex"), b64 = (x) => Buffer.from(String(x || ""), "base64url"), COOKIE = "__Host-office", STAY = 12 * 3600, ID = /^[A-Za-z0-9_-]{16,1400}$/;
const cookie = (h) => new RegExp(`(?:^|;\\s*)${COOKIE}=([A-Za-z0-9_-]{43})(?:;|$)`).exec(h.cookie || "")?.[1];
// store: { get(k), set(k, 文, 秒?), take(k) = 読んで消す, del(k) }、count(tag, 秒) → 回数
export function officeGate(store, count, env = process.env, now = Date.now) {
  const secret = () => { const k = env.FEEDBACK_KEY?.trim(); return k && k.length >= 16 ? k : null; }, home = () => "office:" + hex("room:" + secret()).slice(0, 32), sess = (t) => home() + ":s:" + hex(t);
  const book = async () => JSON.parse((await store.get(home())) || '{"devices":[],"log":[],"until":0}'), keep = (b) => store.set(home(), JSON.stringify(b));
  const inside = async (headers) => { const t = cookie(headers); if (!t || !store || !secret()) return null; const id = await store.get(sess(t)); if (!id) return null; const b = await book(), d = b.devices.find((x) => x.id === id); return d ? { b, d, t } : null; };
  // 集計や意見を読むときの確認。0 = 入ってよい
  const owner = async (headers) => (!store || !count || !secret() ? 503 : headers["sec-fetch-site"] && headers["sec-fetch-site"] !== "same-origin" ? 403 : (await inside(headers)) ? 0 : 401);
  async function handler({ method, headers, ip, body }) {
    if (method !== "POST") return { status: 405 };
    if (headers["sec-fetch-site"] !== "same-origin") return { status: 403 };
    if (!store || !count || !secret()) return { status: 503 };
    const who = hex("of:" + ip), act = body?.do, host = String(headers["x-forwarded-host"] || headers.host || "").split(",")[0].trim(), rp = host.replace(/:\d+$/, ""), origin = (rp === "localhost" ? "http://" : "https://") + host, me = await inside(headers);
    if (act === "state") return { status: 200, json: { open: !!me, ready: (await book()).devices.length > 0 } };
    if ((await count("of:" + who, 900)) > 40) return { status: 429 };
    // 鍵が合い、受付が開いているか。0 = 登録してよい
    const door = async () => ((await count("ofkey:" + who, 900)) > 10 ? 429 : typeof body.key !== "string" || !timingSafeEqual(sha(body.key), sha(secret())) ? 401 : 0), shut = (b) => b.devices.length && b.until < now();
    if (act === "challenge") {
      if (body.key !== undefined) { const no = await door(); if (no) return { status: no }; if (shut(await book())) return { status: 403 }; } // 端末にパスキーを作る前に確かめる（使えないパスキーを残さない）
      const ids = (await book()).devices.filter((x) => x.rp === rp).map((x) => x.id); const c = randomBytes(32).toString("base64url"); await store.set(home() + ":c:" + c, "1", 300); return { status: 200, json: { c, rp, ids } };
    }
    // 端末が返した内容が、この部屋・この1回のためのものか
    const fresh = async (type) => { const raw = b64(body.client); let c; try { c = JSON.parse(raw); } catch { return null; } return c?.type === type && c.origin === origin && !c.crossOrigin && /^[A-Za-z0-9_-]{43}$/.test(c.challenge) && (await store.take(home() + ":c:" + c.challenge)) ? raw : null; };
    const letIn = async (b, d) => { const t = randomBytes(32).toString("base64url"); d.last = now(); b.log = [{ at: now(), name: d.name }, ...b.log].slice(0, 20); await keep(b); await store.set(sess(t), d.id, STAY); return { status: 200, json: { open: true }, cookie: `${COOKIE}=${t}; Path=/; Max-Age=${STAY}; HttpOnly; Secure; SameSite=Strict` }; };
    if (act === "add") {
      const no = await door(); if (no) return { status: no };
      const b = await book(); if (shut(b)) return { status: 403 };
      if (!ID.test(body.id) || b.devices.length >= 8 || b.devices.some((x) => x.id === body.id) || !(await fresh("webauthn.create"))) return { status: 400 };
      try { const k = createPublicKey({ key: b64(body.pk), format: "der", type: "spki" }); if (!["ec", "rsa"].includes(k.asymmetricKeyType)) return { status: 400 }; } catch { return { status: 400 }; }
      const d = { id: body.id, pk: String(body.pk), rp, name: String(body.name || "端末").replace(/[\u0000-\u001f]/g, "").slice(0, 30), at: now() }; b.devices.push(d); b.until = 0; return letIn(b, d);
    }
    if (act === "enter") {
      const b = await book(), d = b.devices.find((x) => x.id === body.id), raw = await fresh("webauthn.get"), auth = b64(body.auth); if (!d || !raw || d.rp !== rp || auth.length < 37) return { status: 401 };
      if (!auth.subarray(0, 32).equals(sha(d.rp)) || (auth[32] & 5) !== 5) return { status: 401 }; // 5 = 本人が触れた + 顔・指紋・暗証番号で確かめた
      let ok = false; try { ok = verify("sha256", Buffer.concat([auth, sha(raw)]), createPublicKey({ key: b64(d.pk), format: "der", type: "spki" }), b64(body.sig)); } catch { /* 合わない */ } return ok ? letIn(b, d) : { status: 401 };
    }
    if (!me) return { status: 401 };
    if (act === "leave") { await store.del(sess(me.t)); return { status: 200, json: { open: false }, cookie: `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict` }; }
    if (act === "allow") me.b.until = now() + 600e3; else if (act === "remove") { if (body.id === me.d.id) return { status: 400 }; me.b.devices = me.b.devices.filter((x) => x.id !== body.id); } else if (act !== "devices") return { status: 400 };
    if (act !== "devices") await keep(me.b); return { status: 200, json: { until: me.b.until > now() ? me.b.until : 0, log: me.b.log, devices: me.b.devices.map((x) => ({ id: x.id, name: x.name, at: x.at, last: x.last, me: x.id === me.d.id })) } };
  }
  return { handler, owner };
}
export const redisGate = (pipe) => { const P = "singlo:"; return { get: async (k) => (await pipe([["GET", P + k]]))[0], set: (k, v, sec) => pipe([sec ? ["SET", P + k, v, "EX", sec] : ["SET", P + k, v]]), take: async (k) => (await pipe([["GETDEL", P + k]]))[0], del: (k) => pipe([["DEL", P + k]]) }; };
export function sqliteGate(db) {
  db.exec("CREATE TABLE IF NOT EXISTS gate(k TEXT PRIMARY KEY, v TEXT NOT NULL, until INTEGER NOT NULL)"); const get = async (k) => db.prepare("SELECT v FROM gate WHERE k = ? AND (until = 0 OR until > ?)").get(k, Date.now())?.v ?? null, del = async (k) => { db.prepare("DELETE FROM gate WHERE k = ?").run(k); };
  return { get, del, set: async (k, v, sec) => { db.prepare("DELETE FROM gate WHERE until > 0 AND until < ?").run(Date.now()); db.prepare("INSERT INTO gate(k, v, until) VALUES(?, ?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v, until = excluded.until").run(k, v, sec ? Date.now() + sec * 1000 : 0); }, take: async (k) => { const v = await get(k); await del(k); return v; } };
}
