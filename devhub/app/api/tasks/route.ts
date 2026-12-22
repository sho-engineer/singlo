import { api, readBody } from "@/lib/http";
import { listTasks } from "@/lib/repo";
import { createTask } from "@/lib/tasks";
export const GET = api(async () => ({ tasks: await listTasks() }));
export const POST = api(async (req) => ({ task: await createTask(await readBody(req)) }));
