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
