// リアルタイム部屋（/api/live）: PC を画面に、スマホをマイク・リモコンに。リアルタイム対戦は全員がサーバー時刻に合わせて同時に歌い始める。
// 採点はそれぞれの端末で「自分の伴奏」と「自分の声」を比べて行うため、通信の遅れは点数に影響しない（途中経過の表示だけが遅れる）。
// 非同期対戦（あとから同じ曲・同じ版で挑む）は「対戦」タブで、こちらとは別に扱う。
// 接続は App 全体で1つ持つ（歌っている間に画面が切り替わっても、部屋・マイク・対戦の送信が切れないように）。
import React, { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { songs } from "./music";
import { Badge, Err } from "./ui";
const RTC = { iceServers: [] }; // 同じ Wi-Fi 内の直接接続のみ（外部の中継サーバーは使わない）
import { needText } from "./accessdefs.js";
import { Lock, useGate } from "./Access";
const ERR = { notfound: "部屋が見つかりません", full: "満員です", expired: "部屋の有効期限が切れました", rate: "操作が速すぎます" };

export function useLive({ play, onAdd, onMic }) {
  const [st, setSt] = useState({ status: "idle", members: [], code: null, me: null, offset: 0, rtt: null, error: "", at: null, standings: null, result: null, mic: "", level: 0, left: null });
  const set = (f) => setSt((s) => ({ ...s, ...(typeof f === "function" ? f(s) : f) }));
  const ws = useRef(null),
    left = useRef(false),
    retry = useRef(0),
    timer = useRef(null),
    samples = useRef([]),
    peers = useRef(new Map()),
    micStream = useRef(null),
    live = useRef(st),
    opts = useRef({ play, onAdd, onMic });
  live.current = st;
  opts.current = { play, onAdd, onMic };
  const send = (m) => ws.current?.readyState === 1 && ws.current.send(JSON.stringify(m));

  async function onSignal(m) {
    const role = live.current.me?.role;
    let pc = role === "host" ? peers.current.get(m.from) : peers.current.get("h");
    if (role === "host" && !pc) {
      // スマホのマイク: WebRTC で音声を直接受け取る（サーバーは接続情報を中継するだけ）
      pc = new RTCPeerConnection(RTC);
      peers.current.set(m.from, pc);
      pc.onicecandidate = (e) => e.candidate && send({ t: "signal", to: m.from, data: { ice: e.candidate } });
      pc.ontrack = (e) => {
        set({ mic: "スマホのマイクを受信中。曲を選ぶと、このマイクで採点します。" });
        opts.current.onMic?.(e.streams[0]);
      };
      pc.onconnectionstatechange = () => {
        if (["failed", "disconnected", "closed"].includes(pc.connectionState)) {
          set({ mic: "スマホのマイクが切れました（スマホ側でもう一度参加してください）" });
          opts.current.onMic?.(null);
          peers.current.delete(m.from);
        }
      };
    }
    if (!pc) return;
    if (m.data.sdp) {
      await pc.setRemoteDescription(m.data.sdp);
      if (m.data.sdp.type === "offer") {
        await pc.setLocalDescription(await pc.createAnswer());
        send({ t: "signal", to: m.from, data: { sdp: pc.localDescription } });
      }
    } else if (m.data.ice) await pc.addIceCandidate(m.data.ice).catch(() => {});
  }

  async function startMic() {
    try {
      set({ mic: "マイクを準備中…" });
      const stream = (micStream.current = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }));
      const ctx = new AudioContext(),
        an = ctx.createAnalyser(),
        buf = new Float32Array(1024);
      ctx.createMediaStreamSource(stream).connect(an);
      let last = 0;
      const tick = (now) => {
        if (!micStream.current) return ctx.close();
        if (now - last > 100) {
          last = now;
          an.getFloatTimeDomainData(buf);
          set({ level: Math.min(1, Math.sqrt(buf.reduce((s, x) => s + x * x, 0) / buf.length) * 8) });
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      peers.current.get("h")?.close();
      const pc = new RTCPeerConnection(RTC);
      peers.current.set("h", pc);
      stream.getTracks().forEach((tr) => pc.addTrack(tr, stream));
      pc.onicecandidate = (e) => e.candidate && send({ t: "signal", to: "h", data: { ice: e.candidate } });
      pc.onconnectionstatechange = () =>
        set({ mic: { connected: "PC に声を送信中", failed: "接続できませんでした（同じ Wi-Fi か確認してください）", disconnected: "切断されました。再接続します…" }[pc.connectionState] || "接続中…" });
      await pc.setLocalDescription(await pc.createOffer());
      send({ t: "signal", to: "h", data: { sdp: pc.localDescription } });
    } catch {
      set({ mic: "マイクを使えません。ブラウザの許可（HTTPS）を確認してください。" });
    }
  }

  function open(first) {
    left.current = false;
    const sock = (ws.current = new WebSocket(location.origin.replace(/^http/, "ws") + "/api/live"));
    set((s) => ({ status: s.code ? "reconnecting" : "connecting", error: "" }));
    sock.onopen = () => {
      retry.current = 0;
      sock.send(JSON.stringify(first || { t: "resume", resume: sessionStorage.liveResume }));
      samples.current = [];
      for (let i = 0; i < 5; i++) setTimeout(() => send({ t: "ping", c: Date.now() }), i * 250);
    };
    sock.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      switch (m.t) {
        case "pong": {
          // 時計合わせ: 往復時間が一番短かった測定のずれを使う
          const rtt = Date.now() - m.c;
          samples.current.push({ rtt, offset: m.s - (m.c + rtt / 2) });
          const best = samples.current.reduce((a, b) => (b.rtt < a.rtt ? b : a));
          set({ offset: best.offset, rtt: best.rtt });
          break;
        }
        case "joined":
          sessionStorage.liveResume = m.resume;
          set({ status: "open", code: m.code, me: { id: m.id, role: m.role }, kind: m.kind, song: m.song, members: m.members });
          if (m.role === "mic" && !peers.current.get("h")) startMic();
          break;
        case "members":
          set({ members: m.members });
          break;
        case "song":
          set({ song: m.song });
          break;
        case "cmd":
          if (m.cmd === "add" && songs[m.arg]) opts.current.onAdd?.(m.arg);
          else window.dispatchEvent(new CustomEvent("remote", { detail: m.cmd }));
          break;
        case "signal":
          onSignal(m);
          break;
        case "start":
          set({ at: m.at, result: null, standings: null, song: m.song ?? live.current.song });
          break;
        case "standings":
          set({ standings: m.list });
          break;
        case "result":
          set({ result: m.list });
          break;
        case "error":
          if (m.error === "expired") sessionStorage.removeItem("liveResume");
          set({ error: m.error === "need" ? "対戦は" + needText(m.need) + "です" : ERR[m.error] || m.error, status: live.current.code ? live.current.status : "idle" });
          if (m.error === "expired" || m.error === "notfound") {
            left.current = true;
            sock.close();
          }
          break;
        case "closed":
          left.current = true;
          sessionStorage.removeItem("liveResume");
          set({ status: "closed", code: null, members: [], error: "ホストが部屋を閉じました" });
          break;
      }
    };
    sock.onclose = () => {
      if (left.current) return set((s) => ({ status: s.status === "closed" ? "closed" : "idle" }));
      // 切断: 1→2→4…秒（最大10秒）で再接続し、同じ席に戻る
      set({ status: "reconnecting" });
      timer.current = setTimeout(() => open(null), Math.min(10000, 1000 * 2 ** retry.current++));
    };
  }

  // 対戦のカウントダウン（サーバー時刻）→ 0 になったら全員が自分の端末で歌い始める
  useEffect(() => {
    if (!st.at) return;
    const id = setInterval(() => {
      const ms = st.at - (Date.now() + live.current.offset);
      if (ms > 0) return set({ left: ms });
      clearInterval(id);
      set({ at: null, left: null });
      const role = live.current.me?.role;
      if (role === "player" || role === "host") {
        const sid = live.current.song?.startsWith("s:") ? +live.current.song.slice(2) : 0;
        // 歌い始められなかったとき（権限・マイク）は0点で確定し、相手を待たせない
        Promise.resolve(
          opts.current.play?.(songs[sid] || songs[0], {
            onProgress: (score) => send({ t: "progress", score }),
            onDone: (r) => send({ t: "final", total: r.mic ? r.total : 0 }),
          }),
        ).then((ok) => ok === false && send({ t: "final", total: 0 }));
      }
    }, 50);
    return () => clearInterval(id);
  }, [st.at]);

  useEffect(
    () => () => {
      left.current = true;
      clearTimeout(timer.current);
      ws.current?.close();
      peers.current.forEach((pc) => pc.close());
      micStream.current?.getTracks().forEach((x) => x.stop());
    },
    [],
  );

  return {
    ...st,
    send,
    create: (kind, name, song) => {
      sessionStorage.removeItem("liveResume");
      open({ t: "create", kind, name, song });
    },
    join: (code, role, name) => {
      sessionStorage.removeItem("liveResume");
      open({ t: "join", code, role, name });
    },
    resume: () => sessionStorage.liveResume && !ws.current && open(null),
    setSong: (sid) => send({ t: "song", song: "s:" + sid }),
    leave: () => {
      left.current = true;
      clearTimeout(timer.current);
      send({ t: "leave" });
      ws.current?.close();
      ws.current = null;
      peers.current.forEach((pc) => pc.close());
      peers.current.clear();
      micStream.current?.getTracks().forEach((x) => x.stop());
      micStream.current = null;
      opts.current.onMic?.(null);
      sessionStorage.removeItem("liveResume");
      set({ status: "idle", code: null, members: [], me: null, mic: "", standings: null, result: null, at: null });
    },
  };
}

