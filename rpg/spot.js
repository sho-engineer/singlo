// サビの場所: 自分の印 → みんなの印 → 動画の長さからの見当、の順にさがす。「歌う」を押せば、サビの少し前から始まる
export const LEAD = 12; // 場所がはっきりしているとき、サビの何秒前から流すか
// 長さ（秒）からの見当。ふつうの1曲なら、4分の1の少し手前で、はじめのサビに入ることが多い
export function guessAt(length) {
  if (!(length > 0) || length > 480) return 60;
  if (length < 110) return Math.round(length * 0.57); // 短く切った版
  if (length < 180) return Math.round(length * 0.3);
  return Math.round(Math.min(90, Math.max(35, length * 0.235)));
}
// hook = 自分で押した印、near = 前に歌ったとき、声の高まりから見つけた所、shared = みんなの印 { at, n }
// 戻り値: at = サビの始まり、sure = はっきりしているか、lead = 何秒前から流すか、late = 見当を何秒すぎたら、押されなくてもサビに入ったことにするか
export function spotOf({ hook, near } = {}, shared, length) {
  if (hook != null) return { at: hook, sure: true, lead: LEAD, late: 0 };
  if (shared?.n >= 3) return { at: shared.at, sure: true, lead: LEAD, late: 0 };
  const at = shared?.at ?? near;
  return at != null ? { at, sure: false, lead: 15, late: 4 } : { at: guessAt(length), sure: false, lead: 25, late: 22 };
}
// 押した秒を、サビの始まりとして受けとってよいか（はじめすぎ・終わりすぎは、押しまちがい）
export const fair = (at, length) => at >= 5 && (!(length > 0) || at <= length * 0.8);

// 声の高まり: サビでは、声がそれまででいちばん高いところへ上がる。印のない歌では、これでもサビの入りを見つける（舞台の色と、歌の力だけに使う。点数には入れない）
const at = (a, q) => a[Math.min(a.length - 1, Math.floor(a.length * q))];
export class Rise {
  constructor(step) { this.step = step; this.p = []; }
  // 1こまずつ足す。pitch = 声の高さ（声のない所は NaN）。高まったと分かったら true
  add(pitch) {
    this.p.push(pitch);
    const n = (sec) => Math.round(sec / this.step), now = this.p.slice(-n(3)).filter(Number.isFinite), past = this.p.slice(-n(30), -n(3)).filter(Number.isFinite);
    if (now.length < n(1.6) || past.length < n(5)) return false;
    now.sort((a, b) => a - b); past.sort((a, b) => a - b);
    return at(now, 0.5) - at(past, 0.5) >= 2.5 && at(now, 0.8) >= at(past, 0.95) + 0.8;
  }
}

// みんなの印（動画ごと）。送るのは、動画の番号と秒だけ
const ask = (url, opt) => fetch(url, { signal: AbortSignal.timeout?.(5000), ...opt });
export const sharedSpot = (video) => ask("/api/spot?v=" + video).then((r) => (r.ok ? r.json() : null)).then((x) => (x?.n ? x : null)).catch(() => null);
export const shareSpot = (video, at) => ask("/api/spot", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ v: video, at }), keepalive: true }).catch(() => {});
