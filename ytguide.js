// YouTube で歌うときの「お手本のバー」。市販曲の旋律は同梱も配信もしない。
// お手本は、利用者が一度歌った音の高さか、利用者が持っている MIDI から作り、この端末だけに保存する。
import { get, set, del } from "idb-keyval";
import { parseMidi, melodyOf } from "./audio/midi.js";
export const UNIT = 0.75; // 通常の歌唱画面と同じ見た目（横幅=8拍）にするための1拍の秒数
const CELL = 0.05;
const key = (video) => "ytguide:" + video;
export const loadGuide = (video) => get(key(video)).catch(() => null);
export const saveGuide = (video, guide) => set(key(video), guide);
export const removeGuide = (video) => del(key(video));

// samples: [{ t: 動画の秒, p: 音の高さ }]。同じ所を歌い直したときは後の声を使う
export function guideFromVoice(samples) {
  const cells = new Map();
  for (const s of samples) cells.set(Math.round(s.t / CELL), s);
  const list = [...cells.values()].sort((a, b) => a.t - b.t),
    out = [];
  let cur = null;
  for (const s of list) {
    if (cur && s.t - cur.end < 0.18 && Math.abs(s.p - cur.p) < 0.7) {
      cur.ps.push(s.p);
      cur.end = s.t;
    } else {
      if (cur) out.push(cur);
      cur = { t: s.t, end: s.t, p: Math.round(s.p), ps: [s.p] };
    }
  }
  if (cur) out.push(cur);
  const notes = [];
  for (const n of out) {
    const mid = n.ps.sort((a, b) => a - b)[n.ps.length >> 1],
      p = Math.round(mid),
      len = n.end - n.t + CELL,
      last = notes.at(-1);
    if (len < 0.14) continue; // すべり・雑音
    if (last && last.p === p && n.t - (last.t + last.len) < 0.12) last.len = n.t + len - last.t;
    else notes.push({ t: n.t, len, p });
  }
  return notes;
}
export function guideFromMidi(bytes) {
  const notes = melodyOf(parseMidi(bytes)).map((n) => ({ t: n.start, len: n.dur, p: n.p }));
  if (!notes.length) throw Error("MIDI に旋律が見つかりません");
  return notes;
}
// 通常の歌唱画面（pitch.js の pitchBoard）に渡せる形
export function guideSong(guide) {
  return { notes: guide.notes.map((n) => ({ t: (n.t + (guide.offset || 0)) / UNIT, len: n.len / UNIT, p: n.p })) };
}
// 男女でオクターブが違っても歌えるよう、いちばん近いオクターブでのずれ（セント）にする
export const foldedError = (sung, target) => {
  const d = sung - target;
  return Math.round((d - 12 * Math.round(d / 12)) * 100);
};

// お手本と声を時刻ごとに比べる。hits は pitchBoard と同じ形
export class GuideMatch {
  constructor(guide) {
    this.song = guideSong(guide);
    this.hits = new Map();
    this.frames = new Map(); // 時刻の枠 → 合っていたか（歌い直しは上書き）
    this.current = null;
  }
  // 戻り値: 直前の音符の判定（音符が終わったときだけ）
  add(time, pitch, step) {
    const pos = time / UNIT,
      note = this.song.notes.find((n) => pos >= n.t && pos < n.t + n.len) || null;
    let done = null;
    if (note !== this.current) {
      if (this.current) done = this.judge(this.current);
      this.current = note;
    }
    if (!note) return done;
    const sung = Number.isFinite(pitch),
      error = sung ? foldedError(pitch, note.p) : null,
      hit = sung && Math.abs(error) <= 50;
    this.frames.set(Math.round(time / step), hit);
    const list = (this.hits.get(note) || []).filter((s) => s.t < pos);
    if (sung) list.push({ t: pos, duration: step / UNIT, error, hit });
    this.hits.set(note, list);
    return done;
  }
  judge(note) {
    const held = (this.hits.get(note) || []).filter((s) => s.hit).reduce((a, s) => a + s.duration, 0) / note.len;
    return held >= 0.8 ? "PERFECT" : held >= 0.55 ? "GREAT" : held >= 0.25 ? "GOOD" : "MISS";
  }
  // お手本の音が出ている時間のうち、合っていた割合。短すぎるときは測定不能
  result(step) {
    const n = this.frames.size;
    return n * step < 5 ? null : [...this.frames.values()].filter(Boolean).length / n;
  }
}

// 埋め込みプレーヤーの再生時刻。届く間隔が粗いので、間は端末の時計で補う
const HOST = "https://www.youtube-nocookie.com";
export class VideoClock {
  constructor(now = () => performance.now()) {
    this.clock = now;
    this.base = null;
  }
  info({ currentTime, playerState, playbackRate }) {
    const at = this.clock(),
      before = this.time();
    if (playbackRate) this.rate = playbackRate;
    if (playerState != null) this.playing = playerState === 1;
    if (Number.isFinite(currentTime)) {
      const drift = before == null ? Infinity : currentTime - before;
      this.base = this.playing && Math.abs(drift) < 0.3 ? before + drift * 0.25 : currentTime;
    } else this.base = before;
    this.at = at;
  }
  time() {
    if (this.base == null) return null;
    return this.playing ? this.base + ((this.clock() - this.at) / 1000) * (this.rate || 1) : this.base;
  }
  // iframe の時刻を受け取り始める。戻り値で止める
  listen(frame) {
    const hello = () => this.base == null && frame()?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), HOST);
    const receive = (e) => {
      if (e.origin !== HOST || e.source !== frame()?.contentWindow) return;
      try {
        const m = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (m?.info && typeof m.info === "object") this.info(m.info);
      } catch {}
    };
    addEventListener("message", receive);
    hello();
    const timer = setInterval(hello, 500);
    return () => (removeEventListener("message", receive), clearInterval(timer));
  }
}
