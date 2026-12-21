// 採点 v1.1: v1.0 と同じ6項目の計算に「測定条件のチェック」を加えたもの。
// ・無音: 声がほとんど入っていなければ全項目「測定不能」
// ・環境ノイズ: 休符中の音量と歌声の差（SNR）が 10dB 未満なら「抑揚」は測定不能
// ・伴奏の回り込み: 休符中に音程のある音が続く／ガイド音とずれが機械的に小さすぎる → 参考記録（ランキング対象外）
// ・マイク遅延: 端末ごとに測った遅延ぶん、歌声の時刻を前にずらして音符と照らし合わせる（Player 側で適用）
// ・対象なし: のばす音を歌っていない曲は「ロングトーン」を測定不能にする
import { score } from "../sound.js";
import { median, quantile } from "./dsp.js";
export const VERSION = "1.1";
export const ITEMS = ["音程", "リズム", "安定性", "抑揚", "ロングトーン", "語尾の精度"];

export function conditions(frames, rests = [], { guide = 0 } = {}) {
  const voiced = frames.filter((f) => Number.isFinite(f.e)),
    coverage = voiced.length / (frames.length || 1);
  const restLevel = quantile(rests.map((r) => r.rms || 0), 0.5) || 0,
    voiceLevel = quantile(voiced.map((f) => f.rms || 0), 0.5) || 0;
  const snr = restLevel > 0 && voiceLevel > 0 ? 20 * Math.log10(voiceLevel / restLevel) : voiceLevel > 0 ? 60 : 0;
  const restPitched = rests.length >= 20 ? rests.filter((r) => r.voiced).length / rests.length : 0;
  const errs = voiced.map((f) => Math.abs(f.e));
  const tooExact = guide > 0 && voiced.length > 60 && median(errs) < 6 && quantile(errs, 0.9) < 15;
  const bleed = (restPitched > 0.5 && snr < 6) || tooExact;
  return {
    coverage,
    snr: Math.round(snr * 10) / 10,
    restPitched: Math.round(restPitched * 100) / 100,
    silence: coverage < 0.05,
    noisy: snr < 10,
    bleed,
    bleedReason: bleed ? (tooExact ? "ガイド音と完全に一致しすぎています（スピーカーの音を拾っている可能性）" : "休符中も音程のある音が入っています（伴奏の回り込み）") : null,
  };
}

export function scoreV11(frames, song, { rests = [], guide = 0, latencyMs = 0 } = {}) {
  const base = score(frames, song),
    q = conditions(frames, rests, { guide }),
    values = base.values.slice(),
    reasons = {};
  if (q.silence) values.forEach((_, i) => ((values[i] = null), (reasons[i] = "無音（声がほとんど入っていません）")));
  else {
    if (q.noisy) {
      values[3] = null;
      reasons[3] = `環境ノイズが大きく声との差が ${q.snr}dB（10dB 未満）`;
    }
    const longSung = song.notes.some((n) => n.len >= 2 && frames.some((f) => f.n === n && Number.isFinite(f.e)));
    if (!longSung) {
      values[4] = null;
      reasons[4] = "のばす音（2拍以上）を歌った区間がありません";
    }
  }
  const sum = values.reduce((s, v) => s + (v ?? 0), 0);
  return {
    ...base,
    version: VERSION,
    values,
    total: sum,
    reasons,
    quality: { ...q, latencyMs },
    // 測れない項目がある・回り込みが疑われる記録は「参考記録」としてランキングに出さない
    reference: q.silence || q.bleed || values.some((v) => v == null),
  };
}

// マイク遅延の推定: クリックに合わせた声（または手拍子）の立ち上がり時刻と、クリックの時刻の差の中央値
export function estimateLatency(onsets, clicks, window = 0.35) {
  const diffs = [];
  for (const c of clicks) {
    const o = onsets.find((t) => t >= c - 0.1 && t <= c + window);
    if (o != null) diffs.push(o - c);
  }
  if (diffs.length < Math.min(4, clicks.length)) return { ms: null, matched: diffs.length, reason: "クリックに合った音が少なすぎます" };
  const m = median(diffs),
    spread = quantile(diffs.map((d) => Math.abs(d - m)), 0.5);
  return { ms: Math.round(m * 1000), jitterMs: Math.round(spread * 1000), matched: diffs.length };
}
// 音量の立ち上がり検出（10ms 窓の RMS が直前の平均の3倍を超えた点）
export function onsets(samples, sampleRate, { gap = 0.15 } = {}) {
  const hop = Math.round(sampleRate * 0.005),
    out = [];
  let avg = 0,
    last = -1;
  for (let at = 0; at + hop <= samples.length; at += hop) {
    let s = 0;
    for (let i = at; i < at + hop; i++) s += samples[i] * samples[i];
    const r = Math.sqrt(s / hop),
      t = at / sampleRate;
    if (r > 0.02 && r > avg * 3 && t - last > gap) {
      out.push(t);
      last = t;
    }
    avg = avg * 0.9 + r * 0.1;
  }
  return out;
}
