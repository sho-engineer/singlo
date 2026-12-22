"use client";
export async function call<T = Record<string, never>>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(path, body === undefined ? { cache: "no-store" } : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (r.status === 401 && path !== "/api/login") location.href = "/login";
  if (!r.ok) throw new Error(j.error || "通信に失敗しました");
  return j as T;
}
export const usd = (n: number) => "$" + n.toFixed(n < 1 ? 3 : 2);
export const STATUS: Record<string, string> = { ready: "指示待ち", running: "作業中", paused: "中断中", review: "確認待ち", failed: "要確認", budget: "上限で停止", closed: "終了" };
export const when = (t: number) => new Date(t).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
