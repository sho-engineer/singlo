import { savedVideos } from "./youtube";
import React, { useEffect, useState, useRef } from "react";
import {
  Mic,
  ExternalLink,
  Square,
  Search,
  ChevronRight,
  Video,
} from "lucide-react";
import { microphone } from "./Player";
import { yin, hz } from "./sound";
import { videoId, summarize, deviation } from "./youtube";
export function VideoLink({ open }) {
  return (
    <button className="video-link" onClick={open}>
      <Video />
      YouTubeで歌う<small>曲を検索・共有リンクから再生</small>
      <ChevronRight />
    </button>
  );
}
const note = (p) =>
  ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"][
    Math.round(p) % 12
  ] +
  (Math.floor(Math.round(p) / 12) - 1);
function Voice() {
  const [status, S] = useState("off"),
    [data, D] = useState({}),
    session = useRef();
  function stop() {
    const r = session.current;
    if (!r) return;
    session.current = null;
    clearInterval(r.timer);
    r.stream?.getTracks().forEach((t) => t.stop());
    r.ctx?.close();
    S("done");
  }
  useEffect(() => {
    const blur = () => {
      if (document.hidden) stop();
    };
    document.addEventListener("visibilitychange", blur);
    window.addEventListener("pagehide", stop);
    return () => {
      stop();
      window.removeEventListener("pagehide", stop);
      document.removeEventListener("visibilitychange", blur);
    };
  }, []);
  async function start() {
    const r = (session.current = {});
    S("wait");
    D({});
    try {
      const ctx = (r.ctx = new AudioContext());
      await ctx.resume();
      if (session.current !== r) return;
      const stream = await microphone();
      if (session.current !== r) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      r.stream = stream;
      stream.getAudioTracks()[0].onended = stop;
      const analyser = ctx.createAnalyser(),
        buf = new Float32Array(2048);
      analyser.fftSize = buf.length;
      ctx.createMediaStreamSource(stream).connect(analyser);
      let pitches = [],
        recent = [],
        range = null;
      S("on");
      r.timer = setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        const { pitch } = yin(buf, ctx.sampleRate);
        if (Number.isFinite(pitch)) {
          pitches.push(pitch);
          recent.push(pitch);
          if (recent.length > 10) recent.shift();
          if (pitches.length % 10 === 0) range = summarize(pitches);
        } else recent = [];
        D({ pitch, range, dev: deviation(recent) });
      }, 60);
    } catch {
      if (session.current === r) {
        stop();
        S("error");
      }
    }
  }
  const on = status === "on",
    busy = on || status === "wait";
  return (
    <section className="voice">
      <h3>
        {on ? "マイク使用中" : status === "done" ? "測定終了" : "歌声チェック"}
      </h3>
      <button
        className={busy ? "soft" : "primary"}
        onClick={busy ? stop : start}
      >
        {busy ? <Square size={18} /> : <Mic size={18} />}
        {on ? "測定を終了" : busy ? "キャンセル" : "マイクで測定"}
      </button>
      {status === "error" && (
        <p role="alert">
          マイクを利用できません。ブラウザの権限と接続を確認してください。
        </p>
      )}
      {status === "wait" && <p>マイクの使用を許可してください。</p>}
      {on && (
        <h2>
          {data.pitch
            ? note(data.pitch) + " ・ " + Math.round(hz(data.pitch)) + " Hz"
            : "声を待っています"}
        </h2>
      )}
      <p>
        声域の目安　
        <b>{data.range ? data.range.map(note).join(" 〜 ") : "—"}</b>
      </p>
      {on && (
        <p>
          直近の音程の揺れ　<b>{data.dev == null ? "—" : data.dev + " ¢"}</b>
        </p>
      )}
      <small>
        イヤホン推奨。声域は検出音の中央90％です。同じ音を伸ばしたとき、揺れが小さいほど安定しています。音の移り変わりや伴奏の音漏れも数値に影響します。
      </small>
      <small>
        解析は端末内のみ。録音・送信・曲に対する精密採点は行いません。
      </small>
    </section>
  );
}
export function Youtube({ initial, term = "", internal = false }) {
  const [input, I] = useState(internal && term ? term : initial),
    [id, V] = useState(() => {
      const links = savedVideos();
      return Object.hasOwn(links, term) ? links[term] : "";
    }),
    [msg, M] = useState(""),
    [results, R] = useState([]),
    [enabled, E] = useState(internal),
    [busy, B] = useState(false);
  const query = input.trim(),
    code = videoId(query),
    invalid = /^https?:/i.test(query) && !code;
  const search =
    "https://www.youtube.com/results?search_query=" +
    encodeURIComponent(query + " カラオケ");
  useEffect(() => {
    fetch("/api/youtube")
      .then((r) => r.json())
      .then((x) => E(x.enabled === true))
      .catch(() => {});
  }, []);
  const [links, saveLinks] = useState(() => savedVideos());
  const save = (key, value) => {
    const next = { ...links };
    if (value) next[key] = value;
    else delete next[key];
    localStorage.singloVideos = JSON.stringify(next);
    saveLinks(next);
  };
  useEffect(() => {
    if (internal && term && !links[term]) submit({ preventDefault() {} });
  }, []);
  async function submit(e) {
    e.preventDefault();
    if (code) {
      V(code);
      M("");
      R([]);
      return;
    }
    if (invalid || !query) return;
    if (!enabled) {
      window.open(search, "_blank", "noopener,noreferrer");
      return;
    }
    B(true);
    M("");
    R([]);
    try {
      const r = await fetch("/api/youtube?q=" + encodeURIComponent(query));
      if (r.status === 429) {
        M("検索が集中しています。少し待って再試行してください。");
        return;
      }
      if (!r.ok) throw Error();
      const list = await r.json();
      R(list);
      if (!list.length) M("埋め込み対応の動画が見つかりませんでした。");
    } catch {
      M(
        "検索に接続できません。YouTubeで検索し、共有リンクを貼り付けてください。",
      );
    } finally {
      B(false);
    }
  }
  return (
    <div className="yt">
      {term && (
        <div className="selection">
          <b>{term}</b>
          {!internal && (
            <a
              href={
                "https://www.youtube.com/results?search_query=" +
                encodeURIComponent(term + " カラオケ")
              }
              target="_blank"
              rel="noopener"
            >
              YouTubeで検索 <ExternalLink size={15} />
            </a>
          )}
        </div>
      )}
      <form onSubmit={submit}>
        <label htmlFor="yt-query">
          曲名・アーティスト名、またはYouTube Musicの共有リンク
        </label>
        <div className="row">
          <input
            id="yt-query"
            type="search"
            maxLength={1024}
            disabled={busy}
            value={input}
            placeholder={
              term ? "共有リンクをここに貼り付け" : "曲名または動画URL"
            }
            onChange={(e) => {
              I(e.target.value);
              M("");
              R([]);
            }}
          />
          <button className="primary" disabled={!query || invalid || busy}>
            {code ? <Video /> : <Search />}
            {code
              ? "動画を開く"
              : busy
                ? "検索中"
                : enabled
                  ? "動画検索"
                  : "YouTubeで検索"}
          </button>
        </div>
        {invalid ? (
          <p role="alert">曲単体の共有リンクを貼り付けてください。</p>
        ) : (
          <small>
            {!enabled && "検索は別タブで開きます。"}
            YouTubeで「共有」→「コピー」を選び、ここに貼り付けて「動画を開く」を押してください。
          </small>
        )}
        <small>
          動画の読み込み時にYouTubeへ接続します。利用が認められた動画を選んでください。
        </small>
        {msg && (
          <p>
            {msg}{" "}
            <a href={search} target="_blank" rel="noopener">
              YouTubeで検索
            </a>
          </p>
        )}
      </form>
      {!id && Object.keys(links).length > 0 && (
        <section>
          <h3>保存した動画リンク</h3>
          {Object.entries(links).map(([key, value]) => (
            <div key={key} className="row">
              <button
                onClick={() => {
                  V(value);
                  R([]);
                }}
              >
                {key}
              </button>
              <button onClick={() => save(key, null)}>削除</button>
            </div>
          ))}
        </section>
      )}
      {results.map((item) => (
        <button
          key={item.id}
          className="yt-result"
          onClick={() => {
            V(item.id);
            R([]);
          }}
        >
          <img src={item.image} alt="" />
          <div>
            {item.title}
            <small>{item.channel} ・ YouTube</small>
          </div>
        </button>
      ))}
      {id && (
        <div key={id} className="yt-stage">
          <div>
            <iframe
              title="YouTube 動画プレーヤー"
              src={
                "https://www.youtube-nocookie.com/embed/" +
                id +
                "?playsinline=1"
              }
              allow="encrypted-media; fullscreen; picture-in-picture"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
            />
            <div className="row">
              <a
                target="_blank"
                rel="noopener"
                href={"https://www.youtube.com/watch?v=" + id}
              >
                YouTubeで開く <ExternalLink size={15} />
              </a>
              <button onClick={() => V("")}>動画を閉じる</button>
            </div>
            {!Object.values(links).includes(id) && (
              <button
                className="soft"
                onClick={() => {
                  const name =
                    term ||
                    window.prompt("この端末に保存するリンク名", term || "");
                  if (
                    name?.trim() &&
                    (!Object.hasOwn(links, name.trim()) ||
                      confirm("同名のリンクを上書きしますか？"))
                  )
                    save(name.trim(), id);
                }}
              >
                リンクを保存
              </button>
            )}
            <small>
              動画内の再生ボタンを押してください。埋め込みが制限されている場合は別の動画を選んでください。
            </small>
          </div>
          <Voice />
        </div>
      )}
    </div>
  );
}
