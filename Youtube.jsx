import { savedVideos } from "./youtube";
import React, { useEffect, useState, useRef } from "react";
import {
  Mic,
  ExternalLink,
  Square,
  Search,
  ChevronRight,
  Video,
  ChevronDown,
  Eye,
  EyeOff,
} from "lucide-react";
import { microphone, ComboBurst } from "./Player";
import { voiceLane } from "./pitch";
import { detect, NAMES } from "./technique";
import { Reveal } from "./Reveal";
import { yin, hz } from "./sound";
import { Lock } from "./Access";
import { videoId, summarize, deviation } from "./youtube";
import {
  freeScore,
  harmony,
  chromaFrom,
  keyOf,
  sumChroma,
  STEP,
} from "./freescore";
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
const canShareTab =
  typeof navigator !== "undefined" &&
  !!navigator.mediaDevices?.getDisplayMedia &&
  !/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
function bestScores() {
  try {
    return JSON.parse(localStorage.ytBest || "{}");
  } catch {
    return {};
  }
}
// 埋め込みプレーヤーへの命令（enablejsapi=1 の iframe に postMessage で送る）
function command(frame, func) {
  frame?.contentWindow?.postMessage(
    JSON.stringify({ event: "command", func, args: [] }),
    "*",
  );
}
function Voice({ id, title, frame, onSing }) {
  const [status, S] = useState("off"),
    [data, D] = useState({}),
    [withTab, setWithTab] = useState(false),
    [result, setResult] = useState(null),
    [best, setBest] = useState(() => bestScores()[id]),
    [error, setError] = useState(""),
    session = useRef();
  function stop() {
    const r = session.current;
    if (!r) return;
    session.current = null;
    clearInterval(r.timer);
    command(frame?.current, "pauseVideo");
    onSing?.(false);
    r.stream?.getTracks().forEach((t) => t.stop());
    r.tab?.getTracks().forEach((t) => t.stop());
    r.ctx?.close();
    const res = r.frames ? freeScore(r.frames) : null;
    if (res) res.prev = bestScores()[id];
    setResult(res || (r.frames?.length ? "short" : null));
    if (res) {
      const all = bestScores();
      if (!(all[id] >= res.total)) {
        all[id] = +res.total.toFixed(3);
        localStorage.ytBest = JSON.stringify(all);
        setBest(all[id]);
      }
    }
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
    setResult(null);
    setError("");
    try {
      // タブの音（伴奏）の共有は、ボタン操作の直後に求める必要がある
      if (withTab) {
        const tab = await navigator.mediaDevices.getDisplayMedia({
          video: true,
          audio: { suppressLocalAudioPlayback: false },
          preferCurrentTab: true,
          selfBrowserSurface: "include",
          systemAudio: "exclude",
        });
        r.tab = tab;
        if (!tab.getAudioTracks().length) {
          setError(
            "タブの音声が共有されていません。共有画面で「このタブ」を選び、「タブの音声も共有する」をオンにしてください。",
          );
          stop();
          S("off");
          return;
        }
      }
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
      let bgm, spec, bbuf;
      if (r.tab) {
        r.tab.getAudioTracks()[0].onended = stop;
        bgm = ctx.createAnalyser();
        bgm.fftSize = 8192;
        bgm.smoothingTimeConstant = 0.5;
        spec = new Float32Array(bgm.frequencyBinCount);
        bbuf = new Float32Array(2048);
        ctx.createMediaStreamSource(r.tab).connect(bgm);
      }
      const frames = (r.frames = []);
      // 歌唱画面用: 歌った音（半音ごとのバー）・歌声の線・コンボ
      Object.assign(r, {
        t0: performance.now(),
        notes: [],
        trace: [],
        cur: null,
        combo: 0,
        judge: "",
        center: 62,
        techSeen: 0,
        techCheck: 0,
      });
      const judgeNote = (n) => {
        if (n.judged) return;
        n.judged = true;
        if (n.t1 - n.t0 < 0.3) return;
        const cents =
          (n.ps.reduce((a, p) => a + Math.abs(p - n.p), 0) / n.ps.length) * 100;
        const fit = n.hs.length
          ? n.hs.reduce((a, x) => a + x, 0) / n.hs.length
          : null;
        n.good = cents < 35 && (fit == null || fit >= 0.6);
        if (n.good) {
          r.combo++;
          r.judge =
            cents < 18 && (fit == null || fit >= 0.9) ? "PERFECT" : "GREAT";
          if (r.combo % 10 === 0) r.flash = performance.now() + 1300;
        } else {
          r.combo = 0;
          r.judge = "GOOD";
        }
      };
      let pitches = [],
        recent = [],
        range = null,
        fits = [],
        song = null;
      S("on");
      onSing?.(true);
      command(frame?.current, "playVideo");
      r.timer = setInterval(() => {
        analyser.getFloatTimeDomainData(buf);
        const { pitch, rms = 0 } = yin(buf, ctx.sampleRate);
        const f = { pitch: Number.isFinite(pitch) ? pitch : NaN, rms };
        if (bgm) {
          bgm.getFloatFrequencyData(spec);
          bgm.getFloatTimeDomainData(bbuf);
          f.bgm = Math.sqrt(bbuf.reduce((s, x) => s + x * x, 0) / bbuf.length);
          f.chroma = chromaFrom(spec, ctx.sampleRate, bgm.fftSize);
        }
        if (frames.length < 20000) frames.push(f);
        if (bgm && frames.length % 16 === 0) song = keyOf(sumChroma(frames));
        let fit = null;
        const t = (performance.now() - r.t0) / 1000;
        let hNow = null;
        if (Number.isFinite(pitch) && f.chroma && f.bgm > 0.004)
          hNow = harmony(pitch, f.chroma, song?.scale);
        if (Number.isFinite(pitch)) {
          r.trace.push({ t, p: pitch });
          const k = Math.round(pitch);
          let cur = r.cur;
          if (cur && cur.p === k && t - cur.t1 < 0.15) {
            cur.t1 = t;
            cur.ps.push(pitch);
          } else {
            if (cur) judgeNote(cur);
            cur = r.cur = { p: k, t0: t, t1: t, ps: [pitch], hs: [] };
            r.notes.push(cur);
          }
          if (hNow != null) cur.hs.push(hNow);
          if (!cur.judged && cur.t1 - cur.t0 >= 0.35) judgeNote(cur);
        } else if (r.cur && t - r.cur.t1 > 0.15) {
          judgeNote(r.cur);
          r.cur = null;
        }
        while (r.trace.length && r.trace[0].t < t - 8) r.trace.shift();
        while (r.notes.length && r.notes[0].t1 < t - 8) r.notes.shift();
        r.scale = song?.scale;
        r.meter = Math.min(1, rms * 6);
        if (Number.isFinite(pitch)) {
          pitches.push(pitch);
          recent.push(pitch);
          if (recent.length > 10) recent.shift();
          if (pitches.length % 10 === 0) range = summarize(pitches);
          if (f.chroma && f.bgm > 0.004) {
            const h = harmony(pitch, f.chroma, song?.scale);
            if (h != null) fits.push(h);
            if (fits.length > 30) fits.shift();
          }
        } else recent = [];
        if (fits.length >= 5)
          fit = fits.reduce((s, x) => s + x, 0) / fits.length;
        D({
          pitch,
          range,
          dev: deviation(recent),
          fit,
          sec: pitches.length * STEP,
          bgmOn: f.bgm > 0.004,
          key: song?.name,
        });
      }, STEP * 1000);
    } catch (e) {
      if (session.current === r) {
        stop();
        S("error");
        setResult(null);
        setError(
          e?.name === "NotAllowedError" && withTab && !r.ctx
            ? "タブの共有が許可されませんでした。"
            : "マイクを利用できません。ブラウザの権限と接続を確認してください。",
        );
      }
    }
  }
  const on = status === "on",
    busy = on || status === "wait";
  return (
    <section className="voice">
      {on && session.current && (
        <SingStage
          run={session.current}
          title={title}
          withTab={withTab}
          onEnd={stop}
        />
      )}
      <h3>
        {on ? "採点中" : status === "done" ? "採点結果" : "歌って採点"}
        {best != null && (
          <small>　この動画の自己ベスト {best.toFixed(3)}</small>
        )}
      </h3>
      {canShareTab && (
        <label className="tab-share">
          <input
            type="checkbox"
            checked={withTab}
            disabled={busy}
            onChange={(e) => setWithTab(e.target.checked)}
          />{" "}
          伴奏とのキー合わせ採点（PCのChrome）
          <small>
            開始時に「このタブ」と「タブの音声も共有する」を選んでください。画面と音は端末内で解析するだけで、保存・送信はしません。
          </small>
        </label>
      )}
      <button
        className={busy ? "soft" : "primary"}
        onClick={busy ? stop : start}
      >
        {busy ? <Square size={18} /> : <Mic size={18} />}
        {on ? "歌い終わった（採点する）" : busy ? "キャンセル" : "採点スタート"}
      </button>
      {error && <p role="alert">{error}</p>}
      {status === "wait" && !error && (
        <p>
          {withTab
            ? "タブとマイクの共有を許可してください。"
            : "マイクの使用を許可してください。"}
        </p>
      )}
      {on && (
        <>
          <p className="muted">
            動画を再生して歌い、歌い終わったら上のボタンを押してください。
          </p>
          <h2>
            {data.pitch
              ? note(data.pitch) + " ・ " + Math.round(hz(data.pitch)) + " Hz"
              : "声を待っています"}
          </h2>
          <p>
            歌った時間　<b>{Math.floor(data.sec || 0)} 秒</b>
            {(data.sec || 0) < 10 && <small>（10秒以上で採点）</small>}
          </p>
          <p>
            直近の音程の揺れ　<b>{data.dev == null ? "—" : data.dev + " ¢"}</b>
          </p>
          {withTab && (
            <p>
              伴奏との調和　
              <b>
                {data.fit == null
                  ? data.bgmOn
                    ? "—"
                    : "伴奏の音が届いていません"
                  : Math.round(data.fit * 100) + "%"}
              </b>
              {data.key && <small>　推定キー {data.key}</small>}
            </p>
          )}
        </>
      )}
      {result === "short" && (
        <p role="alert">歌声が10秒未満だったため、採点できませんでした。</p>
      )}
      {result && result !== "short" && (
        <div className="free-score">
          <Reveal total={result.total} best={result.prev}>
            <small className="score-split">
              素点 {result.base.toFixed(3)} ＋ 加点{" "}
              <b>{result.bonus.total.toFixed(3)}</b>
            </small>
            <small>
              {result.mode === "key"
                ? "キー合わせ採点" +
                  (result.key ? "（推定キー " + result.key + "）" : "")
                : "簡易採点（歌声のみ）"}
              ・ 歌声 {Math.round(result.seconds)} 秒
            </small>
            {result.parts.map((p) => (
              <div key={p.name} className="free-row">
                <span>{p.name}</span>
                <i>
                  <b style={{ width: (p.value / p.max) * 100 + "%" }} />
                </i>
                <span>
                  {p.value.toFixed(1)} / {p.max}
                </span>
              </div>
            ))}
            <small>
              ビブラート {result.bonus.counts.vibrato}回（
              {result.bonus.vibSec.toFixed(1)}秒・
              {result.bonus.vibType}）・ しゃくり {result.bonus.counts.shakuri}{" "}
              ・ こぶし {result.bonus.counts.kobushi} ・ フォール{" "}
              {result.bonus.counts.fall}
            </small>
            <small>
              全体のピッチのずれ {result.tuningCents > 0 ? "+" : ""}
              {result.tuningCents}¢（補正済み）・ 音符内の揺れ平均{" "}
              {result.wobble}¢
            </small>
          </Reveal>
        </div>
      )}
      <p>
        声域の目安　
        <b>{data.range ? data.range.map(note).join(" 〜 ") : "—"}</b>
      </p>
      <small>
        イヤホン推奨。正解のメロディがないため、
        {canShareTab ? "簡易採点は" : ""}
        音程の正確さ（半音への近さ）・安定・ロングトーン・抑揚・発声から点数を出します。曲のメロディどおりかは判定しません。
        {canShareTab &&
          "キー合わせ採点では、伴奏で鳴っている音と歌声の音名が合っているかも判定します。"}
      </small>
      <small>解析は端末内のみ。録音・送信は行いません。</small>
    </section>
  );
}
// need: ゲストが指定曲以外を開こうとしているときの理由（"login"）
export function Youtube({ initial, term = "", internal = false, need = null }) {
  const [input, I] = useState(internal && term ? term : initial),
    [id, V] = useState(() => {
      const links = savedVideos();
      return Object.hasOwn(links, term) ? links[term] : "";
    }),
    [msg, M] = useState(""),
    [results, R] = useState([]),
    [enabled, E] = useState(internal),
    [busy, B] = useState(false),
    [title, setTitle] = useState(term),
    [singing, setSinging] = useState(false),
    frame = useRef();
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
    if (need) return;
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
      {need && <Lock need={need}>リンクや検索から好きな動画で歌う</Lock>}
      {need && <p className="muted">登録なしで歌える指定曲は「有名曲を探す」の、印のない曲です。</p>}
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
            disabled={busy || !!need}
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
          <button className="primary" disabled={!query || invalid || busy || !!need}>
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
      {!need && !id && Object.keys(links).length > 0 && (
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
            setTitle(item.title);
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
      {id && !need && (
        <div key={id} className={"yt-stage" + (singing ? " singing" : "")}>
          <div>
            <iframe
              ref={frame}
              title="YouTube 動画プレーヤー"
              src={
                "https://www.youtube-nocookie.com/embed/" +
                id +
                "?playsinline=1&enablejsapi=1&origin=" +
                encodeURIComponent(location.origin)
              }
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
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
          <Voice
            key={id}
            id={id}
            title={title}
            frame={frame}
            onSing={setSinging}
          />
        </div>
      )}
    </div>
  );
}

// YouTube の歌唱画面: 動画を背景に流し、歌った音をバーにして横に流す（お手本のメロディはない）
function SingStage({ run, title, withTab, onEnd }) {
  const canvas = useRef(),
    [ui, setUi] = useState({}),
    [video, setVideo] = useState(false);
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf,
      last = 0,
      tech = "",
      techUntil = 0;
    const draw = (now) => {
      const r = run,
        t = (now - r.t0) / 1000;
      // 声の高さの中心にゆっくり追従
      const recent = r.trace.filter((s) => s.t > t - 4).map((s) => s.p);
      if (recent.length > 5) {
        const sorted = recent.sort((a, b) => a - b),
          mid = sorted[sorted.length >> 1];
        r.center += (mid - r.center) * 0.04;
      }
      if (canvas.current)
        voiceLane(canvas.current, {
          now: t,
          notes: r.notes.filter((n) => n.t1 - n.t0 >= 0.12),
          trace: r.trace,
          lo: Math.round(r.center) - 7,
          hi: Math.round(r.center) + 7,
          scale: r.scale,
          plain: reduce,
        });
      // テクニックを見つけたら一瞬表示する
      if (now - r.techCheck > 300 && r.trace.length > 10) {
        r.techCheck = now;
        const samples = r.trace.filter((s) => s.t > t - 3);
        if (samples.length > 10) {
          const edge = samples.at(-1).t;
          const found = detect(samples).filter(
            (e) =>
              e.t > r.techSeen &&
              (e.type !== "fall" || t - edge > 0.2) &&
              e.t < edge - 0.05,
          );
          if (found.length) {
            const e = found.at(-1);
            r.techSeen = e.t + (e.dur || 0);
            tech = NAMES[e.type];
            techUntil = now + 900;
          }
        }
      }
      if (now - last > 33) {
        last = now;
        setUi({
          judge: r.judge,
          combo: r.combo,
          meter: r.meter,
          tech: techUntil > now ? tech : "",
          burst: r.flash > now && r.combo > 0,
        });
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [run]);
  return (
    <div className={"stage karaoke yt-sing" + (video ? " show-video" : "")}>
      <header className="k-head">
        <button
          className="k-icon"
          onClick={onEnd}
          aria-label="歌い終わって採点する"
        >
          <ChevronDown />
        </button>
        <div className="k-title">
          <h2>{title || "YouTubeで歌う"}</h2>
          <small>{withTab ? "キー合わせ採点" : "簡易採点"}</small>
        </div>
        <div className="k-icon k-mic">
          <Mic />
        </div>
      </header>
      <div className="lane">
        <div className="k-status">
          <span className="judge">{ui.judge}</span>
          {ui.tech && (
            <span key={ui.tech + ui.combo} className="tech-pop">
              {ui.tech}
            </span>
          )}
          <span>{(ui.combo || 0) + " COMBO"}</span>
          <meter value={ui.meter || 0} aria-label="入力レベル" />
        </div>
        <canvas ref={canvas} />
        {ui.burst && <ComboBurst key={ui.combo} combo={ui.combo} />}
      </div>
      <p className="yt-sing-hint">
        歌詞は動画の画面に合わせて歌ってください。音を伸ばして半音にぴったり合うとミントのバーになり、コンボがつながります。
      </p>
      <div className="k-bottom yt-sing-bottom">
        <button className="soft" onClick={() => setVideo(!video)}>
          {video ? <EyeOff size={18} /> : <Eye size={18} />}
          {video ? "バーを前に出す" : "動画をはっきり見る"}
        </button>
        <button className="primary" onClick={onEnd}>
          <Square size={18} />
          歌い終わった
        </button>
      </div>
    </div>
  );
}
