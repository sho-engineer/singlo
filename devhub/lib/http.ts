import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextResponse } from "next/server";
import { COOKIE, requireAdmin } from "./auth.ts";
import { HubError } from "./types.ts";

export const fail = (e: unknown) => {
  if (e instanceof HubError) return NextResponse.json({ error: e.message }, { status: e.status });
  console.error("[devhub]", e);
  return NextResponse.json({ error: "処理できませんでした" }, { status: 500 });
};
/** ほかのサイトからの書き込みを拒否する */
export async function sameOrigin() {
  const h = await headers();
  const origin = h.get("origin");
  if (!origin || new URL(origin).host !== h.get("host") || !["same-origin", null].includes(h.get("sec-fetch-site"))) throw new HubError(403, "許可されていない接続元です");
}
export async function readBody(req: Request): Promise<Record<string, unknown>> {
  if (!req.headers.get("content-type")?.startsWith("application/json")) throw new HubError(415, "JSON で送ってください");
  const raw = await req.text();
  if (raw.length > 60_000) throw new HubError(413, "長すぎます");
  try {
    const j = JSON.parse(raw || "{}");
    if (j && typeof j === "object" && !Array.isArray(j)) return j;
  } catch {}
  throw new HubError(400, "JSON の形が不正です");
}
type Ctx = { params: Promise<Record<string, string>> };
/** すべての API の入口。ログインの確認を1か所にまとめる */
export const api = (fn: (req: Request, p: Record<string, string>) => Promise<unknown>) => async (req: Request, ctx: Ctx) => {
  try {
    await requireAdmin((await cookies()).get(COOKIE())?.value);
    if (req.method !== "GET") await sameOrigin();
    const r = await fn(req, await ctx.params);
    return r instanceof Response ? r : NextResponse.json(r);
  } catch (e) {
    return fail(e);
  }
};
export async function requirePage() {
  try {
    await requireAdmin((await cookies()).get(COOKIE())?.value);
  } catch {
    redirect("/login");
  }
}
