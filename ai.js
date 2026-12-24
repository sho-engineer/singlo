// AIへの入り口（サーバーだけで動く）。鍵・モデル名・1日と1か月の上限がそろうまで、何も動かさない。料金もかからない
// AI_ENABLED=1 / ANTHROPIC_API_KEY / AI_MODEL / AI_DAILY（1日の回数）/ AI_MONTHLY（1か月の回数）。AI_EFFORT と AI_FALLBACKS は、なくてもよい
export const ready = (env = process.env) => env.AI_ENABLED === "1" && !!env.ANTHROPIC_API_KEY?.trim() && !!env.AI_MODEL?.trim() && Number(env.AI_DAILY) > 0 && Number(env.AI_MONTHLY) > 0;
// system = 決めごと、user = 渡す材料、schema = 返事の形。使えない返事は null
export function asker(env = process.env, load = () => import("@anthropic-ai/sdk")) {
  let client;
  return async ({ system, user, schema, max = 1500 }) => {
    client ||= new (await load()).default({ apiKey: env.ANTHROPIC_API_KEY.trim(), timeout: 12000, maxRetries: 0 });
    const body = { model: env.AI_MODEL.trim(), max_tokens: max, system, messages: [{ role: "user", content: user }], output_config: { effort: env.AI_EFFORT?.trim() || "low", format: { type: "json_schema", schema } } };
    const m = env.AI_FALLBACKS === "1" ? await client.beta.messages.create({ ...body, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" }) : await client.messages.create(body);
    if (m.stop_reason !== "end_turn") return null; // 断られた・途中で切れた・形が合わない返事は、使わない
    try { return JSON.parse(m.content.filter((b) => b.type === "text").at(-1)?.text ?? ""); } catch { return null; }
  };
}
// 全員あわせた上限。1日と1か月の、どちらかを超えたら止める
export async function allowed(count, env = process.env) {
  const day = new Date().toISOString().slice(0, 10);
  return (await count("ai:d:" + day, 172800)) <= Number(env.AI_DAILY) && (await count("ai:m:" + day.slice(0, 7), 32 * 86400)) <= Number(env.AI_MONTHLY);
}
