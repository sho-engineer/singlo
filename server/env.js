// 環境の分離: development（手元）/ staging（確認用）/ production（本番）
// 環境ごとに DB とデータ置き場を分け、本番ではテスト決済を既定で無効にする。
import { resolve } from "node:path";
const ENVS = ["development", "staging", "production"];
export const APP_ENV = ENVS.includes(process.env.APP_ENV) ? process.env.APP_ENV : "development";
// 手元は従来どおり usage.sqlite / data、それ以外は data/<環境>/ に分ける（DB・DATA_DIR を明示すればそちらを優先）
export const DB_PATH = process.env.DB || (APP_ENV === "development" ? "usage.sqlite" : `data/${APP_ENV}/singlo.sqlite`);
export const DATA_DIR = resolve(process.env.DATA_DIR || (APP_ENV === "development" ? "data" : `data/${APP_ENV}`));
// テスト決済: 本番では ALLOW_TEST_PAYMENTS=1 のときだけ（誤って本番で無料プラン変更ができないように）
export const testPaymentsAllowed = () => APP_ENV !== "production" || process.env.ALLOW_TEST_PAYMENTS === "1";
// 起動時の設定チェック（問題は警告として出し、本番で危険なものは起動を止める）
export function checkEnv(log = console) {
  const problems = [];
  if (process.env.APP_ENV && !ENVS.includes(process.env.APP_ENV)) problems.push(`APP_ENV=${process.env.APP_ENV} は不明です（${ENVS.join("/")}）`);
  if (APP_ENV === "production") {
    if (process.env.ALLOW_TEST_PAYMENTS === "1" && !process.env.TEST_WEBHOOK_SECRET) problems.push("本番でテスト決済を使うなら TEST_WEBHOOK_SECRET を設定してください");
    if (process.env.PAYMENT_PROVIDER === "stripe" && !(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET)) problems.push("PAYMENT_PROVIDER=stripe ですが Stripe のキーが未設定です（決済は「未接続」と表示されます）");
    if (!process.env.PUBLIC_URL) problems.push("PUBLIC_URL が未設定です（決済後の戻り先に使います）");
  }
  problems.forEach((p) => log.warn("[env] " + p));
  return problems;
}
