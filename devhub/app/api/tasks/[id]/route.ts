import { after } from "next/server";
import { api } from "@/lib/http";
import { getDiff, getTurns } from "@/lib/repo";
import { mustTask, settle } from "@/lib/tasks";
export const maxDuration = 300;
export const GET = api(async (_req, { id }) => {
  const task = await mustTask(id!);
  // 実行役の処理が時間切れで終わっていた場合に、まとめを引き継ぐ
  if (task.status === "running" && Date.now() - (task.turnStartedAt || 0) > 290_000) after(() => settle(id!).catch(() => {}));
  return { task, turns: await getTurns(task), diff: await getDiff(id!) };
});
