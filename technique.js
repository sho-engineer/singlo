// 歌唱テクニックの検出と加点
// samples: 時刻順の { t: 秒, p: 音の高さ（半音単位。内蔵曲は目標音からのずれ、YouTubeは絶対音高）, rms? }
// 無声は p = NaN。返り値の events は { type, t, dur? }。
const median = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
};
export const NAMES = {
  vibrato: "ビブラート",
  shakuri: "しゃくり",
  kobushi: "こぶし",
  fall: "フォール",
};

// 有声の連続区間に分ける
function runs(samples) {
  const out = [];
  let cur = null,
    prev = null;
  for (const s of samples) {
    if (!Number.isFinite(s.p)) {
      cur = null;
      prev = s;
      continue;
    }
    if (!cur || (prev && s.t - prev.t > 0.15)) out.push((cur = []));
    cur.push(s);
    prev = s;
  }
  return out.filter((r) => r.length >= 4);
}

function vibratoIn(run) {
  // 0.6秒の窓を0.1秒ずつずらし、傾きを除いた揺れの周期と幅を調べる
  const found = [];
  let i = 0;
  while (i < run.length) {
    const t0 = run[i].t;
    let j = i;
    while (j < run.length && run[j].t - t0 < 0.6) j++;
    if (j - i < 8 || run[j - 1].t - t0 < 0.5) break;
    const w = run.slice(i, j),
      n = w.length,
      mt = w.reduce((s, x) => s + x.t, 0) / n,
      mp = w.reduce((s, x) => s + x.p, 0) / n;
    let num = 0,
      den = 0;
    for (const x of w) {
      num += (x.t - mt) * (x.p - mp);
      den += (x.t - mt) ** 2;
    }
    const slope = num / (den || 1),
      d = w.map((x) => x.p - mp - slope * (x.t - mt));
    // 揺れの幅の2割より小さい動きは数えない（細かな声の震えと1回のこぶしを、ビブラートと間違えないため）
    const span = Math.max(...d) - Math.min(...d);
    let cross = 0,
      side = 0;
    for (const v of d) {
      if (Math.abs(v) < span * 0.2) continue;
      if (side && Math.sign(v) !== side) cross++;
      side = Math.sign(v);
    }
    const dur = w[n - 1].t - w[0].t,
      rate = cross / 2 / dur,
      depth = span * 100;
    if (rate >= 4 && rate <= 8.5 && depth >= 30 && depth <= 260)
      found.push({ t: w[0].t, end: w[n - 1].t, rate, depth });
    const step = run.findIndex((x, k) => k > i && x.t - t0 >= 0.1);
    i = step < 0 ? run.length : step;
  }
  // 重なる窓をまとめる
  const merged = [];
  for (const f of found) {
    const last = merged.at(-1);
    if (last && f.t <= last.end) {
      last.end = Math.max(last.end, f.end);
      last.rates.push(f.rate);
      last.depths.push(f.depth);
    } else merged.push({ t: f.t, end: f.end, rates: [f.rate], depths: [f.depth] });
  }
  return merged
    .filter((m) => m.end - m.t >= 0.5)
    .map((m) => ({
      type: "vibrato",
      t: m.t,
      dur: m.end - m.t,
      rate: median(m.rates),
      depth: median(m.depths),
    }));
}

