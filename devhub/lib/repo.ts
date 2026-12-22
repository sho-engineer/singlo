import { store } from "./store.ts";
import type { Ev, Task } from "./types.ts";

export const getTask = (id: string) => (/^[a-z0-9]{10,24}$/.test(id) ? store().get<Task>("task:" + id) : Promise.resolve(null));
export const putTask = (t: Task) => store().set("task:" + t.id, { ...t, updatedAt: Date.now() });
export async function listTasks() {
  const s = store();
  const all = await Promise.all((await s.keys("task:")).map((k) => s.get<Task>(k)));
  return all.filter((t): t is Task => !!t).sort((a, b) => b.updatedAt - a.updatedAt);
}
export const getTurns = async (t: Task) => (await Promise.all(Array.from({ length: t.turn }, (_, i) => store().get<Ev[]>(`log:${t.id}:${i + 1}`)))).map((e) => e || []);
export const putTurn = (id: string, turn: number, evs: Ev[]) => store().set(`log:${id}:${turn}`, evs);
export const getDiff = (id: string) => store().get<string>("diff:" + id);
export const putDiff = (id: string, d: string) => store().set("diff:" + id, d);
