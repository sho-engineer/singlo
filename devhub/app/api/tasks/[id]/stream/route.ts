import { api } from "@/lib/http";
import { mustTask, watch } from "@/lib/tasks";
export const maxDuration = 300;

/** 進み具合をそのまま流す（SSE）。切れたら、つなぎ直すと最初から同じ内容が届く */
export const GET = api(async (req, { id }) => {
  await mustTask(id!);
  const enc = new TextEncoder();
  const body = new ReadableStream<Uint8Array>({
    async start(c) {
      const send = (name: string, data: unknown) => {
        try {
          c.enqueue(enc.encode(`event: ${name}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {}
      };
      const beat = setInterval(() => send("beat", 0), 15_000);
      try {
        send("start", 0);
        await watch(id!, AbortSignal.any([req.signal, AbortSignal.timeout(280_000)]), (e) => send("ev", e));
        send("end", 0);
      } catch {
        send("cut", 0);
      } finally {
        clearInterval(beat);
        try {
          c.close();
        } catch {}
      }
    },
  });
  return new Response(body, { headers: { "content-type": "text/event-stream; charset=utf-8", "x-accel-buffering": "no" } });
});
