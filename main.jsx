import "./migrate";
import { LiveHome, GameGrid } from "./Live";
import { savedVideos } from "./youtube";
import { Discover } from "./Discover";
import { VideoLink, Youtube } from "./Youtube";
import { Edit } from "./Edit";
import { Reveal } from "./Reveal";
import { PhraseTally } from "./Gauges";
import { Finder, report, hitKey } from "./Karaoke";
import { Account, useAccount } from "./Account";
import { AccessProvider, useAccess, loadChart, Lock, Gate, LockPanel, Welcome, NORMAL, needText } from "./Access";
import { Remote, useHost } from "./Remote";
import { Range, Radar, Radar5, fiveAxes } from "./Coach";
import { Online } from "./Online";
import { Grow } from "./Grow";
import { Adventure } from "./Adventure";
import { Plans } from "./Plans";
import { Legal } from "./Legal";
import { Admin } from "./Admin";
import { useLive, LiveJoin } from "./Rooms";
import { api as v1, useConfig, useMe, beginRun, submitScore, flushScores } from "./api";
import { loadMySongs, withAudio } from "./mysongs";
import { tr } from "./i18n";
import { ITEMS } from "./audio/quality.js";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  House,
  Compass,
  MicVocal,
  Gamepad2,
  UserRound,
  Heart,
  History,
  ListMusic,
  Settings,
  Search,
  Bell,
  ChevronRight,
  AudioLines,
  Headphones,
  Globe,
  Play,
  Plus,
  X,
  Check,
  Music2,
  Smartphone,
  Flame,
  ArrowUp,
  Trash2,
  Download,
  SlidersHorizontal,
  Radio,
  Disc3,
  ChevronDown,
  Mic,
  Globe2,
  Sprout,
  Swords,
  CreditCard,
  FileText,
  ShieldCheck,
} from "lucide-react";
import { get, del } from "idb-keyval";
import { songs, songOf, lineStart, LocalMusicProvider } from "./music";
import { Player, microphone } from "./Player";
import "@fontsource-variable/noto-sans-jp";
import "./style.css";
const brand = "SINGLO",
  provider = new LocalMusicProvider();
