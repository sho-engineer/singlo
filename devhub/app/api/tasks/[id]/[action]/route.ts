import { after } from "next/server";
import { api, readBody } from "@/lib/http";
import { approvePr, control, instruct, runTurn } from "@/lib/tasks";
export const maxDuration = 300;
export const POST = api(async (req, { id, action }) => {
  const body = await readBody(req);
  if (action === "pr") return { task: await approvePr(id!, body) };
  const r = action === "prompt" ? await instruct(id!, body.prompt) : await control(id!, action!);
  if (r.run) after(() => runTurn(id!));
  return { task: r.task };
});
