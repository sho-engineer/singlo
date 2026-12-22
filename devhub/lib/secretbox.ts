// ChatGPT ログインの更新済みトークンを、暗号化して保存する
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "./config.ts";
import { store } from "./store.ts";

const key = () => createHash("sha256").update("box:" + env.secret()).digest();
export function seal(text: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  return Buffer.concat([iv, c.update(text, "utf8"), c.final(), c.getAuthTag()]).toString("base64");
}
export function unseal(box: string) {
  const b = Buffer.from(box, "base64");
  const d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAuthTag(b.subarray(-16));
  return Buffer.concat([d.update(b.subarray(12, -16)), d.final()]).toString("utf8");
}
const origin = () => createHash("sha256").update(env.codexAuth()).digest("hex");
export async function loadCodexLogin() {
  const saved = await store().get<{ from: string; box: string }>("codex-login");
  // 環境変数が差し替えられたら、そちらを優先する
  return saved?.from === origin() ? unseal(saved.box) : env.codexAuth();
}
export const saveCodexLogin = (json: string) => store().set("codex-login", { from: origin(), box: seal(json) });
