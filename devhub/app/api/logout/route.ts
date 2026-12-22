import { cookies } from "next/headers";
import { COOKIE, revokeAll } from "@/lib/auth";
import { api } from "@/lib/http";

/** すべての端末からログアウトする */
export const POST = api(async () => {
  await revokeAll();
  (await cookies()).delete(COOKIE());
  return { ok: true };
});
