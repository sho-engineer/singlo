import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { COOKIE, login, SESSION_SEC } from "@/lib/auth";
import { fail, readBody, sameOrigin } from "@/lib/http";
import { env } from "@/lib/config";

export async function POST(req: Request) {
  try {
    await sameOrigin();
    const h = await headers();
    // Vercel では基盤が付ける値だけを信じる
    const ip = env.onVercel() ? h.get("x-vercel-forwarded-for") || "?" : "local";
    const token = await login(await readBody(req), ip);
    (await cookies()).set(COOKIE(), token, { httpOnly: true, sameSite: "strict", secure: env.production(), path: "/", maxAge: SESSION_SEC });
    return NextResponse.json({ ok: true });
  } catch (e) {
    return fail(e);
  }
}
