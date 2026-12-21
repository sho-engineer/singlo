// 標準 MIDI ファイル（形式 0/1）を読み、音符（秒・MIDI 番号）とテンポに変換する
export function parseMidi(bytes) {
  const d = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let o = 0;
  const str = (n) => String.fromCharCode(...d.subarray(o, (o += n)));
  const u32 = () => ((d[o++] << 24) | (d[o++] << 16) | (d[o++] << 8) | d[o++]) >>> 0;
  const u16 = () => (d[o++] << 8) | d[o++];
  const vlq = () => {
    let v = 0,
      b;
    do {
      b = d[o++];
      v = (v << 7) | (b & 0x7f);
    } while (b & 0x80 && o < d.length);
    return v;
  };
  if (str(4) !== "MThd") throw Error("MIDI ファイルではありません");
  const hl = u32(),
    format = u16(),
    count = u16(),
    division = u16();
  o = 8 + hl;
  if (division & 0x8000) throw Error("SMPTE 形式の MIDI には未対応です");
  const tempos = [{ tick: 0, us: 500000 }],
    raw = [],
    names = [];
  for (let tr = 0; tr < count && o < d.length; tr++) {
    if (str(4) !== "MTrk") throw Error("トラックが壊れています");
    const end = u32() + o;
    let tick = 0,
      status = 0;
    const open = new Map();
    while (o < end) {
      tick += vlq();
      let s = d[o];
      if (s & 0x80) o++;
      else s = status;
      if (s === 0xff) {
        const type = d[o++],
          len = vlq(),
          at = o;
        o += len;
        if (type === 0x51) tempos.push({ tick, us: (d[at] << 16) | (d[at + 1] << 8) | d[at + 2] });
        if (type === 0x03) names[tr] = new TextDecoder().decode(d.subarray(at, at + len));
        continue;
      }
      if (s === 0xf0 || s === 0xf7) {
        o += vlq();
        continue;
      }
      status = s;
      const kind = s & 0xf0,
        ch = s & 0x0f;
      const a = d[o++],
        b = kind === 0xc0 || kind === 0xd0 ? 0 : d[o++];
      if (kind === 0x90 && b > 0) open.set(ch * 128 + a, { tick, v: b });
      else if (kind === 0x80 || (kind === 0x90 && b === 0)) {
        const st = open.get(ch * 128 + a);
        if (st) {
          raw.push({ track: tr, ch, p: a, from: st.tick, to: tick, v: st.v });
          open.delete(ch * 128 + a);
        }
      }
    }
    o = end;
  }
  tempos.sort((a, b) => a.tick - b.tick);
  const sec = (tick) => {
    let t = 0,
      last = 0,
      us = 500000;
    for (const x of tempos) {
      if (x.tick > tick) break;
      t += ((x.tick - last) * us) / division / 1e6;
      last = x.tick;
      us = x.us;
    }
    return t + ((tick - last) * us) / division / 1e6;
  };
  const notes = raw.map((n) => ({ track: n.track, ch: n.ch, p: n.p, start: sec(n.from), dur: sec(n.to) - sec(n.from), v: n.v })).sort((a, b) => a.start - b.start);
  return { format, division, bpm: Math.round((60e6 / (tempos.find((x) => x.tick > 0 || tempos.length === 1) || tempos.at(-1)).us) * 100) / 100, tempos, notes, names };
}
// 旋律パート: チャンネル10（打楽器）を除き、音の数が多く平均音高が高いトラックを選んで単音化する
export function melodyOf(midi, track = null) {
  const pool = midi.notes.filter((n) => n.ch !== 9);
  const byTrack = new Map();
  pool.forEach((n) => byTrack.set(n.track, [...(byTrack.get(n.track) || []), n]));
  let pick = track;
  if (pick == null) {
    let best = -Infinity;
    for (const [t, ns] of byTrack) {
      const s = ns.length * 0.5 + ns.reduce((a, n) => a + n.p, 0) / ns.length;
      if (s > best) [best, pick] = [s, t];
    }
  }
  const ns = (byTrack.get(pick) || []).slice().sort((a, b) => a.start - b.start || b.p - a.p);
  const out = [];
  for (const n of ns) {
    const last = out.at(-1);
    if (last && n.start < last.start + 0.01) continue; // 和音は一番上の音
    if (last && last.start + last.dur > n.start) last.dur = Math.max(0.05, n.start - last.start);
    out.push({ start: n.start, dur: n.dur, p: n.p });
  }
  return out;
}
// テスト・書き出し用: 音符から形式 0 の MIDI を作る
export function writeMidi(notes, bpm = 120, division = 480) {
  const ev = [];
  const tick = (s) => Math.round(((s * bpm) / 60) * division);
  notes.forEach((n) => {
    ev.push([tick(n.start), 0x90, n.p, 100]);
    ev.push([tick(n.start + n.dur), 0x80, n.p, 0]);
  });
  ev.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const vlq = (v) => {
    const b = [v & 0x7f];
    while ((v >>= 7)) b.unshift((v & 0x7f) | 0x80);
    return b;
  };
  const us = Math.round(60e6 / bpm);
  let last = 0;
  const body = [0, 0xff, 0x51, 3, us >> 16, (us >> 8) & 255, us & 255];
  ev.forEach(([t, s, p, v]) => {
    body.push(...vlq(t - last), s, p, v);
    last = t;
  });
  body.push(0, 0xff, 0x2f, 0);
  const len = body.length;
  return new Uint8Array([77, 84, 104, 100, 0, 0, 0, 6, 0, 0, 0, 1, division >> 8, division & 255, 77, 84, 114, 107, len >>> 24, (len >> 16) & 255, (len >> 8) & 255, len & 255, ...body]);
}
