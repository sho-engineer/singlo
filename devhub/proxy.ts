// 入口。ログインしていない接続は、ログイン画面以外のすべてを拒否する（許可リスト方式）
import { NextResponse, type NextRequest } from "next/server";
import { COOKIE, readToken } from "./lib/auth.ts";

const FLOW = process.env.AI_SDK_DURABLE_HARNESS_AGENT_QUEUE_HANDLER_ROUTE || "/.well-known/harness-agent/v1/flow";
// 待ち行列からの呼び出し。画面のログインではなく、実行基盤側の認証で守られる
const OPEN = new Set(["/login", "/api/login", FLOW]);

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  let ok = false;
  try {
    ok = !!readToken(req.cookies.get(COOKIE())?.value);
  } catch {
    // 鍵が未設定のときは、誰も通さない
  }
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV !== "production";
  const csp = `default-src 'self'; script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'${dev ? " ws:" : ""}; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'`;
  const secure = (r: NextResponse) => {
    r.headers.set("content-security-policy", csp);
    r.headers.set("x-frame-options", "DENY");
    r.headers.set("x-content-type-options", "nosniff");
    r.headers.set("referrer-policy", "no-referrer");
    r.headers.set("x-robots-tag", "noindex, nofollow");
    r.headers.set("cache-control", "no-store");
    r.headers.set("permissions-policy", "camera=(), microphone=(), geolocation=()");
    if (!dev) r.headers.set("strict-transport-security", "max-age=63072000; includeSubDomains");
    return r;
  };
  if (!ok && !OPEN.has(pathname)) {
    if (pathname.startsWith("/api/") || pathname.startsWith("/.well-known/")) return secure(NextResponse.json({ error: "ログインが必要です" }, { status: 401 }));
    return secure(NextResponse.redirect(new URL("/login", req.url)));
  }
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", csp);
  return secure(NextResponse.next({ request: { headers } }));
}
// 静的ファイル以外のすべて
export const config = { matcher: ["/((?!_next/static/|icon.svg$).*)"] };
