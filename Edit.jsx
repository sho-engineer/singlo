import React, { useState } from "react";
export function Edit({ src }) {
  let [buf, B] = useState(),
    [error, E] = useState(""),
    [opt, O] = useState([0, 0, 1, 0]),
    [url, U] = useState("");
  async function load() {
    let ctx = new AudioContext();
    try {
      let data = await ctx.decodeAudioData(
        await (await fetch(src)).arrayBuffer(),
      );
      B(data);
      O([0, data.duration, 1, 0]);
    } catch {
      E("このブラウザでは編集用の変換に対応していません");
    } finally {
      ctx.close();
    }
  }
  function render() {
    let [a, b, g, f] = opt,
      sr = buf.sampleRate,
      start = Math.floor(a * sr),
      len = Math.floor(b * sr) - start;
    if (len < 1) return;
    let out = new ArrayBuffer(44 + 2 * len),
      v = new DataView(out),
      put = (at, str) =>
        [...str].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
    put(0, "RIFF");
    put(8, "WAVEfmt ");
    put(36, "data");
    for (let [at, n] of [
      [4, 36 + 2 * len],
      [16, 16],
      [24, sr],
      [28, sr * 2],
      [40, len * 2],
    ])
      v.setUint32(at, n, true);
    for (let [at, n] of [
      [20, 1],
      [22, 1],
      [32, 2],
      [34, 16],
    ])
      v.setUint16(at, n, true);
    let x = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      let fade = f ? Math.min(1, i / (sr * f), (len - i - 1) / (sr * f)) : 1;
      v.setInt16(
        44 + 2 * i,
        Math.max(-1, Math.min(1, x[start + i] * g * fade)) * 32767,
        true,
      );
    }
    if (url) URL.revokeObjectURL(url);
    U(URL.createObjectURL(new Blob([out], { type: "audio/wav" })));
  }
  React.useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  return (
    <details>
      <summary>録音を編集</summary>
      {buf ? (
        <>
          {["開始秒", "終了秒", "音量", "前後フェード秒"].map((t, i) => (
            <div key={t}>
              {t} {opt[i].toFixed(2)}
              <input
                type="range"
                min={0}
                max={[buf.duration, buf.duration, 2, 3][i]}
                step=".01"
                value={opt[i]}
                onChange={(e) => {
                  O(opt.map((n, j) => (i === j ? +e.target.value : n)));
                  U("");
                }}
              />
            </div>
          ))}
          <button disabled={opt[1] <= opt[0]} onClick={render}>
            編集を試聴
          </button>
          {url && (
            <>
              <audio controls src={url} />
              <a download="vocal.wav" href={url}>
                WAV保存
              </a>
            </>
          )}
        </>
      ) : (
        <button onClick={load}>元の録音を読み込む</button>
      )}
      {error}
    </details>
  );
}
