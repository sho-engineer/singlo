export const hz = (p) => 440 * 2 ** ((p - 69) / 12);
export function yin(a, sr, gate = 0.009) {
  let n = a.length / 2,
    d = new Float32Array(n),
    sum = 0,
    rms = Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
  if (rms < gate) return {};
  for (let k = 1; k < Math.min(n, sr / 65); k++) {
    let v = 0;
    for (let j = 0; j < n; j += 2) v += (a[j] - a[j + k]) ** 2;
    sum += v;
    d[k] = (v * k) / (sum || 1);
    if (k > sr / 1100 && d[k - 1] < 0.14 && d[k] >= d[k - 1] && sum > 0) {
      let x =
        k -
        1 +
        (0.5 * (d[k - 2] - d[k])) / (d[k - 2] - 2 * d[k - 1] + d[k] || 1);
      return { pitch: 69 + 12 * Math.log2(sr / x / 440), rms };
    }
  }
  return {};
}
export function score(frames, song) {
  let valid = frames.filter((f) => isFinite(f.e)),
    avg = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1),
    dev = (a) => {
      let m = avg(a);
      return Math.sqrt(avg(a.map((x) => (x - m) ** 2)));
    },
    unit = (x) => Math.max(0, Math.min(1, x));
  let hit = (f) => unit(1 - Math.abs(f.e) / 180);
  let group = song.notes.map((n) => valid.filter((f) => f.n === n));
  let parts = song.lines.map((_, i) =>
    avg(frames.filter((f) => f.n.i === i).map((f) => (isFinite(f.e) ? hit(f) : 0))),
  );
  const attempted = song.lines.map((_, i) => frames.some((f) => f.n.i === i));
  let c = valid.length / (frames.length || 1),
    err = valid.map((f) => Math.abs(f.e)),
    levels = valid.map((f) => f.rms);
  let active = group.filter((a) => a.length),
    long = active.filter((a) => a[0].n.len >= 2);
  let sustain = (a) => unit((a.at(-1).t - a[0].t + 0.05) / a[0].n.len);
  let metrics = [
    avg(valid.map(hit)),
    avg(active.map((a) => unit(1 - (a[0].t - a[0].n.t) / 0.5))),
    avg(active.map((a) => unit(1 - dev(a.map((f) => f.e)) / 90))),
    unit((dev(levels) / (avg(levels) || 1)) * 3),
    avg(long.map((a) => sustain(a) * avg(a.map(hit)))),
    avg(active.map((a) => hit(a.at(-1)) * sustain(a))),
  ];
  let values = metrics.map((v, i) => v * c * [40, 15, 15, 15, 10, 5][i]);
  return {
    version: "1.0",
    values,
    total: values.reduce((s, x) => s + x, 0),
    parts,
    coverage: c,
    mean: avg(err),
    max: Math.max(0, ...err),
    accuracy: avg(valid.map((f) => +(Math.abs(f.e) <= 50))),
    weak: Math.max(
      0,
      parts.findIndex(
        (v, i) =>
          attempted[i] &&
          v === Math.min(...parts.filter((_, j) => attempted[j])),
      ),
    ),
  };
}
export function arrange(ctx, s, b, key, speed, back, guide) {
  let sec = 60 / s.bpm / speed,
    start = ctx.currentTime - b * sec,
    master = ctx.createGain(),
    mel = ctx.createGain(),
    mix = ctx.createGain();
  master.gain.value = back;
  mel.gain.value = guide;
  master.connect(mix);
  mel.connect(mix);
  mix.connect(ctx.destination);
  function tone(t, p, len, vol, type = "sine", bus = master, kick = false) {
    if (t + len <= b) return;
    let at = start + Math.max(t, b) * sec,
      end = start + (t + len) * sec,
      o = ctx.createOscillator(),
      g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz(p + key);
    if (kick) {
      o.frequency.setValueAtTime(145, at);
      o.frequency.exponentialRampToValueAtTime(43, end);
    }
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(vol, Math.min(end, at + 0.018));
    g.gain.exponentialRampToValueAtTime(0.0001, end + 0.01);
    o.connect(g).connect(bus);
    o.start(at);
    o.stop(end + 0.02);
  }
  // 取り込んだ伴奏音源があれば、合成の伴奏の代わりにそれを鳴らす（速さは再生速度で変える。キー変更は不可）
  let source = null;
  if (s.buffer) {
    source = ctx.createBufferSource();
    source.buffer = s.buffer;
    source.playbackRate.value = speed;
    source.connect(master);
    const from = ((b - 4) * 60) / s.bpm + (s.offset || 0);
    source.start(ctx.currentTime + Math.max(0, -from / speed), Math.max(0, from));
  }
  // ハモリ練習では主旋律を伴奏側で鳴らす
  (s.lead || []).forEach((n) => tone(n.t, n.p, n.len * 0.94, 0.16, "sine"));
  for (let i = Math.floor(b / 4); !s.buffer && i < s.end / 4; i++) {
    if (s.chords) {
      for (let j = 0; j < 2; j++) {
        const t = i * 4 + 2 * j,
          name = s.chords[i * 2 + j];
        const chord = {
          C: [48, 52, 55],
          G: [43, 50, 59],
          F: [41, 48, 57],
          A: [45, 52, 57],
        }[name];
        tone(t, chord[0], 2, 0.15);
        chord.forEach((p, k) =>
          tone(t + k * 0.045, p + 12, 1.85, 0.055, "triangle"),
        );
        tone(t + 1, chord[1] + 12, 0.92, 0.075);
      }
      continue;
    }
    let t = i * 4,
      r = [0, -3, -7, -5][(i + s.id) % 4],
      root = s.base + r,
      ch = [root, root + (r === -3 ? 3 : 4), root + 7, root + 12];
    ch.slice(0, 3).forEach((p) => tone(t, p - 12, 4, 0.065, "triangle"));
    for (let j = 0; j < 8; j++) {
      tone(t + j / 2, ch[[0, 2, 1, 2, 3, 2, 1, 2][j]], 1, 0.052, "sine");
      if (j % 4 === 0) {
        tone(t + j / 2, root - 24, 2, 0.17);
        tone(t + j / 2, 40, 0.36, 0.16, "sine", master, true);
      }
      if (j % 2 && s.bpm > 95) tone(t + j / 2, 104, 0.09, 0.012, "square");
    }
  }
  s.notes.forEach((n) =>
    tone(n.t, n.p, s.chords ? n.len * 0.94 : n.len, 0.22, "triangle", mel),
  );
  return {
    master,
    mel,
    mix,
    beat: () => (ctx.currentTime - start) / sec,
    stop: () => {
      try {
        source?.stop();
      } catch {}
      mix.disconnect();
    },
  };
}
