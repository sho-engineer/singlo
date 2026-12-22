// 成長: AIボイストレーナー（ルールベース・端末内）、音域診断と最適キー、練習メニュー、成長レポート、
// マイク遅延補正、素材の取り込み（伴奏・MIDI・同期歌詞）、ファイル分析、スタジオ（区間・エコー・リバーブ・音量・音程補正）、
// ハモリ練習、外国語歌詞の発音練習、処理ジョブ、ミニゲーム。生成AI API は使わない。
import React, { useEffect, useMemo, useRef, useState } from "react";
import { get, set } from "idb-keyval";
import { songs, extra, songOf } from "./music";
import { yin } from "./sound";
import { microphone } from "./Player";
import { Tabs, Badge, Err, Action } from "./ui";
import { practiceMenu, growth, bestKey, weakPhrases } from "./audio/trainer.js";
import { ITEMS } from "./audio/quality.js";
import { estimateLatency, onsets } from "./audio/quality.js";
import { vocalRange, scaleOf } from "./audio/analyze.js";
import { parseMidi, melodyOf } from "./audio/midi.js";
import { parseLrc, parseUltraStar } from "./audio/lyrics.js";
import { harmonySong, INTERVALS } from "./audio/harmony.js";
import { comparePronunciation } from "./audio/pronounce.js";
import { encodeWav } from "./audio/dsp.js";
import { loadMySongs, saveMySong, removeMySong, queue, useJobs, decodeFile, inWorker } from "./mysongs";
import { PitchGame, RhythmGame, noteName } from "./Games";

import { Gate, Lock, useGate, startFeature } from "./Access";

export function Grow({ t, online, history, play, practice, choose }) {
  const [tab, setTab] = useState("menu");
  const [mine, setMine] = useState([]);
  const reloadMine = () => loadMySongs().then(setMine);
  useEffect(() => {
    reloadMine();
  }, []);
  const jobs = useJobs();
  const running = jobs.filter((j) => j.status === "running" || j.status === "queued").length;
  return (
    <>
      <p className="muted">
        AIボイストレーナーは、あなたの実際の採点記録と音声の測定値だけを使うルールベースの分析です（端末内で計算・外部 AI には送りません）。
      </p>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          ["menu", t("練習メニュー")],
          ["range", t("音域診断")],
          ["growth", t("成長レポート")],
          ["games", t("音程ゲーム") + "・" + t("リズムゲーム")],
          ["studio", t("スタジオ")],
          ["harmony", t("ハモリ")],
          ["pron", t("発音練習")],
          ["import", t("取り込み")],
          ["analyze", t("ファイル分析")],
          ["latency", t("マイク遅延補正")],
          ["jobs", t("ジョブ") + (running ? ` (${running})` : "")],
        ]}
      />
      {tab === "menu" && (
        <Gate feature="trainer" text="あなたの採点記録から、今日の練習メニューを作ります。">
          <Menu history={history} play={play} practice={practice} choose={choose} go={setTab} />
        </Gate>
      )}
      {tab === "range" && <RangeCheck choose={choose} />}
      {tab === "growth" && (
        <Gate feature="growth">
          <Report history={history} />
        </Gate>
      )}
      {tab === "games" && (
        <>
          <PitchGame />
          <RhythmGame />
        </>
      )}
      {tab === "studio" && (
        <Gate feature="edit" text="録音の区間編集・音量・エコー・リバーブ・音程補正。">
          <Studio history={history} online={online} />
        </Gate>
      )}
      {tab === "harmony" && (
        <Gate feature="harmony" text="主旋律を聴きながら、上や下のパートを練習できます。">
          <Harmony play={play} mine={mine} online={online} />
        </Gate>
      )}
      {tab === "pron" && (
        <Gate feature="pronounce" text="歌詞を読み上げて、聞き取りやすさを確かめます。">
          <Pronounce online={online} />
        </Gate>
      )}
      {tab === "import" && (
        <Gate feature="import">
          <Import mine={mine} reload={reloadMine} play={play} />
        </Gate>
      )}
      {tab === "analyze" && (
        <Gate feature="import">
          <Analyze reload={reloadMine} online={online} />
        </Gate>
      )}
      {tab === "latency" && <Latency />}
      {tab === "jobs" && <Jobs jobs={jobs} />}
    </>
  );
}

