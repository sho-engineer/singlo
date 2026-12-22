// リアルタイム部屋（/api/live）: 招待コード・QR で参加、スマホをマイク/リモコンに、WebRTC の接続仲介、
// リアルタイム対戦（サーバー時計に合わせて同時スタート）、切断からの再接続（60秒以内）。
// 歌声の採点は各端末で行い、ここでは途中経過と最終点を中継するだけ（記録は REST の検算つき API で行う）。
import { WebSocketServer } from "ws";
import { randomBytes } from "node:crypto";

const CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const code = () => Array.from(randomBytes(6), (b) => CODE[b % CODE.length]).join("");
const token = () => randomBytes(16).toString("base64url");
const ROLES = ["host", "remote", "mic", "player"];
const CMDS = ["add", "pause", "up", "down", "next"];

// may(req, "battle" | "battleJoin"): 使えないときは理由（"login" / プラン名）を返す。サーバー側で対戦の権限を確かめる
export function live(server, { graceMs = 60000, maxRooms = 200, may = () => null } = {}) {
  const rooms = new Map(); // code -> room
  const resumes = new Map(); // resume token -> { room, id }
  // server を渡せば /api/live を直接受け付け、null なら呼び出し側が handleUpgrade で振り分ける
  const wss = server ? new WebSocketServer({ server, path: "/api/live", maxPayload: 16 * 1024 }) : new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

  const send = (ws, msg) => ws && ws.readyState === 1 && ws.send(JSON.stringify(msg));
  const members = (room) =>
    [...room.members.values()].map((m) => ({ id: m.id, role: m.role, name: m.name, online: !!m.ws, final: m.final ?? null }));
  const broadcast = (room, msg) => room.members.forEach((m) => send(m.ws, msg));
  const standings = (room) =>
    [...room.members.values()]
      .filter((m) => m.role === "player" || (m.role === "host" && room.kind === "battle"))
      .map((m) => ({ id: m.id, name: m.name, score: m.final ?? m.score ?? 0, final: m.final != null, online: !!m.ws }))
      .sort((a, b) => b.score - a.score);
  function close(room) {
    rooms.delete(room.code);
    room.members.forEach((m) => {
      resumes.delete(m.resume);
      send(m.ws, { t: "closed" });
    });
  }

  wss.on("connection", (ws, req) => {
    const origin = req.headers.origin;
    if (!origin || !["http://", "https://"].some((p) => origin === p + req.headers.host)) return ws.close();
    let me = null,
      room = null,
      budget = 60,
      last = Date.now();
    const idle = setTimeout(() => ws.close(), 3 * 3600e3);
    ws.on("error", () => ws.terminate());
    ws.on("message", (buf) => {
      // 回数制限: 1秒あたり約30件
      const t = Date.now();
      budget = Math.min(60, budget + ((t - last) / 1000) * 30);
      last = t;
      if (--budget < 0) return send(ws, { t: "error", error: "rate" });
      let m;
      try {
        m = JSON.parse(String(buf));
      } catch {
        return;
      }
      if (!m || typeof m.t !== "string") return;
      if (m.t === "ping") return send(ws, { t: "pong", c: m.c, s: Date.now() });

      if (!me) {
        if (m.t === "resume") {
          const r = resumes.get(String(m.resume));
          const rm = r && rooms.get(r.room);
          const mem = rm?.members.get(r.id);
          if (!mem) return send(ws, { t: "error", error: "expired" });
          clearTimeout(mem.gone);
          mem.ws?.close();
          mem.ws = ws;
          me = mem;
          room = rm;
          send(ws, { t: "joined", code: room.code, id: me.id, role: me.role, resume: me.resume, kind: room.kind, song: room.song, startAt: room.startAt, members: members(room) });
          broadcast(room, { t: "members", members: members(room) });
          return;
        }
        if (m.t === "create") {
          const no = m.kind === "battle" && may(req, "battle");
          if (no) return send(ws, { t: "error", error: "need", need: no });
          if (rooms.size >= maxRooms) return send(ws, { t: "error", error: "full" });
          let c;
          do c = code();
          while (rooms.has(c));
          room = { code: c, kind: m.kind === "battle" ? "battle" : "karaoke", song: typeof m.song === "string" ? m.song.slice(0, 20) : null, members: new Map(), startAt: null, seq: 0 };
          rooms.set(c, room);
          me = { id: "h", role: "host", name: String(m.name || "HOST").slice(0, 20), ws, resume: token() };
        } else if (m.t === "join") {
          room = rooms.get(String(m.code || "").toUpperCase());
          if (!room) return send(ws, { t: "error", error: "notfound" });
          if (room.members.size >= 8) {
            room = null;
            return send(ws, { t: "error", error: "full" });
          }
          const role = ROLES.includes(m.role) && m.role !== "host" ? m.role : "remote";
          const no = role === "player" && may(req, "battleJoin");
          if (no) {
            room = null;
            return send(ws, { t: "error", error: "need", need: no });
          }
          me = { id: "m" + ++room.seq, role, name: String(m.name || role).slice(0, 20), ws, resume: token() };
        } else return;
        room.members.set(me.id, me);
        resumes.set(me.resume, { room: room.code, id: me.id });
        send(ws, { t: "joined", code: room.code, id: me.id, role: me.role, resume: me.resume, kind: room.kind, song: room.song, startAt: room.startAt, members: members(room) });
        broadcast(room, { t: "members", members: members(room) });
        return;
      }

      const host = room.members.get("h");
      switch (m.t) {
        // WebRTC の接続情報（offer/answer/ICE）を相手に渡すだけ。音声そのものは端末どうしで直接流れる
        case "signal": {
          const to = room.members.get(String(m.to));
          if (to && to !== me) send(to.ws, { t: "signal", from: me.id, data: m.data });
          break;
        }
        case "cmd":
          if (me.role !== "host" && CMDS.includes(m.cmd)) send(host?.ws, { t: "cmd", from: me.id, cmd: m.cmd, arg: Number.isInteger(m.arg) ? m.arg : null });
          break;
        case "song":
          if (me.role === "host") {
            room.song = typeof m.song === "string" ? m.song.slice(0, 20) : null;
            broadcast(room, { t: "song", song: room.song });
          }
          break;
        // 対戦: 全員が同じサーバー時刻に歌い始める（各端末は ping/pong で時計のずれを測って合わせる）
        case "start":
          // カラオケ用の部屋からは対戦を始められない（対戦の権限は部屋を作るときに確かめている）
          if (me.role === "host" && room.kind === "battle") {
            room.startAt = Date.now() + Math.max(3000, Math.min(10000, Number(m.in) || 5000));
            room.members.forEach((x) => {
              x.score = 0;
              x.final = null;
            });
            broadcast(room, { t: "start", at: room.startAt, song: room.song });
          }
          break;
        case "progress":
          if (room.startAt && Number.isFinite(m.score) && m.score >= 0 && m.score <= 100) {
            me.score = m.score;
            broadcast(room, { t: "standings", list: standings(room) });
          }
          break;
        case "final":
          if (room.startAt && me.final == null && Number.isFinite(m.total) && m.total >= 0 && m.total <= 100) {
            me.final = m.total;
            const list = standings(room);
            broadcast(room, { t: "standings", list });
            if (list.every((x) => x.final || !x.online)) broadcast(room, { t: "result", list });
          }
          break;
        case "leave":
          ws.close();
          break;
      }
    });
    ws.on("close", () => {
      clearTimeout(idle);
      if (!me || !room || me.ws !== ws) return;
      me.ws = null;
      broadcast(room, { t: "members", members: members(room) });
      // しばらく待って戻らなければ退出。ホストが戻らなければ部屋を閉じる
      me.gone = setTimeout(() => {
        if (me.ws) return;
        if (me.role === "host") return close(room);
        room.members.delete(me.id);
        resumes.delete(me.resume);
        broadcast(room, { t: "members", members: members(room) });
      }, graceMs);
      me.gone.unref?.();
    });
  });
  return { wss, rooms };
}