// q（内蔵曲の目標音）がある場合、目標が変わる場所はメロディの動きなのでこぶし・フォールにしない
const same = (arr) => arr.every((x) => x.q === undefined || x.q === arr[0].q);
export function detect(samples) {
  const events = [];
  for (const run of runs(samples)) {
    const vib = vibratoIn(run);
    events.push(...vib);
    const inVib = (t) => vib.some((v) => t >= v.t - 0.05 && t <= v.t + v.dur + 0.05);
    // しゃくり: 低めから0.08〜0.35秒かけてなめらかに上がり、その高さで0.2秒以上安定
    for (let i = 0; i < run.length; i++) {
      const s = run[i];
      let j = i + 1;
      while (j < run.length && run[j].t - s.t <= 0.35 && run[j].p > run[j - 1].p - 0.1) j++;
      const top = run[j - 1];
      if (j - i < 3 || top.t - s.t < 0.08) continue;
      const rise = top.p - s.p;
      if (rise < 0.5 || rise > 3) continue;
      // 一気に跳ぶ音程の段差は除き、上がり始めから少しずつ上がるものだけ
      let maxStep = 0;
      for (let k = i + 1; k < j; k++) maxStep = Math.max(maxStep, run[k].p - run[k - 1].p);
      if (maxStep > rise * 0.6 || run[i + 1].p - s.p < 0.1) continue;
      const hold = run.filter((x) => x.t > top.t && x.t <= top.t + 0.25);
      if (hold.length < 3 || hold.some((x) => Math.abs(x.p - top.p) > 0.35)) continue;
      const start = i === 0 || s.t - run[i - 1].t > 0.15 || Math.abs(run[i - 1].p - s.p) > 0.8;
      if (!start && !(i > 0 && run[i - 1].p >= s.p)) continue;
      if (inVib(s.t)) continue;
      events.push({ type: "shakuri", t: s.t });
      i = j + hold.length;
    }
    // こぶし: 0.3秒以内に0.6半音以上持ち上げて元の高さへ戻る（ビブラート中は除く）
    for (let i = 2; i < run.length - 2; i++) {
      const s = run[i];
      if (inVib(s.t)) continue;
      const before = run.filter((x) => x.t < s.t && x.t >= s.t - 0.25),
        after = run.filter((x) => x.t > s.t && x.t <= s.t + 0.25);
      if (before.length < 2 || after.length < 2 || !same([...before, s, ...after])) continue;
      const lv = median(before.map((x) => x.p)),
        la = median(after.map((x) => x.p));
      const peak = s.p >= Math.max(run[i - 1].p, run[i + 1].p);
      if (peak && s.p - lv >= 0.6 && s.p - la >= 0.6 && Math.abs(lv - la) < 0.4 && s.p - lv < 2.5) {
        events.push({ type: "kobushi", t: s.t });
        i += 4;
      }
    }
    // フォール: 区間の終わり0.3秒で1半音以上下がって途切れる
    const tail = run.filter((x) => x.t >= run.at(-1).t - 0.3),
      body = run.filter((x) => x.t < run.at(-1).t - 0.3 && x.t >= run.at(-1).t - 0.7);
    if (tail.length >= 3 && body.length >= 3 && same([...body, ...tail])) {
      const level = median(body.map((x) => x.p)),
        drop = level - run.at(-1).p;
      const falling = tail.every((x, k) => k === 0 || x.p <= tail[k - 1].p + 0.15);
      if (drop >= 1 && drop <= 7 && falling) events.push({ type: "fall", t: tail[0].t });
    }
  }
  return events.sort((a, b) => a.t - b.t);
}

// 加点（最大5点）と集計
export function bonus(events, voicedSec) {
  const n = (type) => events.filter((e) => e.type === type).length;
  const vibSec = events.filter((e) => e.type === "vibrato").reduce((s, e) => s + e.dur, 0);
  const vib = events.filter((e) => e.type === "vibrato");
  const items = [
    ["vibrato", Math.min(2, vibSec * 0.35)],
    ["shakuri", Math.min(1, n("shakuri") * 0.08)],
    ["kobushi", Math.min(1.2, n("kobushi") * 0.15)],
    ["fall", Math.min(0.8, n("fall") * 0.15)],
  ];
  const total = Math.min(5, items.reduce((s, [, v]) => s + v, 0));
  const avgRate = vib.length ? vib.reduce((s, e) => s + e.rate, 0) / vib.length : 0,
    avgDepth = vib.length ? vib.reduce((s, e) => s + e.depth, 0) / vib.length : 0;
  return {
    total,
    items: Object.fromEntries(items),
    counts: { shakuri: n("shakuri"), kobushi: n("kobushi"), fall: n("fall"), vibrato: vib.length },
    vibSec,
    vibRatio: voicedSec ? vibSec / voicedSec : 0,
    vibType: !vib.length
      ? "なし"
      : (avgDepth >= 90 ? "深め" : avgDepth >= 50 ? "標準" : "浅め") +
        "・" +
        (avgRate >= 6.5 ? "速め" : avgRate >= 5 ? "標準" : "ゆっくり"),
  };
}