function Menu({ history, play, practice, choose, go }) {
  const proNeed = useGate().need("trainerPro");
  const range = JSON.parse(localStorage.vocalRange || "null");
  const menu = practiceMenu({ history, range, songs });
  const last = history.find((h) => h.mic && typeof h.sid === "number");
  const weak = last ? weakPhrases(history, songs[last.sid]) : [];
  return (
    <section>
      <h3>今日の練習メニュー</h3>
      <ol className="menu">
        {menu.map((m) => (
          <li key={m.id + m.title}>
            <b>{m.title}</b>
            <small>{m.why}</small>
            <button
              className="soft"
              onClick={() => {
                const a = m.action;
                if (a.type === "range") go("range");
                else if (a.type === "pitch-game" || a.type === "rhythm-game") go("games");
                else if (a.type === "phrase") practice(songs[a.sid], a.line);
                else if (a.type === "song") choose(songs[a.sid] || songs[0]);
              }}
            >
              始める
            </button>
          </li>
        ))}
      </ol>
      <Lock need={proNeed}>記録全体からの苦手フレーズ分析</Lock>
      {!proNeed && weak.length > 0 && (
        <>
          <h3>苦手フレーズ（{songs[last.sid].title}）</h3>
          {weak.map((w) => (
            <div className="row" key={w.line}>
              「{w.text}」 一致度 {Math.round(w.match * 100)}%（{w.runs}回）
              <button onClick={() => practice(songs[last.sid], w.line)}>85%で練習</button>
            </div>
          ))}
        </>
      )}
    </section>
  );
}

// 音域診断: 30秒の発声から「出せる範囲」と「楽な範囲」を測り、全曲の最適キーを出す
function RangeCheck({ choose }) {
  const [range, setRange] = useState(JSON.parse(localStorage.vocalRange || "null"));
  const [live, setLive] = useState(null);
  const stop = useRef(null);
  useEffect(() => () => stop.current?.(), []);
  async function run() {
    let ctx, stream;
    try {
      ctx = new AudioContext();
      stream = await microphone();
    } catch {
      ctx?.close();
      return setLive({ error: "マイクを使えません" });
    }
    const an = ctx.createAnalyser(),
      buf = new Float32Array(2048),
      track = [],
      t0 = Date.now();
    an.fftSize = 2048;
    ctx.createMediaStreamSource(stream).connect(an);
    const timer = setInterval(() => {
      an.getFloatTimeDomainData(buf);
      const { pitch, rms } = yin(buf, ctx.sampleRate);
      track.push({ t: (Date.now() - t0) / 1000, p: Number.isFinite(pitch) ? pitch : NaN, rms: rms || 0 });
      const left = 30 - (Date.now() - t0) / 1000;
      setLive({ left: Math.ceil(left), now: pitch });
      if (left <= 0) finish();
    }, 50);
    const finish = () => {
      clearInterval(timer);
      stream.getTracks().forEach((x) => x.stop());
      ctx.close();
      stop.current = null;
      const r = vocalRange(track);
      if (!r) return setLive({ error: "声が少なすぎて測れませんでした（測定不能）。もう一度ゆっくり発声してください" });
      localStorage.vocalRange = JSON.stringify(r);
      localStorage.range = JSON.stringify([r.low, r.high]); // 既存の音域チェックとも共有
      setRange(r);
      setLive(null);
    };
    stop.current = () => {
      clearInterval(timer);
      stream.getTracks().forEach((x) => x.stop());
      ctx.close();
      setLive(null);
    };
  }
  const keys = useMemo(() => (range ? songs.map((s) => ({ s, k: bestKey(s, range) })) : []), [range]);
  return (
    <section>
      <p>楽な声で「あー」と、低い音から高い音へゆっくり何度か往復してください（30秒）。無理に出さなくて大丈夫です。</p>
      <button className="primary" onClick={() => (live && !live.error ? stop.current?.() : run())}>
        {live && !live.error ? `中止（残り ${live.left}秒）` : "測定を始める"}
      </button>{" "}
      {live?.now && noteName(live.now)}
      <Err e={live?.error} />
      {range && (
        <>
          <p>
            出せる範囲 <b>{noteName(range.low)} 〜 {noteName(range.high)}</b> ・ 楽な範囲 <b>{noteName(range.comfortLow)} 〜 {noteName(range.comfortHigh)}</b>（{range.samples}サンプル）
          </p>
          <h4>曲ごとの最適キー</h4>
          <div className="key-list">
            {keys.map(({ s, k }) => (
              <div className="row" key={s.id}>
                {s.title}
                <span>
                  キー {k.shift > 0 ? "+" : ""}
                  {k.shift}
                  {k.octave ? (k.octave < 0 ? "・1オクターブ下で" : "・1オクターブ上で") : ""}
                  {!k.fits && <Badge kind="warn">一部が音域外</Badge>}
                </span>
                <button
                  onClick={() => {
                    localStorage["key" + s.id] = k.shift;
                    choose(s);
                  }}
                >
                  このキーで歌う
                </button>
              </div>
            ))}
          </div>
          <p className="muted">オクターブ違いは採点で同じ音として扱うので、キーはそのままで1オクターブ下（上）で歌えます。</p>
        </>
      )}
    </section>
  );
}

