import React, { useEffect, useState, useRef } from "react";
import { yin } from "./sound";
import { microphone } from "./Player";
import { songs } from "./music";
const note = (p) =>
  ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"][
    Math.round(p) % 12
  ] +
  (Math.floor(Math.round(p) / 12) - 1);
export function Range({ choose }) {
  let [range, set] = useState(JSON.parse(localStorage.range || "null")),
    [msg, show] = useState(""),
    [active, toggle] = useState(false),
    cancel = useRef();
  useEffect(() => () => cancel.current?.(), []);
  async function test() {
    let ctx = new AudioContext(),
      samples = [],
      timer,
      stream,
      end = false;
    cancel.current = () => {
      if (end) return;
      end = true;
      clearInterval(timer);
      ctx.close();
      stream?.getTracks().forEach((t) => t.stop());
      toggle(false);
    };
    toggle(true);
    show("マイクを許可してください");
    try {
      stream = await microphone();
      if (end) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      let a = ctx.createAnalyser(),
        buf = new Float32Array(2048),
        t = ctx.currentTime;
      ctx.createMediaStreamSource(stream).connect(a);
      timer = setInterval(() => {
        a.getFloatTimeDomainData(buf);
        let { pitch } = yin(buf, ctx.sampleRate);
        if (pitch) samples.push(pitch);
        let remaining = Math.ceil(30 - ctx.currentTime + t);
        show(
          "● マイク使用中 ・ " +
            remaining +
            "秒　" +
            (pitch ? note(pitch) : "…"),
        );
        if (remaining <= 0) {
          cancel.current();
          if (samples.length < 30) return show("発声データが不足しています");
          samples.sort((a, b) => a - b);
          let v = [0.05, 0.95].map(
            (q) => samples[Math.floor(samples.length * q)],
          );
          localStorage.range = JSON.stringify(v);
          set(v);
          show("");
        }
      }, 60);
    } catch {
      cancel.current();
      show("マイクの許可を確認してください");
    }
  }
  const center = (s) => {
    const pitches = s.notes.map((n) => n.p);
    return (Math.min(...pitches) + Math.max(...pitches)) / 2;
  };
  let target =
    range &&
    songs
      .slice()
      .sort(
        (a, b) =>
          Math.abs(center(a) - (range[0] + range[1]) / 2) -
          Math.abs(center(b) - (range[0] + range[1]) / 2),
      )[0];
  let key =
    target &&
    Math.min(
      8,
      Math.max(-8, Math.round((range[0] + range[1]) / 2 - center(target))),
    );
  return (
    <section>
      <h3>音域チェック</h3>
      <p>
        楽な声で「あー」と低めから高めへゆっくり往復。無理に伸ばさず、休みながら試してください。
      </p>
      <button
        className="soft"
        onClick={() => (active ? cancel.current() : test())}
      >
        {active ? "中止" : "30秒のテストを開始"}
      </button>
      {msg}
      {range && (
        <p>
          発声の中央90%　{range.map(note).join(" 〜 ")}
          <button
            disabled={active}
            onClick={() => {
              localStorage["key" + target.id] = key;
              choose(target);
            }}
          >
            {target.title} を推奨キー {key} で歌う
          </button>
        </p>
      )}
    </section>
  );
}
export function Radar({ values }) {
  function points(data) {
    return data
      .map((r, i) =>
        [
          110 + 72 * r * Math.sin((i * Math.PI) / 3),
          100 - 72 * r * Math.cos((i * Math.PI) / 3),
        ].join(","),
      )
      .join(" ");
  }
  return (
    <svg width="220" height="200" style={{ display: "block", margin: "auto" }}>
      {[1, 0.75, 0.5, 0.25].map((r) => (
        <polygon
          key={r}
          points={points(Array(6).fill(r))}
          stroke="#9995"
          fill="none"
        />
      ))}
      <polygon
        points={points(values.map((x, i) => x / [40, 15, 15, 15, 10, 5][i]))}
        fill="#7657ff55"
        stroke="#7657ff"
      />
      {["音程", "リズム", "安定", "抑揚", "持続", "語尾"].map((t, i) => (
        <text
          key={i}
          fontSize="12"
          textAnchor="middle"
          fill="currentColor"
          x={110 + 95 * Math.sin((i * Math.PI) / 3)}
          y={104 - 90 * Math.cos((i * Math.PI) / 3)}
        >
          {t}
        </text>
      ))}
    </svg>
  );
}
