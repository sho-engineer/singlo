// 予算。金額は「トークン数 × 公開単価」の見積もりで、請求書ではない。
import { env } from "./config.ts";
import { store } from "./store.ts";
import { HubError, type Billing, type Price, type Task } from "./types.ts";
import { BILLING } from "./config.ts";

export const cost = (p: Price | null, u: { input: number; cached: number; output: number }) => (p ? (u.input - u.cached) * p.input + u.cached * p.cached + u.output * p.output : 0);

const month = () => "month:" + new Date().toISOString().slice(0, 7);
const KEEP = 400 * 86400;

export async function monthUsage() {
  const s = store();
  const m = month();
  const [model, sandbox, reserved] = await Promise.all([s.get<number>(m + ":model"), s.get<number>(m + ":sandbox"), reservedUsd()]);
  return { month: m.slice(6), model: model || 0, sandbox: sandbox || 0, reserved, cap: env.monthCap() };
}
async function reservedUsd() {
  const s = store();
  const keys = await s.keys("reserve:");
  return (await Promise.all(keys.map((k) => s.get<number>(k)))).reduce<number>((a, b) => a + (b || 0), 0);
}
export async function addUsage(modelUsd: number, sandboxUsd: number) {
  const s = store();
  const m = month();
  if (modelUsd) await s.incr(m + ":model", modelUsd, KEEP);
  if (sandboxUsd) await s.incr(m + ":sandbox", sandboxUsd, KEEP);
}

/** 実行前の確認。通れば、1回分の上限額を先に押さえる（同時に動かしても合計が上限を超えないように） */
export async function reserve(task: Task) {
  if (task.billing === "test") return;
  const u = await monthUsage();
  const left = Math.min(u.cap - u.model - u.sandbox - u.reserved, env.taskCap() - task.usage.modelUsd - task.usage.sandboxUsd);
  const paid = BILLING[task.billing].paid;
  if (paid && !env.allowPaid()) throw new HubError(402, "従量課金の実行は許可されていません（DEVHUB_ALLOW_PAID が未設定）");
  if (paid && !task.price) throw new HubError(402, "このモデルの単価が分からないため、上限を守れません。実行を止めました");
  // ChatGPT の利用枠でも、サンドボックスの料金はかかる
  const need = (paid ? env.turnCap() : 0) + env.sandboxUsdHour() * (1 / 4);
  if (left < need) throw new HubError(402, `予算の上限に近いため実行できません（残り $${Math.max(0, left).toFixed(2)}、1回分 $${need.toFixed(2)}）`);
  await store().set("reserve:" + task.id, need, 3600);
}
export const release = (id: string) => store().del("reserve:" + id);

/** 単価は AI Gateway の公開一覧から取る。環境変数 DEVHUB_PRICES（JSON, 100万トークンあたりUSD）で上書きできる */
export async function priceOf(model: string, billing: Billing): Promise<Price | null> {
  if (billing === "test") return { input: 1e-6, cached: 1e-7, output: 1e-5, source: "テスト用の仮の単価" };
  if (billing === "chatgpt") return null;
  try {
    const o = JSON.parse(process.env.DEVHUB_PRICES || "{}")[model];
    if (o) return { input: o.input / 1e6, cached: (o.cached ?? o.input) / 1e6, output: o.output / 1e6, source: "設定値" };
  } catch {}
  try {
    const r = await fetch("https://ai-gateway.vercel.sh/v1/models", { signal: AbortSignal.timeout(8000), cache: "no-store" });
    const list = ((await r.json()) as { data: Array<{ id: string; pricing?: Record<string, unknown> }> }).data;
    const p = list.find((m) => m.id === model || m.id === "openai/" + model)?.pricing;
    if (!p) return null;
    // 段階制の単価は、いちばん高い段で見積もる（少なく見せない）
    const top = (base: unknown, tiers: unknown) => Math.max(Number(base) || 0, ...(Array.isArray(tiers) ? tiers.map((t) => Number(t.cost) || 0) : []));
    const input = top(p.input, p.input_tiers),
      output = top(p.output, p.output_tiers);
    if (!input || !output) return null;
    return { input, output, cached: top(p.input_cache_read, p.input_cache_read_tiers) || input, source: "AI Gateway 公開単価" };
  } catch {
    return null;
  }
}