function Report({ history }) {
  const g = growth(history);
  if (!g.enough) return <p>成長レポートには、マイクで通しで歌った記録が2回以上必要です（今 {g.runs} 回）。</p>;
  const pct = (x) => (x == null ? "測定不能" : Math.round(x * 100) + "%");
  return (
    <section>
      <h3>
        最初の{g.compared}回 → 直近の{g.compared}回（全{g.runs}回）
      </h3>
      <p>
        合計点 {g.total.before.toFixed(1)} → <b>{g.total.after.toFixed(1)}</b> ({g.total.after - g.total.before >= 0 ? "+" : ""}
        {(g.total.after - g.total.before).toFixed(1)})
      </p>
      {g.items.map((x) => (
        <div className="growth-row" key={x.name}>
          <span>{x.name}</span>
          <progress max="1" value={x.before ?? 0} aria-label={x.name + " 前"} />
          <progress max="1" value={x.after ?? 0} aria-label={x.name + " 後"} />
          <small>
            {pct(x.before)} → {pct(x.after)}
          </small>
        </div>
      ))}
      <h4>フレーズ練習の前後</h4>
      {g.phrases.length ? (
        g.phrases.map((p, i) => (
          <p key={i}>
            {songOf(p.sid)?.title}「{songOf(p.sid)?.lines[p.line]}」 {Math.round(p.before * 100)}% → <b>{Math.round(p.after * 100)}%</b>
          </p>
        ))
      ) : (
        <p className="muted">「ここを練習」のあとに同じ曲を通しで歌うと、練習の前後を比べられます。</p>
      )}
    </section>
  );
}

// マイク遅延: スピーカーから出したクリックをマイクで拾い、内部の基準と比べる（出力＋入力の遅れ）
function Latency() {
  const [ms, setMs] = useState(+localStorage.micLatency || 0);
  const [msg, setMsg] = useState("");
  const save = (v) => {
    const x = Math.max(0, Math.min(500, Math.round(v)));
    localStorage.micLatency = x;
    setMs(x);
  };
  async function measure() {
    setMsg("測定中…スピーカーの音量を上げ、静かにしてください（イヤホンは外す）");
    let ctx, stream;
    try {
      ctx = new AudioContext();
      await ctx.resume();
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
    } catch {
      ctx?.close();
      return setMsg("マイクを使えません");
    }
    const merger = ctx.createChannelMerger(2),
      proc = ctx.createScriptProcessor(4096, 2, 2),
      mute = ctx.createGain(),
      ref = [],
      mic = [];
    mute.gain.value = 0;
    ctx.createMediaStreamSource(stream).connect(merger, 0, 1);
    merger.connect(proc).connect(mute).connect(ctx.destination);
    proc.onaudioprocess = (e) => {
      ref.push(e.inputBuffer.getChannelData(0).slice());
      mic.push(e.inputBuffer.getChannelData(1).slice());
    };
    const t0 = ctx.currentTime + 0.5;
    for (let i = 0; i < 8; i++) {
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        at = t0 + i * 0.5;
      o.frequency.value = 1500;
      g.gain.setValueAtTime(0.8, at);
      g.gain.exponentialRampToValueAtTime(0.001, at + 0.03);
      o.connect(g);
      g.connect(ctx.destination); // スピーカーへ
      g.connect(merger, 0, 0); // 内部の基準へ
      o.start(at);
      o.stop(at + 0.04);
    }
    await new Promise((r) => setTimeout(r, 5000));
    stream.getTracks().forEach((x) => x.stop());
    const join = (parts) => {
      const out = new Float32Array(parts.reduce((s, p) => s + p.length, 0));
      let o = 0;
      parts.forEach((p) => (out.set(p, o), (o += p.length)));
      return out;
    };
    const sr = ctx.sampleRate;
    ctx.close();
    const r = estimateLatency(onsets(join(mic), sr), onsets(join(ref), sr));
    if (r.ms == null) return setMsg("クリックをマイクで拾えませんでした（測定不能）。音量を上げるか、手動で合わせてください。");
    save(r.ms);
    setMsg(`測定しました: ${r.ms}ms（ばらつき ±${r.jitterMs}ms、${r.matched}/8 回検出）`);
  }
  return (
    <section>
      <p>Bluetooth イヤホンなどでは、聞こえる伴奏と声の入力が遅れ、リズムの点が不当に下がります。測った遅れの分だけ、採点時に声の時刻を前にずらします。</p>
      <Action className="primary" run={measure}>
        自動で測る（約5秒）
      </Action>
      <p>{msg}</p>
      <label>
        補正 {ms}ms <input type="range" min="0" max="500" step="5" value={ms} onChange={(e) => save(+e.target.value)} />
      </label>
      <p className="muted">0ms にすると補正しません。測定の値は採点結果にも記録されます。</p>
    </section>
  );
}