const ROLE = { host: "画面（PC）", mic: "マイク", remote: "リモコン", player: "プレイヤー" };
function Members({ list }) {
  return (
    <ul className="members">
      {list.map((m) => (
        <li key={m.id}>
          <b>{m.name}</b> {ROLE[m.role]} {m.online ? <Badge>接続中</Badge> : <Badge kind="warn">再接続待ち</Badge>}
        </li>
      ))}
    </ul>
  );
}
function Standings({ list, done }) {
  if (!list?.length) return null;
  return (
    <>
      <h4>{done ? "結果" : "途中経過（音程が合っている割合 %）"}</h4>
      <ol className="standings">
        {list.map((x) => (
          <li key={x.id}>
            {x.name} <b>{x.final ? x.score.toFixed(3) : x.score.toFixed(1) + "%"}</b> {x.final ? "確定" : x.online ? "" : "切断"}
          </li>
        ))}
      </ol>
    </>
  );
}
function Countdown({ ms }) {
  return ms != null ? <p className="countdown">{Math.ceil(ms / 1000)}</p> : null;
}

// PC（画面）側
export function RoomHost({ live, name, t }) {
  const [song, setSong] = useState(0);
  const need = useGate().need("battle");
  if (!live.code)
    return (
      <section className="room">
        <p>{t("PC を画面にして、スマホをマイクやリモコンにできます。同じ Wi-Fi につないでください。")}</p>
        <button className="primary" onClick={() => live.create("karaoke", name)}>
          {t("部屋を作る")}（カラオケ）
        </button>{" "}
        {need ? <Lock need={need}>リアルタイム対戦の部屋</Lock> : <button onClick={() => live.create("battle", name, "s:" + song)}>{t("部屋を作る")}（リアルタイム対戦）</button>}
        {live.status === "connecting" && <p>接続中…</p>}
        <Err e={live.error} />
      </section>
    );
  const link = location.origin + "/#live=" + live.code;
  return (
    <section className="room">
      <h3>
        {t("招待コード")} <code className="room-code">{live.code}</code> {live.kind === "battle" ? <Badge kind="warn">リアルタイム対戦</Badge> : <Badge>カラオケ</Badge>}{" "}
        {live.status !== "open" && <Badge kind="warn">再接続中</Badge>}
      </h3>
      <div className="row wrap">
        <QRCodeSVG value={link} size={150} marginSize={3} aria-label="参加用QRコード" />
        <div>
          <p>スマホのカメラで読み取るか、{location.host}/#live で招待コードを入力してください。</p>
          <p className="muted">
            時計のずれ {Math.round(live.offset)}ms ・ 往復 {live.rtt ?? "-"}ms
          </p>
          {live.mic && <p>{live.mic}</p>}
        </div>
      </div>
      <Members list={live.members} />
      {live.kind === "battle" && (
        <>
          <label>
            {t("曲")}{" "}
            <select
              value={live.song?.startsWith("s:") ? +live.song.slice(2) : song}
              onChange={(e) => {
                setSong(+e.target.value);
                live.setSong(+e.target.value);
              }}
            >
              {songs.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title}
                </option>
              ))}
            </select>
          </label>{" "}
          <button className="primary" disabled={live.left != null} onClick={() => live.send({ t: "start", in: 5000 })}>
            {t("対戦を始める")}
          </button>
          <Countdown ms={live.left} />
          <Standings list={live.result || live.standings} done={!!live.result} />
          {live.result && <p className="muted">各自の端末で、自分の声を自分の伴奏に対して採点しています（通信の遅れは点数に影響しません）。</p>}
        </>
      )}
      <button onClick={live.leave}>{t("退出")}</button>
    </section>
  );
}

