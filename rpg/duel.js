// 歌の戦いの決まり: 消された伴奏・まねっこ・八つ数えて入る・小さい声。すべてマイクで測った値だけで決める（乱数なし）
const mid = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

// ── 伴奏が消える時間 ─────────────────
// 敵の強さ（1〜3）ごとの、消える秒数。順に長くなる
export const HUSH = { 1: [2.5, 4], 2: [2.5, 4, 5], 3: [3, 4, 5, 6] };
export const KEEP_ROW = { keep: "つないだ！", cut: "とぎれた", gone: "のまれた" };
// 消えている間の声。frames: 声のある・なし（true / false）。出だしの反応の遅れは数えない
export function hushResult(frames, step) {
  const f = frames.slice(Math.round(0.3 / step)), kept = f.length ? f.filter(Boolean).length / f.length : 0;
  return { kept, grade: kept >= 0.5 ? "keep" : kept >= 0.2 ? "cut" : "gone" };
}
// つないだ声の威力。長く消えていたほど大きい
export const hushPower = (r, sec) => (r.grade === "keep" ? Math.round(40 + sec * 12) : r.grade === "cut" ? 18 : 0);
// バーのある曲で、伴奏を消すフレーズ。サビの1つ目は消さず、最後は必ず消す
export function hushPages(pages, rank) {
  const all = pages.filter((p) => p.notes[0].part !== "verse").map((p) => p.k), list = all.slice(1), n = Math.min(rank, Math.floor(all.length / 2));
  return Array.from({ length: n }, (_, k) => list[Math.floor(((k + 1) * list.length) / n) - 1]);
}

// ── 敵の力 ───────────────────────
// 台本の hp は、4フレーズのサビを1回歌うときの値。長い歌ほど、敵の力も大きくする
export const HEAVY = 1.7; // 自分の歌（1曲ぶん、またはサビまるごと）
export const barHp = (hp, n) => Math.round(hp * Math.max(1, (n / 4) * 0.9));

// ── 歌の長さ ──────────────────────
// ふつうの戦いはサビをまるごと、話のさいごの戦いは1番をまるごと。歌いきるまで、敵は倒れない
export const LONG = 1.5; // 1番まるごとのときの、敵の力の倍率
const RULE = { // [ここまで歌えば、声が止まったところで歌いきりとみなす秒, 声が止まってからの秒, 止まらなくても歌いきりとみなす秒]
  sabi: [18, 4.5, 80], // サビの始まりに印をつけた歌
  free: [20, 4, 50], // 印のない歌: サビだけ
  long: [45, 4, 100], // 印のない歌: 1番まるごと
  all: [200, 14, 420], // 1曲まるごと。間奏の長い静けさでは、終わりにしない
};
export class Span {
  // all = 1曲まるごと、total = 曲の長さ（秒。わからなければ 0）。hook / end = 動画の中の、サビの始まりと終わり（秒）。わからなければ null。video = 伴奏が動画か
  constructor({ long = false, all = false, total = 0, hook = null, end = null, video = false }) { Object.assign(this, { long, all, total, hook, end, video, since: 0, silent: 0, held: 0, begun: false, marked: false, over: false, before: hook != null }); }
  sabi() { this.before = false; this.marked = this.begun = true; this.since = this.silent = 0; }
  // on = いま声があるか、at = 動画の秒、run = 伴奏が進んでいるか、wait = 伴奏が消えている間は、終わりにしない。ちょうど歌いきった瞬間だけ true
  tick(dt, { on, at = null, run = true, wait = false, ended = false }) {
    if (this.over) return false;
    if (on && !this.before) this.begun = true;
    this.silent = on || wait ? 0 : this.silent + dt;
    if (this.begun && run) this.since += dt;
    if (!this.begun || wait) return false;
    const [need, rest, most] = RULE[this.marked ? "sabi" : this.all ? "all" : this.long ? "long" : "free"], known = this.marked && this.end != null && at != null;
    // 動画の歌で印がないうちは、間奏と終わりの区別がつかないので、声が止まっても続ける
    return (this.over = ended || (known ? at >= this.end : this.since >= most || (this.since >= need && this.silent >= rest && (this.marked || !this.video))));
  }
  done() { return this.over ? false : (this.over = true); }
  get enough() { return this.begun && this.since >= (this.marked || !this.long ? 14 : 40); } // 自分で「歌いきった」と決めてよい長さか
  // 歌いきりまでの長さ（秒）。終わりがわからない歌は、見当をつける
  get goal() { return this.marked ? (this.end != null ? Math.max(12, this.end - this.hook) : 32) : this.all ? (this.total ? Math.min(330, Math.max(90, this.total * 0.88)) : 210) : this.long ? 60 : 32; }
  // 敵の残りは、歌の進みより先には減らない（0〜1）。先に届いた分はためておき、歌いきったときに、まとめて届く
  least(full) { return Math.ceil(full * 0.05); } // 歌いきるまでは、必ずこれだけ残る。ここまで減ったら「ほどけはじめた」
  floor(hushed) { return this.over ? 0 : this.before ? 0.62 : Math.max(0.05, hushed ? 0 : 0.35, 0.6 * (1 - this.since / this.goal)); }
  cut(hp, d, full, hushed, deep = 0) { const f = Math.min(hp, Math.ceil(full * Math.max(this.over ? 0 : 0.05, this.floor(hushed) - deep))), left = Math.max(f, hp - d, 0); this.held += Math.max(0, left - (hp - d)); return left; }
  // deep = 必殺技は、ふだんの声より深くまで届く
  // 歌いきった、さいごの一声。ここまでの出来が、そのまま力になる
  blow(scores, full) { const d = this.held + (scores.length ? Math.round(full * (0.08 + 0.2 * (scores.reduce((a, x) => a + x, 0) / scores.length))) : 0); this.held = 0; return d; }
}