// 取り込み: 伴奏（音声ファイル）・MIDI・同期歌詞（LRC）・UltraStar から、採点できる曲を作る。端末内だけに保存
function Import({ mine, reload, play }) {
  const [f, setF] = useState({ title: "", artist: "", audio: null, midi: null, lyrics: null, track: "", bpm: "" });
  const [preview, setPreview] = useState(null);
  const [err, setErr] = useState("");
  const [ok, setOk] = useState(false);
  async function build() {
    setErr("");
    let melody = null,
      lyrics = [],
      bpm = +f.bpm || null,
      title = f.title;
    if (f.midi) {
      const m = parseMidi(new Uint8Array(await f.midi.arrayBuffer()));
      melody = melodyOf(m, f.track === "" ? null : +f.track);
      bpm ||= m.bpm;
    }
    if (f.lyrics) {
      const text = await f.lyrics.text();
      if (/^#TITLE:/m.test(text)) {
        const u = parseUltraStar(text);
        melody ||= u.notes;
        lyrics = u.lines;
        bpm ||= u.bpm;
        title ||= u.meta.title;
      } else lyrics = parseLrc(text).lines;
    }
    if (!melody?.length) throw Error("旋律が必要です。MIDI か UltraStar 形式のファイルを指定するか、「ファイル分析」で音源から旋律を推定してください");
    setPreview({ melody, lyrics, bpm: bpm || 120, title: title || f.audio?.name || "取り込んだ曲", artist: f.artist });
  }
  return (
    <section>
      <p className="muted">
        自分で権利を持つ素材、または利用が許されている素材だけを取り込んでください。取り込んだ曲はこの端末の中だけで使え、サーバーへの送信・公開・ランキングはできません。
      </p>
      <label>
        曲名 <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
      </label>
      <label>
        アーティスト <input value={f.artist} onChange={(e) => setF({ ...f, artist: e.target.value })} />
      </label>
      <label>
        伴奏（mp3・wav など・任意） <input type="file" accept="audio/*" onChange={(e) => setF({ ...f, audio: e.target.files[0] })} />
      </label>
      <label>
        旋律（MIDI .mid） <input type="file" accept=".mid,.midi,audio/midi" onChange={(e) => setF({ ...f, midi: e.target.files[0] })} />
      </label>
      <label>
        MIDI のトラック番号（空なら自動） <input inputMode="numeric" value={f.track} onChange={(e) => setF({ ...f, track: e.target.value.replace(/\D/g, "") })} />
      </label>
      <label>
        同期歌詞（.lrc）または UltraStar（.txt） <input type="file" accept=".lrc,.txt,text/plain" onChange={(e) => setF({ ...f, lyrics: e.target.files[0] })} />
      </label>
      <label>
        BPM（空ならファイルから） <input inputMode="decimal" value={f.bpm} onChange={(e) => setF({ ...f, bpm: e.target.value.replace(/[^\d.]/g, "") })} />
      </label>
      <button onClick={() => build().catch((e) => setErr(e.message))}>読み込んで確認</button>
      <Err e={err} />
      {preview && (
        <div className="card">
          <b>{preview.title}</b> ・ 音符 {preview.melody.length} ・ 歌詞 {preview.lyrics.length} 行 ・ {preview.bpm} BPM ・ 音域 {noteName(Math.min(...preview.melody.map((n) => n.p)))}〜
          {noteName(Math.max(...preview.melody.map((n) => n.p)))}
          <p>
            <label>
              <input type="checkbox" checked={ok} onChange={() => setOk(!ok)} /> この素材を使う権利があることを確認しました
            </label>
          </p>
          <Action
            className="primary"
            disabled={!ok}
            run={async () => {
              await saveMySong(preview, f.audio);
              setPreview(null);
              setOk(false);
              reload();
            }}
          >
            マイソングに保存
          </Action>
        </div>
      )}
      <h4>マイソング（この端末だけ）</h4>
      {mine.length ? (
        mine.map(({ song }) => (
          <div className="row" key={song.id}>
            {song.title} <small>{song.key?.name} ・ {song.bpm} BPM {song.hasAudio ? "・ 伴奏あり" : "・ 合成伴奏"}</small>
            <button className="soft" onClick={() => play(song, { mode: "精密採点" })}>
              歌う
            </button>
            <Action confirm="削除しますか？" run={() => removeMySong(song.id).then(reload)}>
              削除
            </Action>
          </div>
        ))
      ) : (
        <p className="muted">まだありません</p>
      )}
    </section>
  );
}

