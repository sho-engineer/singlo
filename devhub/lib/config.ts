// 環境変数の読み取りは、ここに集める。値そのものは画面にも記録にも出さない。
import { HubError, type Billing } from "./types.ts";

const num = (name: string, d: number) => {
  const v = process.env[name];
  if (v == null || v === "") return d;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) throw new Error(name + " は0以上の数値にしてください");
  return n;
};
const list = (name: string) => (process.env[name] || "").split(",").map((s) => s.trim()).filter(Boolean);
const REPO = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/;

export const env = {
  onVercel: () => !!process.env.VERCEL,
  production: () => process.env.NODE_ENV === "production",
  secret: () => {
    const s = process.env.DEVHUB_SECRET || "";
    if (s.length < 32) throw new HubError(503, "DEVHUB_SECRET（32文字以上）が未設定です");
    return s;
  },
  adminUser: () => process.env.DEVHUB_ADMIN_USER || "",
  passwordHash: () => process.env.DEVHUB_PASSWORD_HASH || "",
  /** ハッシュの代わりに、12文字以上のパスワードをそのまま登録することもできる（Vercel の Sensitive 変数向け） */
  password: () => (process.env.DEVHUB_PASSWORD || "").length >= 12 ? process.env.DEVHUB_PASSWORD! : "",
  adminReady: () => !!env.adminUser() && !!(env.passwordHash() || env.password()) && (process.env.DEVHUB_SECRET || "").length >= 32,
  totp: () => process.env.DEVHUB_TOTP_SECRET || "",
  /** 操作を許可するリポジトリ。ここにないものは、トークンに権限があっても使えない */
  repos: () => list("DEVHUB_REPOS").filter((r) => REPO.test(r)),
  githubToken: () => process.env.DEVHUB_GITHUB_TOKEN || "",
  githubApi: () => (process.env.DEVHUB_GITHUB_API || "https://api.github.com").replace(/\/$/, ""),
  /** 有料の実行（従量課金）を許可する明示的なスイッチ。既定は不可 */
  allowPaid: () => process.env.DEVHUB_ALLOW_PAID === "1",
  sandbox: () => (process.env.DEVHUB_SANDBOX === "local" && !process.env.VERCEL ? "local" : "vercel"),
  localRoot: () => process.env.DEVHUB_LOCAL_ROOT || ".devhub/sandboxes",
  /** テスト専用: リポジトリ名 → 手元の git リポジトリ */
  localRepos: () => (process.env.VERCEL ? {} : Object.fromEntries(list("DEVHUB_LOCAL_REPOS").map((x) => x.split("=") as [string, string]))) as Record<string, string>,
  dataDir: () => process.env.DEVHUB_DATA_DIR || ".devhub/data",
  kv: () => ({ url: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "", token: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "" }),
  turnCap: () => num("DEVHUB_TURN_USD", 1),
  taskCap: () => num("DEVHUB_TASK_USD", 5),
  monthCap: () => num("DEVHUB_MONTH_USD", 20),
  sandboxUsdHour: () => num("DEVHUB_SANDBOX_USD_HOUR", 0.35),
  extraHosts: () => list("DEVHUB_ALLOWED_HOSTS").filter((h) => /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(h)),
  models: (d: string[]) => (list("DEVHUB_MODELS").length ? list("DEVHUB_MODELS") : d),
  gatewayKey: () => process.env.AI_GATEWAY_API_KEY || "",
  oidc: () => process.env.VERCEL_OIDC_TOKEN || "",
  openaiKey: () => process.env.OPENAI_API_KEY || "",
  codexAuth: () => process.env.CODEX_AUTH_JSON || "",
  anthropicKey: () => process.env.ANTHROPIC_API_KEY || "",
  /** テスト専用の偽モデル。自分の PC 上のものだけ */
  fakeModel: () => {
    const u = process.env.DEVHUB_FAKE_MODEL_URL || "";
    return !process.env.VERCEL && /^http:\/\/127\.0\.0\.1:\d+\//.test(u) ? u : "";
  },
};

export const BILLING: Record<Billing, { label: string; note: string; paid: boolean }> = {
  "ai-gateway": { label: "Vercel AI Gateway（従量課金）", note: "使ったトークン分が Vercel の請求に加わります。ChatGPT Plus の利用枠は使われません。", paid: true },
  "api-key": { label: "OpenAI API キー（従量課金）", note: "使ったトークン分が OpenAI API の請求に加わります。ChatGPT Plus の利用枠は使われません。", paid: true },
  chatgpt: { label: "ChatGPT プランの利用枠", note: "ChatGPT Plus などの Codex 利用枠を消費します。トークンごとの請求はありませんが、上限に達すると止まります。", paid: false },
  test: { label: "テスト用の偽モデル（無料）", note: "決められた返答をするだけの動作確認用です。AI は使いません。", paid: false },
};