const languages = [
  "日本語",
  "English",
  "Bahasa Melayu",
  "Bahasa Indonesia",
  "Filipino",
];
const labels = [
  "ホーム|探す|歌う|プレイ|マイページ|お気に入り|履歴|予約リスト|設定|曲名・アーティスト名で検索|今すぐ歌う|あなたにおすすめ|すべて見る|今日も、歌おう！",
  "Home|Discover|Sing|Play|Profile|Favorites|History|Queue|Settings|Search songs or artists|Sing now|For you|See all|Let’s sing!",
  "Utama|Cari|Nyanyi|Main|Profil|Kegemaran|Sejarah|Giliran|Tetapan|Cari lagu atau artis|Nyanyi kini|Untuk anda|Lihat semua|Mari menyanyi!",
  "Beranda|Cari|Nyanyi|Main|Profil|Favorit|Riwayat|Antrean|Setelan|Cari lagu atau artis|Mulai|Untukmu|Lihat semua|Ayo bernyanyi!",
  "Simula|Hanap|Kanta|Laro|Profile|Paborito|Kasaysayan|Pila|Setting|Hanapin ang kanta|Kumanta|Para sa iyo|Lahat|Kanta tayo!",
];
function saved(k, d) {
  let [v, set] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(k) ?? "null") ?? d;
    } catch {
      return d;
    }
  });
  return [
    v,
    (x) => {
      set(x);
      localStorage.setItem(k, JSON.stringify(x));
    },
  ];
}
function Recording({ id, remove }) {
  let [src, set] = useState();
  useEffect(() => {
    let u;
    get(id).then((b) => b && set((u = URL.createObjectURL(b))));
    return () => {
      if (u) URL.revokeObjectURL(u);
    };
  }, [id]);
  return (
    src && (
      <>
        <div className="row">
          <audio src={src} controls />
          <a href={src} download={"take-" + id}>
            <Download />
          </a>
          <button onClick={remove}>
            <Trash2 />
          </button>
        </div>
        <Gate feature="edit"><Edit src={src} /></Gate>
      </>
    )
  );
}
function App() {
  const account = useAccount();
  const [external, setExternal] = useState(""),
    [api, setApi] = useState(false);
  useEffect(() => {
    fetch("/api/youtube")
      .then((r) => r.json())
      .then((x) => setApi(!!x.enabled))
      .catch(() => {});
  }, []);
  function findVideo(term) {
    if (access.termNeed(term)) {
      setLocked({ term, need: "login" });
      return M("locked");
    }
    const key = hitKey(term);
    if (key) report(key);
    if (!api && !Object.hasOwn(savedVideos(), term))
      window.open(
        "https://www.youtube.com/results?search_query=" +
          encodeURIComponent(term + " カラオケ"),
        "_blank",
        "noopener,noreferrer",
      );
    go(11);
    setExternal(term);
  }

  let [page, P] = useState(0),
    [modal, M] = useState(null),
    [q, Q] = useState(""),
    [fav, F] = saved("fav", []),
    [queue, U] = saved("queue", []),
    [localHistory, setLocalHistory] = saved("history", []),
    [tempHistory, setTempHistory] = useState(() => JSON.parse(sessionStorage.guestHistory || "[]")),
    [lang, L] = saved("lang", 0),
    [dark, D] = saved("dark", true),
    [live, Live] = saved("liveLayout", true),
    [quickKey, setQuickKey] = useState(0),
    [tempo, setTempo] = useState(1),
    [name, N] = saved("nickname", "ゲスト"),
    [hide, A] = saved("hide", false),
    [run, R] = useState(),
    [song, S] = useState(songs[0]),
    [mode, B] = useState("精密採点"),
    [msg, T] = useState(""),
    [ai, I] = useState(""),
    [result, Z] = useState(),
    [busy, W] = useState(false);
  const t = tr(lang);
  const config = useConfig();
  const [me, refreshMe] = useMe(config?.online);
  const access = useAccess(config, me, account);
  // ゲストの歌唱結果はこの画面を開いている間だけ（sessionStorage）。以前から端末にある履歴はそのまま残す
  const history = access.guestMode ? [...tempHistory, ...localHistory] : localHistory;
  function H(list) {
    if (!access.guestMode) return setLocalHistory(list);
    const old = new Set(localHistory.map((h) => h.id));
    const temp = list.filter((h) => !old.has(h.id));
    sessionStorage.guestHistory = JSON.stringify(temp);
    setTempHistory(temp);
    if (list.length - temp.length !== localHistory.length || list.some((h) => old.has(h.id) && !localHistory.includes(h))) setLocalHistory(list.filter((h) => old.has(h.id)));
  }
  const [trial, setTrial] = saved("trial", false);
  const [accountTab, setAccountTab] = useState("login");
  const [locked, setLocked] = useState(null); // 権限が足りずに始められなかった曲 { song, mode, need }
  const [phoneMic, setPhoneMic] = useState(null); // ルームでつないだスマホのマイク
  const [onlineTab, setOnlineTab] = useState(null);
  const [notice, setNotice] = useState(() => {
    const b = new URLSearchParams(location.search).get("billing");
    return b === "done" ? "テスト決済が完了しました（実際の請求はありません）" : b === "cancel" ? "決済を中止しました" : "";
  });
  const after = React.useRef(null);
  const [, bump] = React.useReducer((x) => x + 1, 0);
  useEffect(() => {
    loadMySongs().catch(() => {});
    if (notice) M("info");
    if (location.search.includes("billing=")) window.history.replaceState(null, "", location.pathname + location.hash);
  }, []);
  // ログイン直後: 同意があればゲストの結果を引き継ぎ、選んでいた曲へ戻る
  const returned = React.useRef(false);
  useEffect(() => {
    if (!access.member || !access.ready || returned.current) return;
    returned.current = true;
    const claim = JSON.parse(sessionStorage.guestClaim || "null");
    if (claim) {
      sessionStorage.removeItem("guestClaim");
      if (claim.consent && tempHistory.length) setLocalHistory([...tempHistory, ...localHistory]);
      sessionStorage.removeItem("guestHistory");
      setTempHistory([]);
      if (claim.ticket) v1("/guest/claim", { method: "POST", body: { ticket: claim.ticket, consent: claim.consent } }).catch(() => {});
    }
    // 登録画面で規約への同意を示したうえで作ったばかりのアカウントは、同意を記録する（版が変わったときは改めて確認画面を出す）
    if (claim && me && !me.consent?.version)
      v1("/legal")
        .then((legal) => v1("/me/consent", { method: "POST", body: legal }))
        .then(refreshMe)
        .catch(() => {});
    const p = JSON.parse(sessionStorage.pendingSong || "null");
    if (p) {
      sessionStorage.removeItem("pendingSong");
      if (p.term) return findVideo(p.term);
      const s = songOf(p.id);
      if (!s) return;
      go(2);
      B(p.mode || NORMAL);
      choose(s);
      if (p.tempo) setTempo(p.tempo);
    }
  }, [access.member, access.ready]);
  function openLogin(pending, tab = "login") {
    if (pending) sessionStorage.pendingSong = JSON.stringify(pending);
    setTrial(true);
    setAccountTab(tab);
    go(4);
  }
  const gate = { ...access, online: config?.online, openLogin, openPlans: () => go(16) };
  async function tryAsGuest() {
    W(true);
    if (config?.online && !me)
      try {
        await v1("/guest", { method: "POST", body: {} });
        await v1("/me/consent", { method: "POST", body: await v1("/legal") });
        await refreshMe();
      } catch {} // 登録できなくても、指定曲は歌える
    setTrial(true);
    W(false);
  }
  useEffect(() => {
    if (me) flushScores().catch(() => {});
  }, [me?.name]);
  const room = useLive({
    play: (s, opts) => playWith(s, opts),
    onAdd: (id) => U([...queueRef.current, id]),
    onMic: setPhoneMic,
  });
  const queueRef = React.useRef(queue);
  queueRef.current = queue;
  let l = labels[lang].split("|"),
    lv =
      1 +
      Math.floor(history.filter((h) => h.total > 0 && !h.practice).length / 3);
  useEffect(() => {
    document.body.classList.toggle("dark", dark);
    document.documentElement.lang = ["ja", "en", "ms", "id", "fil"][lang];
  }, [dark, lang]);
  function go(i) {
    setExternal("");
    setOnlineTab(null);
    P(i);
    Q("");
    M(null);
    B("精密採点");
    window.scrollTo(0, 0);
  }
  function choose(s) {
    setQuickKey(+localStorage["key" + s.id] || 0);
    setTempo(1);
    S(s);
    T("");
    M("song");
  }
  function like(id) {
    F(fav.includes(id) ? fav.filter((x) => x !== id) : [id, ...fav]);
  }
  // 他の画面（対戦・大会・ルーム・成長）から曲を始める。opts: key, tempo, mode, onDone(result, submitted), onProgress
  async function playWith(s, opts = {}) {
    S(s);
    return start(s, true, false, null, opts);
  }
  async function start(s, mic = true, record = false, part = null, opts = {}) {
    if (busy) return;
    // 権限の確認: 区間練習と通常は「精密採点」、ゲームモードはそのモードの指定曲で判定する
    const gateMode = part != null ? NORMAL : opts.gate || (opts.mode ? (["battle", "tournament", "family"].includes(opts.mode) ? NORMAL : opts.mode) : mode);
    const songLock = mic ? access.songNeed(s, gateMode) : null;
    const lock = songLock || (record ? access.need("record") : null);
    if (lock) {
      setLocked({ song: s, mode: gateMode, need: lock, record: !songLock });
      M("locked");
      return false;
    }
    // 対象外の曲の「伴奏のみ」は、冒頭だけの試聴にする
    const preview = !mic && !!access.songNeed(s, gateMode);
    W(true);
    let ctx, stream, recorder,
      started = true;
    try {
      ctx = new AudioContext();
      await ctx.resume();
      s = await withAudio(await loadChart(s, { mode: gateMode, preview, online: config?.online, member: access.member }));
      const remoteMic = mic && phoneMic?.active ? phoneMic : null;
      stream = mic ? remoteMic || (await microphone()) : null;
      if (opts.key != null) localStorage["key" + s.id] = opts.key;
      // ランキングに使える歌唱なら、歌い始めにサーバーの走行トークンをもらう（失敗しても歌える）
      const rankable = mic && part == null && typeof s.id === "number" && me && (me.guest || !me.needsConsent) && config?.online;
      const token = rankable ? beginRun("s:" + s.id, config.algo?.current || "1.1", gateMode) : null;
      after.current = { onDone: opts.onDone, token, mode: opts.mode, started: Date.now() };
      if (record) {
        recorder = new MediaRecorder(stream);
        recorder.start();
      }
      R({
        s,
        mode: part != null ? "精密採点" : opts.mode && !["battle", "tournament"].includes(opts.mode) ? opts.mode : mode,
        ctx,
        stream,
        keepStream: !!(stream && stream === phoneMic),
        onProgress: opts.onProgress,
        record,
        recorder,
        part,
        key: +localStorage["key" + s.id] || 0,
        tempo: opts.tempo ?? (modal === "song" ? tempo : 1),
      });
      M(null);
    } catch (e) {
      started = false;
      if (stream !== phoneMic) stream?.getTracks().forEach((t) => t.stop());
      ctx?.close();
      if (e.need) {
        setLocked({ song: s, mode: gateMode, need: e.need });
        M("locked");
      } else if (e.status != null) T("曲を読み込めません: " + e.message);
      else T(
        "マイクに接続できません。HTTPSとブラウザの許可を確認するか、伴奏のみで再生してください。",
      );
    }
    W(false);
    return started;
  }
  function finish(r) {
    const a = after.current;
    after.current = null;
    R(null);
    I("");
    r.server = r.mic ? serverStatus(r, a) : null;
    Z(r);
    if (r.mic) H([r, ...history]);
    if (r.mic && !r.practice && typeof r.sid === "number") report("s:" + r.sid);
    if (queue[0] === r.sid && r.mic && !r.practice) U(queue.slice(1));
    M("result");
    send(r, a);
  }
  // サーバーに記録しない理由（そのまま画面に出す）
  function serverStatus(r, a) {
    if (!config?.online) return "サーバー未接続のため、この端末だけに保存しました";
    if (!me) return "お試し中の結果です。ログインすると履歴に残せます";
    if (typeof r.sid !== "number") return "取り込んだ曲・ハモリ練習はランキングの対象外です";
    if (r.practice) return "練習（途中から・速さ変更・区間練習）のためランキングの対象外です";
    if (r.reference) return "測定できない項目がある、または伴奏の回り込みが疑われるため参考記録です（ランキング対象外）";
    if (!a?.token) return "記録の準備ができなかったため、この端末だけに保存しました";
    return me.guest ? "一時保存に送信中…" : "ランキングに送信中…";
  }
  async function send(r, a) {
    let submitted = null;
    if (/送信中…$/.test(r.server || "")) {
      const run = await a.token;
      const body = {
        id: "sc-" + r.id + "-" + Math.random().toString(36).slice(2, 8),
        run,
        song_key: "s:" + r.sid,
        algo: r.algo,
        items: r.values.map((v) => (v == null ? null : Math.round(v * 1000) / 1000)),
        bonus: Math.round((r.bonus?.total || 0) * 1000) / 1000,
        duration: r.duration,
        voiced: r.voicedSec,
        key_shift: r.key,
        speed: r.speed,
        mode: ["battle", "tournament", "family"].includes(a.mode) ? a.mode : "normal",
        profile: (!access.need("profiles") && localStorage.profile) || undefined,
        visibility: me.visibility || "public",
        quality: r.quality,
      };
      body.total = Math.round(Math.min(100, body.items.reduce((x, v) => x + (v ?? 0), 0) + body.bonus) * 1000) / 1000;
      let status;
      try {
        submitted = await submitScore(body);
        status = submitted.score.flagged ? "記録しました（確認待ち: " + submitted.score.flag_reason + "）" : submitted.temporary ? "お試し中の結果として一時保存しました。ログイン時に引き継げます" : "ランキングに記録しました" + (submitted.progress?.xp ? " ・ +" + submitted.progress.xp + " XP" : "");
      } catch (e) {
        status = e.status === 0 || e.status >= 500 ? "通信できないため、次回自動で送信します" : "記録できませんでした: " + e.message;
      }
      Z((x) => (x && x.id === r.id ? { ...x, server: status } : x));
    }
    a?.onDone?.(r, submitted);
  }
  let remote = useHost(queue, U);
  if (location.hash.startsWith("#remote=")) return <Remote />;
  if (location.hash.startsWith("#live") && !run)
    return (
      <main className="phone-page">
        <LiveJoin live={room} code={location.hash.slice(6)} name={me?.display || name} t={t} />
        {modal === "locked" && <p className="error">この曲は{needText(locked.need)}です。ログインしてからもう一度参加してください。</p>}
      </main>
    );
  if (access.guestMode && access.ready && !trial && !run)
    return <Welcome busy={busy} onLogin={() => openLogin(null, "login")} onSignup={() => openLogin(null, "signup")} onTry={tryAsGuest} />;
  if (run) return <Player {...{ run, finish }} />;
  let icons = [
    House,
    Compass,
    MicVocal,
    Gamepad2,
    UserRound,
    Heart,
    History,
    ListMusic,
    Settings,
    null,
    null,
    null,
    null,
    Globe2,
    Sprout,
    Swords,
    CreditCard,
    FileText,
    ShieldCheck,
  ];
  const extraNames = { 13: t("オンライン"), 14: t("成長"), 15: t("アドベンチャー"), 16: t("プラン"), 17: t("規約とプライバシー"), 18: t("管理") };
  function nav(i) {
    let Icon = icons[i];
    return (
      <button
        key={i}
        className={(page === i ? "active " : "") + "nav n" + i}
        onClick={() => go(i)}
      >
        <Icon />
        {l[i] && i < 13 ? l[i] : extraNames[i]}
        {i === 7 && !!queue.length && <small>{queue.length}</small>}
      </button>
    );
  }
  function title(i, Icon, t) {
    return (
      <div className="row heading">
        <Icon />
        <h2>{t}</h2>
        {i != null && (
          <button onClick={() => go(i)}>
            {l[12]}
            <ChevronRight size={17} />
          </button>
        )}
      </div>
    );
  }
  function grid(list) {
    return list.length ? (
      <div className="grid">
        {list.map((s) => (
          <article key={s.id}>
            <button className="cover" onClick={() => choose(s)}>
              <img src={s.cover} />
              <span>
                <Play fill="currentColor" size={17} />
              </span>
              <b>{s.title}</b>
              <small>{s.artist}</small>
              {access.songNeed(s, page === 2 ? mode : NORMAL) && <em className="lock-tag">{needText(access.songNeed(s, page === 2 ? mode : NORMAL))}</em>}
            </button>
            <button
              aria-label="お気に入り"
              className="heart"
              onClick={() => like(s.id)}
            >
              <Heart size={17} fill={fav.includes(s.id) ? "#ff5798" : "none"} />
            </button>
          </article>
        ))}
      </div>
    ) : (
      <p>曲がありません</p>
    );
  }
  function list(rows) {
    return rows.filter((r) => songOf(r.sid)).map((r, i) => (
      <section key={r.id}>
        <button className="row track" onClick={() => choose(songOf(r.sid))}>
          <img src={songOf(r.sid).cover} />
          <b>{songOf(r.sid).title}</b>
          {r.total.toFixed(3)} {r.practice ? "練習" : r.reference ? "参考記録" : ""}
          <small>{new Date(r.id).toLocaleString()}</small>
        </button>
        {r.record && (
          <Recording
            id={r.id}
            remove={async () => {
              if (confirm("録音を削除しますか？")) {
                await del(r.id);
                H(
                  history.map((h) =>
                    h.id === r.id ? { ...h, record: false } : h,
                  ),
                );
                if (result?.id === r.id) Z({ ...r, record: false });
              }
            }}
          />
        )}
      </section>
    ));
  }
  let best = Math.max(
    0,
    ...history.filter((h) => !h.practice).map((h) => h.total),
  );
  function analysis(r, shownInReveal) {
    let s = songOf(r.sid),
      w = r.weak;
    if (!s) return null;
    return (
      <>
        {r.values.some((v) => v == null) && (
          <p className="unmeasurable">
            測定不能: {r.values.map((v, i) => (v == null ? ["音程", "リズム", "安定性", "抑揚", "ロングトーン", "語尾"][i] + "（" + (r.reasons?.[i] || "理由不明") + "）" : null)).filter(Boolean).join(" ・ ")}
          </p>
        )}
        <Lock need={access.need("detail")}>詳細採点（項目別の点数・テクニック・測定条件）</Lock>
        {r.bonus && !access.need("detail") && (
          <div className="precise">
            {!shownInReveal && <Radar5 items={fiveAxes(r)} />}
            <dl>
              <dt>音程正確率</dt>
              <dd>{Math.round(r.accuracy * 100)}%</dd>
              <dt>ビブラート</dt>
              <dd>
                {r.bonus.counts.vibrato}回 ・ {r.bonus.vibSec.toFixed(1)}秒 ・{" "}
                {r.bonus.vibType}
              </dd>
              <dt>しゃくり</dt>
              <dd>{r.bonus.counts.shakuri}回</dd>
              <dt>こぶし</dt>
              <dd>{r.bonus.counts.kobushi}回</dd>
              <dt>フォール</dt>
              <dd>{r.bonus.counts.fall}回</dd>
              <dt>加点の内訳</dt>
              <dd>
                ビブラート {r.bonus.items.vibrato.toFixed(2)} ・ しゃくり{" "}
                {r.bonus.items.shakuri.toFixed(2)} ・ こぶし{" "}
                {r.bonus.items.kobushi.toFixed(2)} ・ フォール{" "}
                {r.bonus.items.fall.toFixed(2)}（最大5点）
              </dd>
            </dl>
          </div>
        )}
        <h3>
          苦手フレーズ ・ {Math.round((lineStart(s, w) * 60) / s.bpm / r.speed)}秒〜
        </h3>
        <b>「{s.lines[w]}」</b>
        <p>
          ルール分析 ｜ 音程一致度 {Math.round(r.parts[w] * 100)}%。
          {r.coverage < 0.2
            ? "入力が少ないため、マイクを確認しましょう。"
            : "85%の速さで、ガイド音と一緒に3回繰り返しましょう。"}
        </p>
        <button className="soft" onClick={() => start(s, true, false, w)}>
          ここを練習
        </button>{" "}
        <button onClick={() => start(s, false, false, w)}>お手本</button>
        {!access.need("detail") && (
        <details>
          <summary>詳しい分析</summary>
          <Radar values={r.values} />
          {[
            "音程",
            "リズム",
            "安定性",
            "抑揚",
            "ロングトーン",
            "語尾の精度",
          ].map((x, i) => (
            <div key={x}>
              {x}{" "}
              {r.values[i] == null ? (
                <span className="unmeasurable">
                  {t("測定不能")}（{r.reasons?.[i] || "理由不明"}）
                </span>
              ) : (
                <>
                  <progress max={[40, 15, 15, 15, 10, 5][i]} value={r.values[i]} /> {r.values[i].toFixed(2)}
                </>
              )}
            </div>
          ))}
          {r.quality && (
            <p>
              測定条件: 声と周りの音の差 {r.quality.snr}dB ・ 休符中の音程のある音 {Math.round(r.quality.restPitched * 100)}% ・ マイク遅延補正 {r.quality.latencyMs}ms
              {r.quality.bleed && <b className="error"> ・ {r.quality.bleedReason}（イヤホンをおすすめします）</b>}
            </p>
          )}
          <p>
            発声率 {Math.round(r.coverage * 100)}% ・ 平均偏差{" "}
            {Math.round(r.mean)}¢ ・ 最大 {Math.round(r.max)}¢ ・ 最大コンボ{" "}
            {r.best}
          </p>
        </details>
        )}
        <p className="muted">
          採点 v{r.version} ｜ 小数3桁は表示形式です。測定精度は端末と環境に依存します。
        </p>
        <Lock need={access.need("trainerPro")}>AI相談</Lock>
        {!access.need("trainerPro") && <button
          onClick={async () => {
            if (
              !confirm(
                "6項目の点数と発声率のみをサーバー経由でCodexに送信しますか？",
              )
            )
              return;
            I("分析中…");
            try {
              let res = await fetch("/api/coach", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify([...r.values, r.coverage]),
              });
              if (!res.ok) throw Error();
              I((await res.json()).text);
            } catch {
              I("Codexを利用できません。上のルール分析をご利用ください。");
            }
          }}
        >
          Codex に相談
        </button>}
        <p>{ai}</p>
        {msg}
      </>
    );
  }
  let modes = [
    "精密採点",
    "サバイバル",
    "サビ",
    "ブラインド",
    "アカペラ",
    "ライブ",
  ];
  let tools = [
    [Headphones, "AIコーチ", "歌声を分析", 9],
    [Gamepad2, "ゲーム", "歌って遊ぶ", 3],
    [AudioLines, "スタジオ", "録音を聴く", 10],
    [ListMusic, "予約リスト", queue.length + " 曲", 7],
  ];
  let recommended = [...songs].sort(
    (a, b) =>
      history.filter((h) => h.sid === a.id).length -
      history.filter((h) => h.sid === b.id).length,
  );
  return (
    <AccessProvider value={gate}>
      <aside>
        <strong>
          <AudioLines size={38} strokeWidth={3.3} />
          {brand}
        </strong>
        {[0, 1, 2, 3, 4].map(nav)}
        {[13, 14].map(nav)}
        {localStorage.adventure === "1" && nav(15)}
        <hr />
        <small>ライブラリ</small>
        {[5, 6, 7].map(nav)}
        <div style={{ flex: 1 }} />
        {me?.role === "admin" && nav(18)}
        {nav(8)}
      </aside>
      <main>
        <header className="row">
          <label className="search row">
            <Search />
            <input
              value={q}
              placeholder={l[9]}
              onChange={(e) => {
                Q(e.target.value);
                setExternal("");
                if (page !== 12) P(1);
              }}
            />
            {q && (
              <button onClick={() => Q("")}>
                <X />
              </button>
            )}
          </label>
          <button className="bell" onClick={() => M("info")}>
            <Bell />
          </button>
          <button className="row profile" onClick={() => go(4)}>
            <img className="portrait" src="live/3.webp" alt="プロフィール" />
            <b>
              {name}
              <small>{account.user === null ? "ログイン" : "Lv. " + lv}</small>
            </b>
            <ChevronDown size={16} />
          </button>
        </header>
        <div className="screen" key={page}>
          {page === 0 ? (
            <>
              {live ? (
                <LiveHome
                  {...{ queue, history, choose }}
                  coach={() => go(9)}
                  cta={l[10]}
                />
              ) : (
                <div className={"hero " + (hide ? "hidden" : "")}>
                  <div className="tag">Sing. Grow. Connect.</div>
                  <h1>{l[13]}</h1>
                  <p>好きな曲で、あなたの声を響かせよう。</p>
                  <button onClick={() => choose(songs[queue[0] ?? 0])}>
                    <MicVocal />
                    {l[10]}
                    <ChevronRight size={18} />
                  </button>
                </div>
              )}
              <VideoLink open={() => go(11)} />
              <div className="tools">
                {tools.map(([Icon, t, d, i]) => (
                  <button key={i} onClick={() => go(i)}>
                    <span>
                      <Icon strokeWidth={2} />
                    </span>
                    <div>
                      {t}
                      <small>{d}</small>
                    </div>
                    <ChevronRight size={17} />
                  </button>
                ))}
              </div>
              <Discover home open={findVideo} all={() => go(12)} />
              {title(
                1,
                Music2,
                lang === 0 ? "おなじみの定番曲" : "Sing-along classics",
              )}
              <div className="rail">{grid(songs)}</div>
              {history.length ? (
                <>
                  {title(6, History, "最近歌った曲")}
                  {list(history.slice(0, 3))}
                </>
              ) : (
                <>
                  {title(1, Disc3, "ピックアップ")}
                  {grid(recommended)}
                </>
              )}
            </>
          ) : (
            <>
              {page === 11 ? (
                <>
                  <h2>YouTubeで歌う</h2>
                  <Youtube initial={q} term={external} internal={api} need={access.guestMode ? (external ? access.termNeed(external) : "login") : null} />
                </>
              ) : page === 12 ? (
                <Discover key={q} query={q} open={findVideo} />
              ) : (
                <h2>{page >= 13 ? extraNames[page] : l[page] || ["AIコーチ", "スタジオ"][page - 9]}</h2>
              )}
              {[1, 2].includes(page) && (
                <>
                  {page === 1 && !q && (
                    <Finder
                      history={history}
                      choose={choose}
                      open={findVideo}
                    />
                  )}
                  <VideoLink open={() => P(11)} />
                  {!q && (
                    <div className="genre-pair">
                      {["J-POP", "Pop"].map((g, i) => (
                        <button
                          key={g}
                          onClick={() => Q(g)}
                          style={{
                            backgroundImage:
                              "linear-gradient(90deg,#0e101aaa,transparent),url(/live/" +
                              (i + 1) +
                              ".webp)",
                          }}
                        >
                          {g}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="chips">
                    {[
                      "",
                      "定番",
                      "J-POP",
                      "Pop",
                      "Ballad",
                      "Rock",
                      "日本語",
                      "English",
                    ].map((x) => (
                      <button
                        key={x}
                        className={q === x ? "soft" : ""}
                        onClick={() => Q(x)}
                      >
                        {x || "すべて"}
                      </button>
                    ))}
                    <button
                      onClick={() =>
                        choose(songs[Math.floor(Math.random() * songs.length)])
                      }
                    >
                      シャッフル
                    </button>
                  </div>
                  {q.trim() && page === 1 && !/^https?:/i.test(q) && (
                    <Discover key={q} query={q} open={findVideo} />
                  )}
                  <h2>内蔵曲 ・ 採点対応</h2>
                  {grid(provider.search(q))}
                  {page === 1 && !q && (
                    <Discover home open={findVideo} all={() => go(12)} />
                  )}
                </>
              )}
              {page === 3 && (
                <GameGrid
                  modes={modes}
                  play={(m) => {
                    go(2);
                    B(m);
                  }}
                />
              )}
              {page === 4 && (
                <>
                  <section>
                    <div className="profile-card">
                      <img src="live/3.webp" alt="" />
                      <input
                        aria-label="表示名"
                        value={name}
                        maxLength={16}
                        onChange={(e) => N(e.target.value)}
                      />{" "}
                      Lv. {lv}
                    </div>
                    <Account key={accountTab} {...account} first={accountTab} />
                    <h2>自己ベスト　{best.toFixed(3)}</h2>
                    <p>歌唱履歴 {history.length} 件</p>
                    {[5, 6, 7, 13, 14, 16, 17, 8].map(nav)}
                  </section>
                </>
              )}
              {page === 5 && grid(fav.map((i) => songs[i]))}
              {page === 6 && access.guestMode && (
                <Lock need="login">お試し中の結果は、この画面を閉じると消えます。履歴の保存は</Lock>
              )}
              {[6, 10].includes(page) &&
                (list(history.filter((r) => page === 6 || r.record)).length ? (
                  list(history.filter((r) => page === 6 || r.record))
                ) : (
                  <button className="soft" onClick={() => go(2)}>
                    曲を選んで歌う
                  </button>
                ))}
              {page === 7 && remote}
              {page === 7 &&
                (queue.length ? (
                  queue.map((id, i) => (
                    <section className="row" key={i}>
                      <button onClick={() => choose(songs[id])}>
                        {songs[id].title}
                      </button>
                      {i > 0 && (
                        <button
                          onClick={() => {
                            let a = queue.slice();
                            a.splice(i, 1);
                            a.splice(i - 1, 0, id);
                            U(a);
                          }}
                        >
                          <ArrowUp />
                        </button>
                      )}
                      <button
                        onClick={() => U(queue.filter((_, j) => j !== i))}
                      >
                        <X />
                      </button>
                    </section>
                  ))
                ) : (
                  <button onClick={() => go(1)}>曲を予約する</button>
                ))}
              {page === 8 && (
                <section>
                  <h3>ホームのデザイン</h3>
                  <select
                    aria-label="ホームのデザイン"
                    value={live ? "live" : "lumi"}
                    onChange={(e) => Live(e.target.value === "live")}
                  >
                    <option value="live">Live ・ 写真</option>
                    <option value="lumi">Lumi ・ イラスト</option>
                  </select>
                  <p />
                  Language　
                  <select value={lang} onChange={(e) => L(+e.target.value)}>
                    {languages.map((x, i) => (
                      <option key={x} value={i}>
                        {x}
                      </option>
                    ))}
                  </select>
                  <p>
                    <label>
                      <input
                        type="checkbox"
                        checked={dark}
                        onChange={() => D(!dark)}
                      />{" "}
                      ダークモード
                    </label>
                  </p>
                  <label>
                    <input
                      type="checkbox"
                      checked={!hide}
                      onChange={() => A(!hide)}
                    />{" "}
                    Lumi を表示
                  </label>
                  <p>
                    <button onClick={() => go(16)}>{extraNames[16]}</button> <button onClick={() => go(17)}>{extraNames[17]}</button>{" "}
                    <button onClick={() => go(14)}>{t("マイク遅延補正")}</button>
                  </p>
                  <p>
                    <label>
                      <input
                        type="checkbox"
                        checked={localStorage.adventure === "1"}
                        onChange={(e) => {
                          localStorage.adventure = e.target.checked ? "1" : "0";
                          bump();
                        }}
                      />{" "}
                      {t("アドベンチャー")}（RPG）をメニューに表示
                    </label>
                  </p>
                </section>
              )}
              {page === 13 && !access.member && config?.online && (
                <LockPanel feature="friends" title={t("オンライン")} text="ランキング登録・対戦・デュエット・フレンド・プロフィールは、アカウントを作ると使えます。" />
              )}
              {page === 13 && (access.member || !config?.online) && (
                <Online
                  tab={onlineTab}
                  onTab={setOnlineTab}
                  {...{ t, config, me, refreshMe, name: me?.display || name, history }}
                  live={room}
                  play={playWith}
                  openAccount={() => go(4)}
                />
              )}
              {page === 14 && (
                <Grow t={t} online={config?.online} history={history} play={playWith} choose={choose} practice={(s, line) => start(s, true, false, line)} />
              )}
              {page === 15 && (
                <Adventure
                  {...{ t, config, me, history }}
                  play={playWith}
                  goGrow={() => go(14)}
                  goOnline={(tab) => {
                    go(13);
                    setOnlineTab(typeof tab === "string" ? tab : null);
                  }}
                />
              )}
              {page === 16 && <Plans t={t} me={me} config={config} />}
              {page === 17 && <Legal t={t} me={me} refreshMe={refreshMe} config={config} />}
              {page === 18 && <Admin me={me} />}
              {page === 9 && <Range choose={choose} />}
              {page === 9 && (
                <section>
                  {!hide && (
                    <img
                      width="98"
                      style={{ borderRadius: "50%" }}
                      src="192.png"
                    />
                  )}
                  {history.length ? (
                    analysis(history[0])
                  ) : (
                    <>
                      <p>
                        マイクで歌うと、苦手なフレーズを見つけて練習できます。
                      </p>
                      <button
                        className="primary"
                        onClick={() => choose(songs[0])}
                      >
                        きらきら星で練習
                      </button>
                    </>
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </main>
      {modal && (
        <div className="veil" onClick={() => !busy && M(null)}>
          <section role="dialog" className={modal === "result" ? "result-dialog" : undefined} onClick={(e) => e.stopPropagation()}>
            <button
              className="close"
              aria-label="閉じる"
              onClick={() => !busy && M(null)}
            >
              <X />
            </button>
            {modal === "info" && (
              <>
                <h2>お知らせ</h2>
                パブリックドメインの定番{songs.length}曲を無料で歌えます。録音はこの端末だけに保存されます（共有を選んだときだけアップロードします）。
                {notice && <p>{notice}</p>}
                <p>
                  <button onClick={() => go(8)}>言語・表示設定</button>
                </p>
              </>
            )}
            {modal === "song" && (
              <>
                <img className="art" src={song.cover} />
                <h2>{song.title}</h2>
                {song.artist} ・ {song.genre} ・ {song.bpm} BPM
                <p>{mode}　イヤホン推奨</p>
                <div className="setup">
                  <label>
                    キー
                    <select
                      value={quickKey}
                      onChange={(e) => {
                        setQuickKey(+e.target.value);
                        localStorage["key" + song.id] = e.target.value;
                      }}
                    >
                      {Array.from({ length: 17 }, (_, i) => (
                        <option key={i} value={i - 8}>
                          {i === 8 ? "原曲" : i > 8 ? "+" + (i - 8) : i - 8}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    速さ
                    <select
                      value={tempo}
                      onChange={(e) => setTempo(+e.target.value)}
                    >
                      {[85, 100, 115].map((n) => (
                        <option key={n} value={n / 100}>
                          {n}%
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <button
                  disabled={busy || !!access.songNeed(song, mode)}
                  className="primary full"
                  onClick={() => start(song)}
                >
                  <Mic />
                  マイクで歌う
                </button>
                {access.songNeed(song, mode) && <Lock need={access.songNeed(song, mode)} pending={{ id: song.id, mode, tempo }}>この曲を通して歌う</Lock>}
                {!access.songNeed(song, mode) && <Lock need={access.need("record")} pending={{ id: song.id, mode, tempo }}>録音して歌う</Lock>}
                {window.MediaRecorder && !access.need("record") && (
                  <button
                    disabled={busy}
                    className="soft full"
                    onClick={() => start(song, true, true)}
                  >
                    録音して歌う
                  </button>
                )}
                <button
                  disabled={busy}
                  className="full"
                  onClick={() => start(song, false)}
                >
                  <Play />
                  {access.songNeed(song, mode) ? "試聴する（冒頭）" : "伴奏のみ再生"}
                </button>
                <button
                  disabled={busy || queue.includes(song.id)}
                  onClick={() => {
                    U([...queue, song.id]);
                    M(null);
                  }}
                >
                  <Plus />
                  {queue.includes(song.id) ? "予約済み" : "予約"}
                </button>
                <button onClick={() => like(song.id)}>
                  <Heart fill={fav.includes(song.id) ? "#ff5798" : "none"} />
                  お気に入り
                </button>
                <p>{msg}</p>
              </>
            )}
            {modal === "locked" && (
              <>
                <h2>{locked.song?.title || locked.term}</h2>
                <p>
                  {locked.record ? "録音は" : "この曲は"}
                  <b>{needText(locked.need)}</b>です。
                </p>
                {locked.need === "login" ? (
                  <>
                    <p>ログインすると、選んだ曲にそのまま戻ります。</p>
                    {[["login", "ログイン"], ["signup", "新規登録"]].map(([k, label]) => (
                      <button key={k} className={k === "login" ? "primary full" : "soft full"} onClick={() => openLogin(locked.term ? { term: locked.term } : { id: locked.song.id, mode: locked.mode, tempo }, k)}>
                        {label}
                      </button>
                    ))}
                  </>
                ) : (
                  <button className="primary full" onClick={() => go(16)}>
                    プランを見る
                  </button>
                )}
              </>
            )}
            {modal === "result" && (
              <>
                <h2>{songOf(result.sid)?.title}</h2>
                {result.mic ? (
                  <>
                    <Reveal
                      total={result.total}
                      base={result.base}
                      bonus={result.bonus?.total}
                      best={result.practice ? undefined : bestBefore(history, result)}
                      sense={result.sense}
                      axes={result.bonus && !access.need("detail") ? fiveAxes(result) : null}
                      prev={result.bonus && !access.need("detail") ? axesBefore(history, result) : null}
                    >
                      <PhraseTally phrases={result.phrases} />
                      {result.bonus && (
                        <p className="score-split">
                          素点 {result.base.toFixed(3)} ＋ 加点{" "}
                          <b>{result.bonus.total.toFixed(3)}</b>
                        </p>
                      )}
                      {result.practice ? "練習記録" : result.reference ? t("参考記録") : "採点結果"}
                      {result.server && <p className="server-status">{result.server}</p>}
                      {result.record && list([result])}
                      {analysis(result, true)}
                    </Reveal>
                  </>
                ) : (
                  <p>伴奏再生終了 ・ 採点なし</p>
                )}
                <button
                  className="primary"
                  onClick={() => choose(songOf(result.sid))}
                >
                  もう一度
                </button>
                {queue.length > 0 && (
                  <button onClick={() => choose(songs[queue[0]])}>
                    次の曲
                  </button>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </AccessProvider>
  );
}
createRoot(document.getElementById("root")).render(<App />);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");

// この曲のこれまでの最高点（今回の結果は除く。記録がなければ undefined）
function bestBefore(history, r) {
  const past = history.filter(
    (h) => h.id !== r.id && h.sid === r.sid && h.mic && !h.practice,
  );
  return past.length ? Math.max(...past.map((h) => h.total)) : undefined;
}
// 同じ曲の前回の5項目（レーダーに重ねる）。全国平均は集計していないので出さない
function axesBefore(history, r) {
  const last = history.find((h) => h.id !== r.id && h.sid === r.sid && h.mic && h.bonus && h.values);
  return last ? fiveAxes(last) : null;
}
