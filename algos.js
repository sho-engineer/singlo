// 採点アルゴリズムの版。点数は端末で実際の音声を解析して出し、サーバーは同じ版の配点で検算する。
// 版を変えたら新しい番号を足す（古い版の点数とは比べない）。ランキング・対戦は同じ版どうしだけで競う。
export const ALGOS = {
  "1.0": {
    label: "精密採点 1.0（お手本メロディとの比較）",
    items: ["pitch", "rhythm", "stability", "dynamics", "longtone", "ending"],
    max: [40, 15, 15, 15, 10, 5],
    bonusMax: 5,
  },
  "1.1": {
    label: "精密採点 1.1（1.0 ＋ 無音・雑音・伴奏の回り込み・マイク遅延の考慮、測定不能項目の明示）",
    items: ["pitch", "rhythm", "stability", "dynamics", "longtone", "ending"],
    max: [40, 15, 15, 15, 10, 5],
    bonusMax: 5,
  },
  "free-1.0": {
    label: "簡易採点 1.0（お手本なし・YouTube）",
    items: ["accuracy", "stability", "sustain", "dynamics", "voicing"],
    max: [40, 20, 15, 15, 10],
    bonusMax: 5,
  },
};
export const CURRENT = "1.1";
export const ITEM_NAMES = {
  pitch: "音程",
  rhythm: "リズム",
  stability: "安定性",
  dynamics: "抑揚",
  longtone: "ロングトーン",
  ending: "語尾",
  accuracy: "音程の正確さ",
  sustain: "ロングトーン",
  voicing: "発声",
};

// サーバー側の検算: 各項目が配点内で、合計が項目の和（＋加点）と一致し、歌った時間が足りているか
export function verify(algo, s, song) {
  const a = ALGOS[algo];
  if (!a) return "unknown algorithm";
  if (!Array.isArray(s.items) || s.items.length !== a.items.length)
    return "item count";
  for (let i = 0; i < a.items.length; i++) {
    const v = s.items[i];
    // 測定できなかった項目は null（点数に入れない）
    if (v !== null && !(Number.isFinite(v) && v >= 0 && v <= a.max[i] + 1e-6))
      return "item range " + a.items[i];
  }
  const bonus = Number(s.bonus) || 0;
  if (!(bonus >= 0 && bonus <= a.bonusMax + 1e-6)) return "bonus range";
  const base = s.items.reduce((t, v) => t + (v || 0), 0);
  if (Math.abs(Math.min(100, base + bonus) - s.total) > 0.02) return "total mismatch";
  if (!(s.duration > 0) || !(s.voiced >= 0) || s.voiced > s.duration + 1)
    return "duration";
  if (s.voiced < 3) return "too little voice";
  if (song && s.mode !== "practice" && s.duration < song.seconds * 0.6)
    return "too short for a full song";
  return null;
}
