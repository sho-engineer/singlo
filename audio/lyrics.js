// 同期歌詞の読み込み: LRC（[mm:ss.xx] 行、<mm:ss.xx> 単語タイミング）と UltraStar 形式（.txt）
const T = /\[(\d+):(\d+(?:\.\d+)?)\]/g;
export function parseLrc(text) {
  const lines = [],
    meta = {};
  let offset = 0;
  for (const raw of String(text).split(/\r?\n/)) {
    const m = /^\[(ar|ti|al|by|offset):(.*)\]$/i.exec(raw.trim());
    if (m) {
      meta[m[1].toLowerCase()] = m[2].trim();
      if (m[1].toLowerCase() === "offset") offset = Number(m[2]) / 1000 || 0;
      continue;
    }
    const stamps = [...raw.matchAll(T)];
    if (!stamps.length) continue;
    const body = raw.replace(T, "");
    const words = [...body.matchAll(/<(\d+):(\d+(?:\.\d+)?)>([^<]*)/g)].map((w) => ({ t: +w[1] * 60 + +w[2] - offset, text: w[3] }));
    const text = body.replace(/<[^>]*>/g, "").trim();
    for (const s of stamps) lines.push({ t: +s[1] * 60 + +s[2] - offset, text, words: words.length ? words : null });
  }
  lines.sort((a, b) => a.t - b.t);
  return { meta, lines: lines.filter((l) => l.text) };
}
// UltraStar: ": 開始 長さ 音高 歌詞"（単位は 1/4 拍）、"- 開始" で改行
export function parseUltraStar(text) {
  const meta = {},
    notes = [],
    lines = [[]];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, "");
    let m;
    if ((m = /^#([A-Z]+):(.*)$/.exec(line))) meta[m[1].toLowerCase()] = m[2].trim();
    else if ((m = /^([:*FRG]) (-?\d+) (\d+) (-?\d+) ?(.*)$/.exec(line))) {
      const n = { beat: +m[2], len: +m[3], p: +m[4] + 60, text: m[5], golden: m[1] === "*" };
      notes.push(n);
      lines.at(-1).push(n);
    } else if (/^- /.test(line)) lines.push([]);
    else if (line === "E") break;
  }
  const bpm = parseFloat(String(meta.bpm || "0").replace(",", ".")) * 4; // UltraStar の BPM は 1/4 拍単位
  const gap = (Number(meta.gap) || 0) / 1000;
  const sec = (b) => gap + (b * 60) / bpm;
  return {
    meta,
    bpm: bpm / 4,
    notes: notes.map((n) => ({ start: sec(n.beat), dur: (n.len * 60) / bpm, p: n.p, text: n.text })),
    lines: lines.filter((l) => l.length).map((l) => ({ t: sec(l[0].beat), text: l.map((n) => n.text).join("").trim() })),
  };
}
