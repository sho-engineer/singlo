// 声を貸す。マイクの音は、この端末の中で大きさと高さを見るだけで、録音も保存も送信もしない
export function voiced(buf, rate) {
  let e = 0, mean = 0; for (const v of buf) mean += v; mean /= buf.length; for (const v of buf) e += (v - mean) ** 2; const rms = Math.sqrt(e / buf.length); if (rms < .006) return { rms, pitch: 0, clear: 0 };
  let best = 0, at = 0, prev = 1, falling = true; const lo = Math.floor(rate / 900), hi = Math.min(buf.length >> 1, Math.floor(rate / 70)), n = buf.length - hi;
  for (let lag = lo; lag <= hi; lag++) { let a = 0, b = 0, c = 0; for (let i = 0; i < n; i += 2) { const x = buf[i] - mean, y = buf[i + lag] - mean; a += x * y; b += x * x; c += y * y; } const r = a / Math.sqrt(b * c || 1); if (falling && r > prev) falling = false; if (!falling && r > best) { best = r; at = lag; } prev = r; }
  return { rms, pitch: at ? rate / at : 0, clear: best };
}
export class Voice {
  constructor(on) { this.on = on; }
  async start() {
    this.stop(); const id = (this.id = (this.id || 0) + 1);
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
    const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    if (id !== this.id) { s.getTracks().forEach((t) => t.stop()); return false; } // 待つあいだに中断された
    this.stream = s; const C = window.AudioContext || window.webkitAudioContext; this.ac = new C(); await this.ac.resume?.(); if (id !== this.id) return false;
    const an = this.ac.createAnalyser(); an.fftSize = 2048; this.ac.createMediaStreamSource(s).connect(an); const b = new Float32Array(an.fftSize); let last = performance.now(), quiet = .004;
    s.getTracks().forEach((t) => (t.onended = () => this.on({ ended: true })));
    this.timer = setInterval(() => { const now = performance.now(), real = (now - last) / 1000, dt = Math.min(.12, real); last = now; an.getFloatTimeDomainData(b); const v = voiced(b, this.ac.sampleRate); const on = v.clear > .55 && v.rms > Math.max(.008, quiet * 1.8); if (!on) quiet += (Math.min(.03, v.rms) - quiet) * .06; this.on({ dt, real, on, level: Math.min(1, v.rms * 7) }); }, 45);
    return true;
  }
  stop() { this.id = (this.id || 0) + 1; clearInterval(this.timer); this.stream?.getTracks().forEach((t) => { t.onended = null; t.stop(); }); this.stream = null; if (this.ac && this.ac.state !== "closed") this.ac.close(); this.ac = null; }
  get live() { return !!this.stream; }
}
