// リアルタイム部屋のテスト: 作成・参加・コマンド中継・WebRTC 仲介・同時スタート・再接続・不正入力
import http from "node:http";
import assert from "node:assert/strict";
import WebSocket from "ws";
import { live } from "../server/live.js";

const server = http.createServer();
const { rooms } = live(server, { graceMs: 300 });
await new Promise((r) => server.listen(0, r));
const port = server.address().port;
const url = `ws://127.0.0.1:${port}/api/live`;
const origin = `http://127.0.0.1:${port}`;

function client(o = origin) {
  const ws = new WebSocket(url, { origin: o });
  const box = [];
  const waiters = [];
  ws.on("message", (b) => {
    const m = JSON.parse(String(b));
    const i = waiters.findIndex((w) => w.t === m.t);
    if (i >= 0) waiters.splice(i, 1)[0].res(m);
    else box.push(m);
  });
  return {
    ws,
    open: () => new Promise((r, j) => (ws.on("open", r), ws.on("error", j))),
    send: (m) => ws.send(JSON.stringify(m)),
    next: (t, ms = 2000) => {
      const i = box.findIndex((m) => m.t === t);
      if (i >= 0) return Promise.resolve(box.splice(i, 1)[0]);
      return new Promise((res, rej) => {
        const w = { t, res };
        waiters.push(w);
        setTimeout(() => rej(new Error("timeout " + t)), ms);
      });
    },
    drop: (t) => {
      for (let i = box.length - 1; i >= 0; i--) if (box[i].t === t) box.splice(i, 1);
    },
  };
}

// 別サイトからの接続は拒否
const evil = client("https://evil.example");
await new Promise((r) => evil.ws.on("close", r));

const host = client();
await host.open();
host.send({ t: "create", kind: "battle", song: "c0", name: "PC" });
const hj = await host.next("joined");
assert.equal(hj.role, "host");
assert.match(hj.code, /^[A-Z2-9]{6}$/);

const bad = client();
await bad.open();
bad.send({ t: "join", code: "ZZZZZZ" });
assert.equal((await bad.next("error")).error, "notfound");

host.drop("members");
const phone = client();
await phone.open();
phone.send({ t: "join", code: hj.code.toLowerCase(), role: "mic", name: "スマホ" });
const pj = await phone.next("joined");
assert.equal(pj.role, "mic");
const mem = await host.next("members");
assert.ok(mem.members.some((m) => m.id === pj.id && m.online));

// リモコン操作はホストへ、未知のコマンドは捨てる
phone.send({ t: "cmd", cmd: "rm -rf" });
phone.send({ t: "cmd", cmd: "pause" });
const cmd = await host.next("cmd");
assert.deepEqual([cmd.cmd, cmd.from], ["pause", pj.id]);

// WebRTC の接続情報は宛先にだけ届く
phone.send({ t: "signal", to: "h", data: { sdp: "offer" } });
const sig = await host.next("signal");
assert.deepEqual([sig.from, sig.data.sdp], [pj.id, "offer"]);

// 時計合わせ
const c = Date.now();
host.send({ t: "ping", c });
const pong = await host.next("pong");
assert.equal(pong.c, c);
assert.ok(Math.abs(pong.s - Date.now()) < 1000);

// 対戦: 参加者とホストに同じ開始時刻が届く
const p2 = client();
await p2.open();
p2.send({ t: "join", code: hj.code, role: "player", name: "友だち" });
const j2 = await p2.next("joined");
phone.send({ t: "start" }); // ホスト以外は開始できない
host.send({ t: "start", in: 3000 });
const [s1, s2] = await Promise.all([host.next("start"), p2.next("start")]);
assert.equal(s1.at, s2.at);
assert.ok(s1.at - Date.now() > 2000);
assert.equal((await phone.next("start")).at, s1.at);
await assert.rejects(phone.next("start", 200)); // ホスト以外の start は無視されたので2通目はない
host.drop("standings");
p2.drop("standings");

p2.send({ t: "progress", score: 999 }); // 範囲外は無視
p2.send({ t: "progress", score: 40 });
let st = await host.next("standings");
assert.equal(st.list.find((x) => x.id === j2.id).score, 40);

// 再接続: 切れても resume で同じ席に戻る
p2.ws.terminate();
await new Promise((r) => setTimeout(r, 100));
const p2b = client();
await p2b.open();
p2b.send({ t: "resume", resume: j2.resume });
const back = await p2b.next("joined");
assert.equal(back.id, j2.id);
assert.equal(back.startAt, s1.at);

host.send({ t: "final", total: 82.5 });
p2b.send({ t: "final", total: 77 });
p2b.send({ t: "final", total: 100 }); // 二重送信は無視
const res = await host.next("result");
assert.deepEqual(res.list.map((x) => [x.id, x.score]), [["h", 82.5], [j2.id, 77]]);

// ホストが戻らなければ部屋は閉じる
host.ws.terminate();
await p2b.next("closed", 2000);
assert.equal(rooms.size, 0);
const late = client();
await late.open();
late.send({ t: "resume", resume: hj.resume });
assert.equal((await late.next("error")).error, "expired");

for (const x of [phone, p2b, late, bad]) x.ws.close();
server.close();
console.log("live rooms: create/join/cmd/signal/clock/start/reconnect/result/close OK");
process.exit(0);
