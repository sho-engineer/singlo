// カラオケの選曲機（デンモク）風の探し方: 曲名・歌手名・歌詞・ランキング
import React, { useEffect, useMemo, useState } from "react";
import { Search, Crown, Mic2, Video as YT, ChevronRight } from "lucide-react";
import { songs } from "./music";
import { hits } from "./hits";
import { useGate, needText } from "./Access";

const norm = (t) =>
  String(t)
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/[\s.・'’!?！？、。]/g, "");

// みんなのランキングに「歌った」「選んだ」を1回だけ数えてもらう（曲の種類と番号だけを送る）
export function report(key) {
  fetch("/api/rank", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key }),
    keepalive: true,
  }).catch(() => {});
}
export const hitKey = (term) =>
  hits.some((h) => h.term === term) ? "h:" + term : null;

// 内蔵曲と有名曲を1つの一覧にする
const catalog = [
  ...songs.map((s) => ({
    key: "s:" + s.id,
    song: s,
    title: s.title,
    artist: s.artist,
    genre: s.genre,
    lyrics: s.lines,
  })),
  ...hits.map((h) => ({
    key: "h:" + h.term,
    hit: h,
    title: h.title,
    artist: h.artist,
    genre: h.genre,
  })),
];
const byKey = new Map(catalog.map((c) => [c.key, c]));

const ROWS = [
  ["あ", "あいうえおぁぃぅぇぉゔ"],
  ["か", "かきくけこがぎぐげご"],
  ["さ", "さしすせそざじずぜぞ"],
  ["た", "たちつてとだぢづでどっ"],
  ["な", "なにぬねの"],
  ["は", "はひふへほばびぶべぼぱぴぷぺぽ"],
  ["ま", "まみむめも"],
  ["や", "やゆよゃゅょ"],
  ["ら", "らりるれろ"],
  ["わ", "わをん"],
];
function initial(name) {
  const c = norm(name)[0] || "";
  if (/[a-z]/.test(c)) return c.toUpperCase();
  const row = ROWS.find(([, chars]) => chars.includes(c));
  return row ? row[0] : "#";
}
const artists = (() => {
  const map = new Map();
  for (const c of catalog) {
    const a = map.get(c.artist) || { name: c.artist, count: 0, builtIn: false };
    a.count++;
    a.builtIn ||= !!c.song;
    map.set(c.artist, a);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "ja"));
})();
const INDEX = [...ROWS.map(([k]) => k), ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "#"];

function Row({ item, rank, note, choose, open }) {
  const gate = useGate();
  const need = item.song ? gate.songNeed(item.song) : gate.termNeed(item.hit.term);
  const play = () => {
    if (item.song) choose(item.song);
    else {
      const key = hitKey(item.hit.term);
      if (key) report(key);
      open(item.hit.term);
    }
  };
  return (
    <button className="k-row" onClick={play}>
      {rank != null && (
        <b className={"k-rank" + (rank <= 3 ? " top" + rank : "")}>{rank}</b>
      )}
      {item.song ? (
        <img src={item.song.cover} alt="" />
      ) : (
        <span className="k-yt">
          <YT size={20} />
        </span>
      )}
      <span className="k-name">
        {item.title}
        <small>
          {item.artist}
          {note && " ・ " + note}
        </small>
        {need && <em className="lock-tag">{needText(need)}</em>}
      </span>
      <span className={"k-badge" + (item.song ? " on" : "")}>
        {item.song ? "採点バー・歌詞" : "YouTube"}
      </span>
      <ChevronRight size={18} />
    </button>
  );
}