// スマホ側（#live=CODE）
export function LiveJoin({ live, code: initial, name, t }) {
  const [code, setCode] = useState(initial || "");
  useEffect(() => {
    live.resume();
  }, []);
  if (!live.code)
    return (
      <section className="room phone">
        <h2>SINGLO ・ {t("部屋に入る")}</h2>
        <input aria-label={t("招待コード")} value={code} maxLength={6} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))} placeholder="ABC234" />
        <div className="stack">
          <button className="primary" disabled={code.length !== 6} onClick={() => live.join(code, "mic", name)}>
            {t("マイクとして参加")}
          </button>
          <button disabled={code.length !== 6} onClick={() => live.join(code, "remote", name)}>
            {t("リモコンとして参加")}
          </button>
          <button disabled={code.length !== 6} onClick={() => live.join(code, "player", name)}>
            {t("プレイヤーとして参加")}
          </button>
        </div>
        {["connecting", "reconnecting"].includes(live.status) && <p>接続中…</p>}
        <Err e={live.error} />
        <p>
          <a href="/">SINGLO のトップへ</a>
        </p>
      </section>
    );
  const cmd = (c, arg) => live.send({ t: "cmd", cmd: c, arg });
  const role = live.me?.role;
  return (
    <section className="room phone">
      <h2>
        {live.code} ・ {ROLE[role]} {live.status !== "open" && <Badge kind="warn">再接続中</Badge>}
      </h2>
      {role === "mic" && (
        <>
          <p>{live.mic}</p>
          <div className="meter" aria-label="入力レベル">
            <i style={{ width: live.level * 100 + "%" }} />
          </div>
          <p className="muted">PC の画面で曲を選ぶと、このスマホの声で採点されます。画面を消さずにお使いください。</p>
        </>
      )}
      {role !== "mic" && (
        <div className="stack">
          <button onClick={() => cmd("pause")}>一時停止 / 再開</button>
          <div className="row">
            <button onClick={() => cmd("down")}>キー −</button>
            <button onClick={() => cmd("up")}>キー ＋</button>
          </div>
          {role === "remote" &&
            songs.map((s) => (
              <button key={s.id} className="soft" onClick={() => cmd("add", s.id)}>
                予約 ＋ {s.title}
              </button>
            ))}
        </div>
      )}
      {role === "player" && (
        <>
          <p className="muted">ホストが対戦を始めると、全員が同じ時刻に歌い始めます。この端末のマイクで採点します。</p>
          <Countdown ms={live.left} />
          <Standings list={live.result || live.standings} done={!!live.result} />
        </>
      )}
      <Members list={live.members} />
      <button onClick={live.leave}>{t("退出")}</button>
    </section>
  );
}