// ファイル分析: テンポ・キー・旋律・音域（ステレオなら簡易分離した歌声から）。結果からマイソングを作れる
function Analyze({ reload, online }) {
  const sepNeed = useGate().need("separate");
  const [parts, setParts] = useState(null);
  // 音声分離: 歌声と伴奏を別々の WAV にする（ステレオ音源だけ）
  async function split() {
    setErr("");
    setParts(null);
    await startFeature("separate", online);
    const d = await decodeFile(file);
    if (d.channels.length < 2) throw Error("モノラルの音源は分離できません（測定不能）");
    const url = (ch) => URL.createObjectURL(new Blob([encodeWav(ch, d.sampleRate)], { type: "audio/wav" }));
    const job = queue.add("分離: " + file.name, inWorker("separate", { channels: d.channels, sampleRate: d.sampleRate }), (r) => setParts({ vocal: url(r.vocal), accompaniment: url(r.accompaniment) }));
    const done = await queue.wait(job.id);
    if (done.status !== "done") setErr((done.error || "キャンセルしました") + "（ジョブタブから再試行できます）");
  }
  const [file, setFile] = useState(null);
  const [res, setRes] = useState(null);
  const [err, setErr] = useState("");
  async function start() {
    setErr("");
    setRes(null);
    const d = await decodeFile(file);
    const name = file.name;
    const job = queue.add("分析: " + name, inWorker("analyze", { channels: sepNeed ? d.channels.slice(0, 1) : d.channels, sampleRate: d.sampleRate }), (result) => (setErr(""), setRes({ ...result, name })));
    const done = await queue.wait(job.id);
    if (done.status !== "done") setErr((done.error || "キャンセルしました") + "（ジョブタブから再試行できます）");
  }
  return (
    <section>
      <p className="muted">端末内で解析します。歌声と伴奏の分離は「中央に定位した音を歌声とみなす」簡易方式で、ベースなど中央の楽器も混ざります。</p>
      <input type="file" accept="audio/*" onChange={(e) => setFile(e.target.files[0])} />
      <Action disabled={!file} run={start}>
        分析する
      </Action>{" "}
      {sepNeed ? (
        <Lock need={sepNeed}>歌声と伴奏に分ける</Lock>
      ) : (
        <Action disabled={!file} run={split}>
          歌声と伴奏に分ける
        </Action>
      )}
      {parts &&
        [["vocal", "歌声"], ["accompaniment", "伴奏"]].map(([k, label]) => (
          <div className="row wrap" key={k}>
            {label} <audio controls src={parts[k]} />
            <a href={parts[k]} download={k + ".wav"}>
              保存
            </a>
          </div>
        ))}
      <Err e={err} />
      {res && (
        <div className="card">
          <p>
            長さ {res.duration.toFixed(1)}秒 ・ テンポ {res.tempo.bpm ? res.tempo.bpm + " BPM" : "測定不能"} ・ キー {res.key ? res.key.name + "（確からしさ " + Math.round(res.key.confidence * 100) + "%）" : "測定不能"}
          </p>
          <p>
            歌声の音域 {res.range ? noteName(res.range.low) + " 〜 " + noteName(res.range.high) : "測定不能"} ・ 旋律の音符 {res.notes.length} 個 {res.separated ? "（簡易分離した歌声から）" : "（モノラルのまま）"}
          </p>
          {res.notes.length > 4 && (
            <Action
              run={async () => {
                await saveMySong({ title: res.name.replace(/\.[^.]+$/, "") + "（推定旋律）", melody: res.notes, bpm: res.tempo.bpm || 120 }, file);
                reload();
                alert("マイソングに保存しました（取り込みタブ）。推定した旋律は誤りを含むことがあります。");
              }}
            >
              推定した旋律でマイソングを作る
            </Action>
          )}
        </div>
      )}
    </section>
  );
}

