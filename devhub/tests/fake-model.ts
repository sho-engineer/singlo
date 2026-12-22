// OpenAI Responses API の形をした偽モデル。本物の Codex app-server に決められた手順（コマンド・返答）を返す。課金も外部通信もない。
import http from "node:http";

export type Step = { shell: string } | { text: string } | { wait: number; text: string };
type Item = { type: string; role?: string; content?: Array<{ text?: string }>; output?: unknown };

export async function fakeModel(script: (userTexts: string[], outputsSinceUser: string[]) => Step) {
  const requests: Array<{ auth?: string; body: { input: Item[]; tools?: Array<{ name?: string; type: string }>; model: string } }> = [];
  const server = http.createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    if (!req.url?.endsWith("/responses")) return res.writeHead(200, { "content-type": "application/json" }).end('{"models":[],"data":[]}');
    const body = JSON.parse(raw);
    requests.push({ auth: req.headers.authorization, body });
    const users: string[] = [];
    let outputs: string[] = [];
    for (const i of body.input as Item[]) {
      if (i.type === "message" && i.role === "user") {
        users.push((i.content || []).map((c) => c.text || "").join(""));
        outputs = [];
      } else if (/_output$/.test(i.type)) outputs.push(typeof i.output === "string" ? i.output : JSON.stringify(i.output));
    }
    const step = script(users, outputs);
    if ("wait" in step) await new Promise((r) => setTimeout(r, step.wait));
    const n = requests.length;
    const usage = { input_tokens: 1000, input_tokens_details: { cached_tokens: 400 }, output_tokens: 100, output_tokens_details: { reasoning_tokens: 0 }, total_tokens: 1100 };
    const item =
      "shell" in step
        ? { type: "function_call", id: "fc_" + n, call_id: "call_" + n, name: (body.tools || []).find((t: { name?: string }) => /shell|exec/.test(t.name || ""))?.name || "shell_command", arguments: JSON.stringify({ cmd: step.shell }), status: "completed" }
        : { type: "message", id: "msg_" + n, role: "assistant", status: "completed", content: [{ type: "output_text", text: step.text, annotations: [] }] };
    res.writeHead(200, { "content-type": "text/event-stream" });
    const send = (type: string, data: object) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`);
    const response = { id: "resp_" + n, object: "response", status: "in_progress", model: body.model, output: [] as unknown[] };
    send("response.created", { response });
    send("response.output_item.added", { output_index: 0, item: { ...item, ...("content" in item ? { content: [], status: "in_progress" } : { arguments: "", status: "in_progress" }) } });
    if ("text" in step) {
      send("response.content_part.added", { item_id: "msg_" + n, output_index: 0, content_index: 0, part: { type: "output_text", text: "", annotations: [] } });
      send("response.output_text.delta", { item_id: "msg_" + n, output_index: 0, content_index: 0, delta: step.text });
    }
    send("response.output_item.done", { output_index: 0, item });
    send("response.completed", { response: { ...response, status: "completed", output: [item], usage } });
    res.end();
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const port = (server.address() as { port: number }).port;
  return { url: `http://127.0.0.1:${port}/v1`, requests, close: () => new Promise((r) => (server.closeAllConnections(), server.close(r))) };
}
