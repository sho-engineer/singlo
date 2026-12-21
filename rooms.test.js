import WebSocket from "ws";
import { once } from "node:events";
import assert from "node:assert/strict";
async function join(msg) {
  let c = new WebSocket("ws://localhost:3000/api/remote", {
    origin: "http://localhost:3000",
  });
  await once(c, "open");
  c.send(msg);
  return [c, String((await once(c, "message"))[0])];
}
let [host, id] = await join("new");
let [a, ok] = await join(id),
  [b] = await join(id);
assert.equal(ok, "ok");
await new Promise((r) => setTimeout(r, 100));
a.send("add21");
assert.equal(String((await once(host, "message"))[0]), "add21");
host.close();
await Promise.all([once(a, "close"), once(b, "close")]);
console.log("2 remotes OK");
