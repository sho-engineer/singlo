// 耳: マイクの声の高さを、いつも同じきざみで測る。
// 画面の描き直しが遅い端末では、測る回数まで減って、同じ歌でも点が下がっていた。
// 音を0.7秒ほどためておき、読むたびに、前に読んだ所から順に調べる。測る細かさは、端末の速さで変わらない。
import { yin } from "../sound.js";
const WIN = 2048, KEEP = 32768;
export class Ear {
  constructor(ctx, stream, { gate, hop = 0.04 } = {}) {
    this.ctx = ctx; this.gate = gate; this.hop = hop; this.next = null; this.buf = new Float32Array(KEEP);
    this.an = ctx.createAnalyser(); this.an.fftSize = KEEP;
    this.src = ctx.createMediaStreamSource(stream); this.src.connect(this.an); // つかんでおく（離すと、ブラウザに片づけられることがある）
  }
  // たまっている分は読まずに、いまから測りはじめる
  skip() { this.next = null; }
  // [{ t: 測った音の真ん中の時刻（ctxの秒）, back: 窓の終わりが、いまから何秒前か, pitch, rms: 小さすぎる音は0, loud: 実際の大きさ }]
  read() {
    const { ctx, buf, hop } = this, sr = ctx.sampleRate, now = ctx.currentTime, most = (KEEP - WIN) / sr - 0.02, out = [];
    this.an.getFloatTimeDomainData(buf);
    this.next ??= now;
    while (now - this.next > most) this.next += hop; // 長く止まっていた分は、あきらめる
    for (; this.next <= now + 1e-6; this.next += hop) {
      const back = Math.max(0, now - this.next), end = KEEP - Math.round(back * sr), w = buf.subarray(end - WIN, end), x = yin(w, sr, this.gate);
      out.push({ t: this.next - WIN / 2 / sr, back, pitch: Number.isFinite(x.pitch) ? x.pitch : NaN, rms: x.rms || 0, loud: Math.sqrt(w.reduce((s, v) => s + v * v, 0) / WIN) });
    }
    return out;
  }
}
