import React, { useState, useEffect, useRef } from "react";
import { QRCodeSVG } from "qrcode.react";
import { songs } from "./music";
const url = location.origin.replace(/^http/, "ws") + "/api/remote";
export function useHost(queue, U) {
  let [id, set] = useState(""),
    [count, C] = useState(0),
    socket = useRef(),
    ref = useRef();
  ref.current = queue;
  function connect() {
    if (socket.current) {
      socket.current.close();
      return;
    }
    let ws = (socket.current = new WebSocket(url));
    ws.onopen = () => ws.send("new");
    ws.onmessage = ({ data }) => {
      if (data.startsWith("count")) C(+data.slice(5));
      else if (data.startsWith("add")) U([...ref.current, +data.slice(3)]);
      else if (data.length === 36) set(data);
      else window.dispatchEvent(new CustomEvent("remote", { detail: data }));
    };
    ws.onclose = () => {
      socket.current = null;
      set("");
      C(0);
    };
  }
  return (
    <section>
      <h3>スマホリモコン</h3>
      {id && (
        <>
          <QRCodeSVG
            value={location.origin + "/app/#remote=" + id}
            size={180}
            marginSize={4}
          />
          <p>接続 {count} 台 ・ 最大15分。信頼できる人だけに見せてください。</p>
        </>
      )}
      <button className="soft" onClick={connect}>
        {id ? "接続終了" : "QRコードを表示"}
      </button>
    </section>
  );
}
export function Remote() {
  let [msg, M] = useState("接続中"),
    socket = useRef();
  useEffect(() => {
    let ws = (socket.current = new WebSocket(url));
    ws.onopen = () => ws.send(location.hash.slice(8));
    ws.onmessage = () => M("接続済み");
    ws.onclose = () => M("接続終了");
    return () => ws.close();
  }, []);
  function send(x) {
    if (socket.current.readyState === 1) socket.current.send(x);
  }
  return (
    <section>
      <h2>リモコン ・ {msg}</h2>
      <button onClick={() => send("pause")}>一時停止 / 再開</button>
      <button onClick={() => send("down")}>キー −</button>
      <button onClick={() => send("up")}>キー ＋</button>
      {songs.map((s) => (
        <button
          key={s.id}
          className="full soft"
          onClick={() => send("add" + s.id)}
        >
          予約 ＋ {s.title}
        </button>
      ))}
    </section>
  );
}
