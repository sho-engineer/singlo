// 応援パック: いま売り場が開いているか、この端末の応援コード、選んだ光の色。支払いは Stripe の画面で行い、カードの情報はここを通らない
import { useEffect, useState } from "react";
import * as tally from "./tally";
const KEY = "rpgShop", WAIT = "rpgShopWait", RAY = "rpgRay", heard = new Set();
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
let info = { enabled: false }, asked = null; const say = () => heard.forEach((f) => f({}));
// 試験用の鍵のとき（test）は、?shop=test で開いた端末にだけ見せる
export const trial = () => { try { if (new URLSearchParams(location.search).get("shop") === "test") sessionStorage.shopTest = "1"; return sessionStorage.shopTest === "1"; } catch { return false; } };
export const probe = () => (asked ||= fetch("/api/pay").then((r) => (r.ok ? r.json() : { enabled: false })).then((x) => { info = x.enabled && (!x.test || trial()) ? x : { enabled: false }; say(); return info; }).catch(() => { asked = null; return info; }));
export const mine = () => { const m = get(KEY); return m?.code ? m : null; };
export const level = () => mine()?.level || 0;
// [番号, 名前, 光の色（太い・中・芯）, 輪の色]
export const RAYS = [["mint", "ミント", ["96,236,204", "150,255,226", "255,255,244"], "214,255,240"], ["gold", "金", ["255,176,64", "255,214,120", "255,252,232"], "255,232,176"], ["rose", "桜", ["255,120,168", "255,180,208", "255,248,250"], "255,216,230"], ["sky", "空", ["84,156,255", "150,204,255", "246,251,255"], "206,228,255"]];
export const ray = () => { const id = level() ? get(RAY) : null; return RAYS.find((r) => r[0] === id) || RAYS[0]; };
export const pickRay = (id) => { set(RAY, id); say(); };
export function useShop() {
  const [, wake] = useState(null); useEffect(() => { heard.add(wake); probe(); return () => heard.delete(wake); }, []);
  const m = mine(); return { ...info, mine: m, open: info.enabled || !!m };
}
const post = async (body) => { const r = await fetch("/api/pay", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, json: r.ok ? await r.json() : null }; };
const hold = (code, s) => { set(KEY, { code, ...s }); say(); return s; };
// Stripeの画面へ。もどってきたときのために、コードを先に書きとめる
export async function buy(plan) {
  const m = mine(), r = await post({ do: "buy", plan, ...(m && { code: m.code }) }); if (r.status !== 200) return r.status;
  if (!set(WAIT, { code: r.json.code })) return 507; tally.hit("shop:go"); location.assign(r.json.url); return 200;
}
// もどってきたとき: 支払いを確かめる。カードの確認に少しかかることがあるので、何度か見る
export async function settle(sid, tries = 4) {
  const code = get(WAIT)?.code || mine()?.code; if (!code) return "lost";
  for (let i = 0; i < tries; i++) { const r = await post({ do: "check", code, sid }).catch(() => ({ status: 0 })); if (r.status === 200) { hold(code, r.json); set(WAIT, null); tally.hit("shop:paid"); return "ok"; } if (r.status === 429) break; if (i < tries - 1) await new Promise((ok) => setTimeout(ok, 1500)); }
  return "wait";
}
export const pending = () => !!get(WAIT); export const giveUp = () => { set(WAIT, null); say(); };
export async function restore(code) { const r = await post({ do: "check", code }); if (r.status === 200) { hold(code.normalize("NFKC").toUpperCase().trim(), r.json); return 200; } return r.status; }
// 開くたびに、いまの段を確かめる（返金されたとき・名前がのったとき）
export async function refresh() { const m = mine(); if (!m) return; const r = await post({ do: "check", code: m.code }).catch(() => ({ status: 0 })); if (r.status === 200) hold(m.code, r.json); else if (r.status === 404) { set(KEY, null); say(); } }
export async function rename(name) { const m = mine(), r = await post({ do: "name", code: m.code, name }).catch(() => ({ status: 0 })); if (r.status === 200) hold(m.code, r.json); return r.status; }
export const roll = () => fetch("/api/pay?roll").then((r) => (r.ok ? r.json() : { names: [] })).then((x) => x.names || []).catch(() => []);