// スタジオ: 録音を選び、区間・音程補正・音量・エコー・リバーブを加えて「加工後」として別に保存（原音は残す）
function Studio({ history, online }) {
  const fixNeed = useGate().need("correct");
  const takes = history.filter((h) => h.record);
  const [take, setTake] = useState("");
  const [src, setSrc] = useState(null);
  const [opt, setOpt] = useState({ start: 0, end: 0, volume: 1, echoMix: 0, echoTime: 0.25, echoFb: 0.3, revMix: 0, revSec: 1.8, correct: 0 });
  const [out, setOut] = useState(null);
  const [err, setErr] = useState("");
  const [processed, setProcessed] = useState(JSON.parse(localStorage.processedTakes || "[]"));
  async function load(id) {
    setTake(id);
    setOut(null);
    setErr("");
    if (!id) return setSrc(null);
    try {
      const blob = await get(+id);
      const d = await decodeFile(blob);
      setSrc({ ...d, id: +id, url: URL.createObjectURL(blob) });
      setOpt((o) => ({ ...o, start: 0, end: +d.buffer.duration.toFixed(2) }));
    } catch {
      setErr("このブラウザではこの録音を編集用に読み込めません");
    }
  }
  const h = takes.find((x) => x.id === +take);
  const song = h && songOf(h.sid);
  async function render() {
    await startFeature("edit", online);
    if (opt.correct > 0) await startFeature("correct", online);
    const scale = song?.key ? scaleOf(song.key) : scaleOf({ tonic: (((song?.base ?? 60) % 12) + (h?.key || 0) + 12) % 12, mode: "major" });
    const sr = src.sampleRate;
    const job = queue.add(
      "加工: " + (song?.title || "録音"),
      inWorker("process", {
        channels: src.channels,
        sampleRate: src.sampleRate,
        start: opt.start,
        end: opt.end,
        fx: { volume: opt.volume, echo: { mix: opt.echoMix, time: opt.echoTime, feedback: opt.echoFb }, reverb: { mix: opt.revMix, seconds: opt.revSec } },
        correct: { strength: opt.correct, scale },
      }),
      (result) => {
        const wav = new Blob([encodeWav(result.channels, sr)], { type: "audio/wav" });
        setErr("");
        setOut({ blob: wav, url: URL.createObjectURL(wav) });
      },
    );
    const done = await queue.wait(job.id);
    if (done.status !== "done") setErr((done.error || "キャンセルしました") + "（ジョブタブから再試行できます）");
  }
  const slider = (k, label, min, max, step, fmt = (v) => v) => (
    <label>
      {label} {fmt(opt[k])}
      <input type="range" min={min} max={max} step={step} value={opt[k]} onChange={(e) => setOpt({ ...opt, [k]: +e.target.value })} />
    </label>
  );
  return (
    <section>
      {takes.length ? (
        <select aria-label="録音" value={take} onChange={(e) => load(e.target.value)}>
          <option value="">録音を選ぶ</option>
          {takes.map((x) => (
            <option key={x.id} value={x.id}>
              {songOf(x.sid)?.title} ・ {new Date(x.id).toLocaleString()}
            </option>
          ))}
        </select>
      ) : (
        <p>曲の画面で「録音して歌う」を使うと、ここで編集できます。</p>
      )}
      <Err e={err} />
      {src && (
        <div className="studio">
          <p>
            原音 <Badge>原音</Badge> <audio controls src={src.url} />
          </p>
          {slider("start", "開始", 0, src.buffer.duration, 0.05, (v) => v.toFixed(2) + "秒")}
          {slider("end", "終了", 0, src.buffer.duration, 0.05, (v) => v.toFixed(2) + "秒")}
          {slider("volume", "音量", 0, 2, 0.05, (v) => Math.round(v * 100) + "%")}
          {slider("echoMix", "エコー", 0, 1, 0.05, (v) => Math.round(v * 100) + "%")}
          {slider("echoTime", "エコーの間隔", 0.05, 1, 0.05, (v) => v.toFixed(2) + "秒")}
          {slider("echoFb", "エコーの繰り返し", 0, 0.8, 0.05, (v) => Math.round(v * 100) + "%")}
          {slider("revMix", "リバーブ", 0, 1, 0.05, (v) => Math.round(v * 100) + "%")}
          {slider("revSec", "響きの長さ", 0.3, 4, 0.1, (v) => v.toFixed(1) + "秒")}
          {fixNeed ? <Lock need={fixNeed}>音程補正</Lock> : slider("correct", "音程補正（キーの音階へ）", 0, 1, 0.1, (v) => Math.round(v * 100) + "%")}
          <Action className="primary" disabled={opt.end <= opt.start} run={render}>
            書き出す（ジョブ）
          </Action>
          {out && (
            <div className="card">
              加工後 <Badge kind="warn">加工後</Badge> <audio controls src={out.url} /> <a href={out.url} download={"singlo-processed-" + src.id + ".wav"}>WAV をダウンロード</a>{" "}
              <Action
                run={async () => {
                  const id = Date.now();
                  await set("proc:" + id, out.blob);
                  const list = [{ id, from: src.id, sid: h.sid, fx: opt, created: id }, ...processed].slice(0, 50);
                  localStorage.processedTakes = JSON.stringify(list);
                  setProcessed(list);
                }}
              >
                端末に保存（原音とは別）
              </Action>
            </div>
          )}
          <p className="muted">採点は常に原音で行います。加工後の録音は採点・ランキングには使いません。</p>
        </div>
      )}
      {processed.length > 0 && <h4>保存した加工後の録音</h4>}
      {processed.map((p) => (
        <ProcessedTake key={p.id} p={p} />
      ))}
    </section>
  );
}
function ProcessedTake({ p }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    let u;
    get("proc:" + p.id).then((b) => b && setUrl((u = URL.createObjectURL(b))));
    return () => u && URL.revokeObjectURL(u);
  }, [p.id]);
  return (
    <div className="row">
      <Badge kind="warn">加工後</Badge> {songOf(p.sid)?.title} ・ 元の録音 {new Date(p.from).toLocaleString()} {url && <audio controls src={url} />}
    </div>
  );
}