// バーのある歌: 敵の残りは、歌の進みより先には減らない。先に届いた分はためておき、さいごのフレーズで、まとめて届く
// 届いた力の合計は変えないので、勝ち負けは、ためても、ためなくても同じ
export class Reserve {
  constructor(full, start = full) { Object.assign(this, { full, start, held: 0, open: false }); }
  // u = 歌の進み（0〜1）。戻り値 = いまは、ここまでしか減らない
  floor(u, deep = 0) { return this.open ? 0 : Math.ceil(this.start * Math.max(0.05, 0.6 * (1 - Math.min(1, Math.max(0, u))) - deep)); }
  cut(hp, d, u, deep = 0) { const left = Math.max(Math.min(hp, this.floor(u, deep)), hp - d); this.held += left - (hp - d); return this.open ? Math.max(0, left) : left; }
  // さいごのフレーズ: ためた分を、いっしょに放つ
  release() { const d = this.held; this.held = 0; this.open = true; return d; }
  real(hp) { return Math.max(0, hp - this.held); } // ためた分も引いた、ほんとうの残り。怒り・負け・次への持ち越しは、こちらで決める
}

// ── まねっこ ───────────────────────
// 歌い出しの高さは自由。samples: { t: 秒, p: 音の高さ（無声は NaN）}、notes: { t, len: 拍, p }、sec: 1拍の秒数
export function matchEcho(samples, notes, sec) {
  let best = { score: 0, heard: 0, dir: 0, pass: false, offset: 0 };
  for (let lag = -0.15; lag <= 0.66; lag += 0.05) {
    const got = notes.map((n) => { const a = n.t * sec + lag + Math.min(0.08, n.len * sec * 0.2), b = (n.t + n.len) * sec + lag, v = samples.filter((s) => s.t >= a && s.t < b && Number.isFinite(s.p)).map((s) => s.p); return v.length >= 2 ? mid(v) : NaN; }),
      on = got.map((g, i) => [g, notes[i].p]).filter(([g]) => Number.isFinite(g));
    if (on.length < 3) continue;
    const offset = mid(on.map(([g, p]) => g - p)), score = on.filter(([g, p]) => Math.abs(g - p - offset) <= 1).length / notes.length, heard = on.length / notes.length;
    // 高い・低いの動きが合っているか（同じ高さで声を出すだけでは通らない）
    let move = 0, right = 0;
    for (let i = 1; i < notes.length; i++) { const d = notes[i].p - notes[i - 1].p; if (Math.abs(d) < 2 || !Number.isFinite(got[i]) || !Number.isFinite(got[i - 1])) continue; move++; if (Math.sign(got[i] - got[i - 1]) === Math.sign(d) && Math.abs(got[i] - got[i - 1]) > 0.5) right++; }
    const dir = move ? right / move : 1;
    if (score + dir * 0.2 > best.score + best.dir * 0.2) best = { score, heard, dir, offset, lag, pass: score >= 0.6 && dir >= 0.5 };
  }
  return best;
}

// ── 八つ数えて入る ───────────────────
// 声の立ち上がり（または手）と、入るはずの「いち」との差（秒）。マイクの遅れの分、遅いほうを広く見る
export function entryOf(d) {
  if (d == null) return { ok: false, word: "声が聞こえなかった" };
  if (Math.abs(d) <= 0.16) return { ok: true, word: "ぴったり" };
  if (d >= -0.28 && d <= 0.48) return { ok: true, word: "入れた" };
  return { ok: false, word: d < 0 ? "少し早い" : "少し遅い" };
}

// ── 小さい声 ───────────────────────
// 灯: ふつうに歌った声より小さく、最後まで切らさない。マイクが音量を自動でそろえる機種があるので、幅は甘くとる
export function lampOf(rms, usual, heard) {
  if (!rms.length || !usual) return { ok: false, ratio: null, word: "声が聞こえなかった" };
  const ratio = mid(rms) / usual, long = heard >= 0.5;
  if (!long) return { ok: false, ratio, word: "灯が、とぎれた" };
  return ratio <= 0.8 ? { ok: true, ratio, word: "灯が、ともった" } : { ok: false, ratio, word: "声が大きくて、泡になった" };
}
