// Vercel の関数で使うログイン確認。戻り値: true=ログイン中 / false=ゲスト / null=ログイン機能が未設定
import { authHandler } from "./authcore.js";
import { kvStore, kvConfig } from "./kvstore.js";
export async function signedIn(req) {
  const config = kvConfig();
  if (!config) return null;
  const out = await authHandler(kvStore(config))({ method: "GET", path: "me", headers: req.headers });
  return !!out.json?.user;
}