function Harmony({ play, mine, online }) {
  const [err, setErr] = useState("");
  const [sid, setSid] = useState("0");
  const [iv, setIv] = useState("3up");
  const base = songOf(isNaN(+sid) ? sid : +sid);
  const LABEL = { "3up": "3度上", "3down": "3度下", "5up": "5度上", "6down": "6度下", "octave-down": "1オクターブ下" };
  return (
    <section>
      <p>主旋律を伴奏に混ぜて鳴らし、あなたはハモリのパートを歌います。バーと採点はハモリの音に合わせます（練習記録・ランキング対象外）。</p>
      <select aria-label="曲" value={sid} onChange={(e) => setSid(e.target.value)}>
        {[...songs, ...mine.map((m) => m.song)].map((s) => (
          <option key={s.id} value={s.id}>
            {s.title}
          </option>
        ))}
      </select>
      <select aria-label="ハモリ" value={iv} onChange={(e) => setIv(e.target.value)}>
        {Object.keys(INTERVALS).map((k) => (
          <option key={k} value={k}>
            {LABEL[k]}
          </option>
        ))}
      </select>
      <button
        className="primary"
        onClick={async () => {
          setErr("");
          try {
            await startFeature("harmony", online);
          } catch (e) {
            return setErr(e.message);
          }
          const h = harmonySong(base, iv);
          extra.set(h.id, h);
          play(h, { mode: "精密採点" });
        }}
      >
        ハモリを歌う
      </button>
      <Err e={err} />
    </section>
  );
}