export function Finder({ history, choose, open }) {
  const [mode, setMode] = useState("title"),
    [text, setText] = useState(""),
    [letter, setLetter] = useState(""),
    [artist, setArtist] = useState("");
  const q = norm(text);
  const results = useMemo(() => {
    if (mode === "rank") return [];
    if (mode === "artist" && artist)
      return catalog.filter((c) => c.artist === artist);
    if (!q) return [];
    if (mode === "title")
      return catalog.filter((c) => norm(c.title).includes(q)).slice(0, 60);
    if (mode === "lyrics")
      return catalog
        .filter((c) => c.lyrics?.some((l) => norm(l).includes(q)))
        .map((c) => ({
          ...c,
          note: "「" + c.lyrics.find((l) => norm(l).includes(q)) + "」",
        }));
    return [];
  }, [mode, q, artist]);
  const shownArtists =
    mode === "artist" && !artist
      ? artists.filter((a) =>
          q ? norm(a.name).includes(q) : !letter || initial(a.name) === letter,
        )
      : [];
  const tabs = [
    ["title", "曲名"],
    ["artist", "歌手名"],
    ["lyrics", "歌詞"],
    ["rank", "ランキング"],
  ];
  return (
    <section className="finder">
      <div className="finder-tabs" role="tablist">
        {tabs.map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={mode === k}
            onClick={() => {
              setMode(k);
              setArtist("");
              setText("");
            }}
          >
            {k === "rank" ? <Crown size={16} /> : <Search size={16} />}
            {label}
          </button>
        ))}
      </div>
      {mode !== "rank" && (
        <label className="finder-input">
          <Search size={18} />
          <input
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setArtist("");
            }}
            placeholder={
              mode === "title"
                ? "曲名の一部を入力（例: 星）"
                : mode === "artist"
                  ? "歌手名の一部を入力"
                  : "覚えている歌詞の一部（内蔵曲）"
            }
            aria-label={tabs.find((t) => t[0] === mode)[1] + "で探す"}
          />
        </label>
      )}
      {mode === "artist" && !artist && !q && (
        <div className="finder-index">
          {INDEX.map((k) => (
            <button
              key={k}
              aria-pressed={letter === k}
              onClick={() => setLetter(letter === k ? "" : k)}
            >
              {k === "#" ? "漢字・他" : k}
            </button>
          ))}
        </div>
      )}
      {shownArtists.length > 0 && (
        <div className="finder-artists">
          {shownArtists.map((a) => (
            <button key={a.name} onClick={() => setArtist(a.name)}>
              <Mic2 size={16} />
              {a.name}
              <small>{a.count}曲</small>
            </button>
          ))}
        </div>
      )}
      {artist && (
        <div className="row finder-back">
          <b>{artist}</b>
          <button onClick={() => setArtist("")}>歌手一覧へ戻る</button>
        </div>
      )}
      {mode !== "rank" && (
        <div className="k-list">
          {results.map((item) => (
            <Row
              key={item.key}
              item={item}
              note={item.note}
              choose={choose}
              open={open}
            />
          ))}
          {q && !results.length && mode !== "artist" && (
            <p className="muted">
              見つかりませんでした。
              {mode === "lyrics" &&
                "歌詞で探せるのは、採点バーのある内蔵曲だけです。"}
            </p>
          )}
        </div>
      )}
      {mode === "rank" && (
        <Ranking history={history} choose={choose} open={open} />
      )}
    </section>
  );
}

function Ranking({ history, choose, open }) {
  const [tab, setTab] = useState("all"),
    [all, setAll] = useState(null);
  useEffect(() => {
    fetch("/api/rank")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then(setAll)
      .catch(() => setAll(false));
  }, []);
  const sung = history.filter((h) => h.mic && songs[h.sid]);
  const counts = {},
    best = {};
  for (const h of sung) {
    counts[h.sid] = (counts[h.sid] || 0) + 1;
    if (!h.practice) best[h.sid] = Math.max(best[h.sid] ?? 0, h.total);
  }
  let rows = [];
  if (tab === "all" && all)
    rows = all.items
      .map((x) => ({ item: byKey.get(x.key), note: "今週 " + x.count + "回" }))
      .filter((x) => x.item);
  if (tab === "mine")
    rows = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .map(([sid, n]) => ({ item: byKey.get("s:" + sid), note: n + "回" }));
  if (tab === "best")
    rows = Object.entries(best)
      .sort((a, b) => b[1] - a[1])
      .map(([sid, s]) => ({
        item: byKey.get("s:" + sid),
        note: "最高 " + s.toFixed(3) + "点",
      }));
  return (
    <div className="ranking">
      <div className="genres">
        {[
          ["all", "みんなの人気（今週）"],
          ["mine", "よく歌う曲"],
          ["best", "自己ベスト"],
        ].map(([k, label]) => (
          <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </div>
      {tab === "all" && all === null && <p className="muted">読み込み中…</p>}
      {tab === "all" && all === false && (
        <p className="muted">
          みんなのランキングは集計サーバーにつながると表示されます。
        </p>
      )}
      {tab === "all" && all && !rows.length && (
        <p className="muted">
          今週はまだ集計がありません。最初の1曲を歌ってみよう。
        </p>
      )}
      {tab !== "all" && !rows.length && (
        <p className="muted">この端末で採点した曲がここに並びます。</p>
      )}
      <div className="k-list">
        {rows.map((x, i) => (
          <Row
            key={x.item.key}
            item={x.item}
            rank={i + 1}
            note={x.note}
            choose={choose}
            open={open}
          />
        ))}
      </div>
      {tab === "all" && all && (
        <small className="muted">
          曲ごとの回数だけを数えています。誰が歌ったかは記録しません。
        </small>
      )}
    </div>
  );
}
