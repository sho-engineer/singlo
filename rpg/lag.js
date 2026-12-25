// 声の遅れ合わせ。ワイヤレスのイヤホンでは、伴奏が遅れて聞こえ、声も遅れて届く（0.2秒ほど）。
// そのまま比べると、正しく歌っても、ひとつ前の音の所で測られて点が下がる。
// 歌った声の動きとメロディを重ねて、いちばん合う遅れを探し、時刻だけを直す。音の高さは直さない。
// 見つけた遅れは、この画面を開いている間、次の歌にも使う（端末にも、外にも残さない）
export const known = { slip: 0 };
const STEP = 0.05, FROM = -0.1, TO = 0.45, NEED = 60, KEEP = 700;
export class Lag {
  // bps = 1秒の拍数、key = キー
  constructor(song, bps, key = 0) { this.song = song; this.bps = bps; this.key = key; this.raw = []; this.slip = known.slip; this.at = 0; }
  // at = 遅れを直す前の拍、p = 声の高さ（声がなければ NaN）
  add(at, p) { if (!Number.isFinite(p)) return; this.raw.push([at, p - this.key]); if (this.raw.length > KEEP) this.raw.shift(); }
  // その遅れだったとしたときの、合っている割合（音符の中で声が出ていた所だけを数える）
  fit(slip) {
    const { notes } = this.song, d = slip * this.bps, seen = new Set(), high = new Set(); let k = 0, all = 0, ok = 0;
    for (const [at, p] of this.raw) {
      const t = at - d; while (k > 0 && t < notes[k].t) k--; while (k < notes.length - 1 && t >= notes[k].t + notes[k].len) k++;
      const n = notes[k]; if (t < n.t || t >= n.t + n.len) continue;
      let e = p - n.p; if (Math.abs(e) > 6.5) e -= 12 * Math.round(e / 12);
      all++; seen.add(n); high.add(n.p); if (Math.abs(e) <= 0.6) ok++;
    }
    return { all, notes: seen.size, high: high.size, rate: all ? ok / all : 0 };
  }
  // 遅れを見直す。変わったら true。はっきり合う所が見つからないとき（ちがう歌・一本調子・でたらめ）は、動かさない
  update() {
    const now = this.fit(this.slip); if (now.all < NEED || now.notes < 5 || now.high < 3) return false;
    const list = []; for (let s = FROM; s <= TO + 1e-6; s += STEP) list.push([Math.round(s * 100) / 100, this.fit(s).rate]);
    const top = Math.max(...list.map((x) => x[1])); if (top < 0.55 || top - now.rate < 0.1) return false;
    const flat = list.filter((x) => x[1] >= top - 0.03).map((x) => x[0]), to = flat.reduce((a, b) => (Math.abs(b - this.slip) < Math.abs(a - this.slip) ? b : a));
    // ひとつの遅れだけが合うこと。離れた遅れでも同じくらい合うなら、くりかえしの多い歌なので、決めない
    if (flat.at(-1) - flat[0] > 0.2 || Math.abs(to - this.slip) < STEP / 2) return false;
    this.slip = known.slip = to; return true;
  }
}