// 発音練習: 歌詞の1行を声に出し、ブラウザの音声認識の結果と突き合わせる
function Pronounce({ online }) {
  const SR = typeof window !== "undefined" && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const [consent, setConsent] = useState(localStorage.speechConsent === "1");
  const [sid, setSid] = useState(0);
  const [line, setLine] = useState(0);
  const [state, setState] = useState({ busy: false, result: null, error: "" });
  const song = songs[sid];
  const lang = /[ぁ-んァ-ン一-龥]/.test(song.lines[0]) ? "ja-JP" : "en-US";
  if (!SR) return <p>このブラウザは音声認識に対応していないため、発音練習を使えません（Chrome・Edge・Safari で利用できます）。</p>;
  async function listen() {
    try {
      await startFeature("pronounce", online);
    } catch (e) {
      return setState({ busy: false, result: null, error: e.message });
    }
    const rec = new SR();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    if ("processLocally" in rec) rec.processLocally = true; // 端末内で処理できるブラウザでは端末内で
    setState({ busy: true, result: null, error: "" });
    rec.onresult = (e) => {
      const alts = [...e.results[0]].map((a) => a.transcript);
      const best = alts.map((a) => comparePronunciation(song.lines[line], a)).sort((a, b) => b.score - a.score)[0];
      setState({ busy: false, result: best, error: "" });
    };
    rec.onerror = (e) => setState({ busy: false, result: null, error: e.error === "no-speech" ? "声が聞こえませんでした（測定不能）" : "音声認識を使えません: " + e.error });
    rec.onend = () => setState((s) => ({ ...s, busy: false }));
    rec.start();
  }
  return (
    <section>
      {!consent ? (
        <div className="card">
          <p>
            発音練習はブラウザの音声認識を使います。端末内処理に対応していないブラウザでは、声がブラウザ提供元（Google・Apple など）のサーバーに送られて文字になります。SINGLO のサーバーには送りません。
          </p>
          <button className="primary" onClick={() => ((localStorage.speechConsent = "1"), setConsent(true))}>
            理解して使う
          </button>
        </div>
      ) : (
        <>
          <select aria-label="曲" value={sid} onChange={(e) => (setSid(+e.target.value), setLine(0))}>
            {songs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
          <select aria-label="行" value={line} onChange={(e) => setLine(+e.target.value)}>
            {song.lines.map((l, i) => (
              <option key={i} value={i}>
                {l}
              </option>
            ))}
          </select>
          <p className="pron-target">{song.lines[line]}</p>
          <button className="primary" disabled={state.busy} onClick={listen}>
            {state.busy ? "聞いています…" : "読み上げる（または歌う）"}
          </button>
          <Err e={state.error} />
          {state.result && (
            <div className="card">
              <p>
                一致 <b>{Math.round(state.result.score * 100)}%</b> ・ 聞き取り「{state.result.heard}」
              </p>
              <p className="pron-words">
                {state.result.words.map((w, i) => (
                  <span key={i} className={w.ok ? "ok" : "ng"}>
                    {w.word}{" "}
                  </span>
                ))}
              </p>
              <p className="muted">赤い単語を、ゆっくり区切って練習しましょう。認識の精度はブラウザと環境に依存します。</p>
            </div>
          )}
          <button className="link" onClick={() => ((localStorage.speechConsent = "0"), setConsent(false))}>
            同意を取り消す
          </button>
        </>
      )}
    </section>
  );
}

function Jobs({ jobs }) {
  if (!jobs.length) return <p className="muted">端末内の処理ジョブはまだありません（分析・スタジオの書き出しで作られます）。</p>;
  const label = { queued: "待機中", running: "処理中", done: "完了", failed: "失敗", cancelled: "キャンセル" };
  return (
    <section>
      {jobs
        .slice()
        .reverse()
        .map((j) => (
          <div className="row job" key={j.id}>
            <b>{j.name}</b> <progress max="1" value={j.progress} /> {label[j.status]} {j.attempts > 1 && `（${j.attempts}回目）`}
            {j.error && <span className="error inline">{j.error}</span>}
            {["queued", "running"].includes(j.status) && <button onClick={() => queue.cancel(j.id)}>キャンセル</button>}
            {["failed", "cancelled"].includes(j.status) && <button onClick={() => queue.retry(j.id)}>再試行</button>}
          </div>
        ))}
    </section>
  );
}
