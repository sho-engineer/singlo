// 重い音声処理を画面と別のスレッドで動かす（進捗を送り、キャンセル時は親が terminate する）
import { mono } from "./dsp.js";
import { pitchTrack, segmentNotes, estimateTempo, estimateKey, vocalRange } from "./analyze.js";
import { separate } from "./separate.js";
import { correctPitch } from "./correct.js";
import { applyFx } from "./effects.js";
import { trim } from "./dsp.js";
const ops = {
  // 音源の分析: テンポ・キー・旋律（音符）・音域。ステレオなら中央定位（歌声）を取り出してから旋律を測る
  analyze({ channels, sampleRate }, progress) {
    const m = mono(channels);
    progress(0.05);
    const tempo = estimateTempo(m, sampleRate);
    progress(0.2);
    let voice = m,
      separated = false;
    if (channels.length > 1) {
      voice = separate(channels[0], channels[1], { onProgress: (p) => progress(0.2 + p * 0.5) }).vocal;
      separated = true;
    }
    const track = pitchTrack(voice, sampleRate, { hop: 0.02 });
    progress(0.9);
    const notes = segmentNotes(track, { minDur: 0.1 });
    return { tempo, key: estimateKey(notes), range: vocalRange(track), notes: notes.map((n) => ({ start: n.start, dur: n.dur, p: n.p })), duration: m.length / sampleRate, separated };
  },
  separate({ channels }, progress) {
    const r = separate(channels[0], channels[1], { onProgress: progress });
    return { vocal: [r.vocal], accompaniment: r.accompaniment };
  },
  // 録音の加工: 区間 → 音程補正 → 音量・エコー・リバーブ
  process({ channels, sampleRate, start, end, fx, correct }, progress) {
    let out = trim(channels, sampleRate, start, end);
    progress(0.1);
    if (correct?.strength > 0) out = out.map((ch, i) => correctPitch(ch, sampleRate, { scale: correct.scale, strength: correct.strength, onProgress: (p) => progress(0.1 + (p * 0.6) / out.length + (i * 0.6) / out.length) }));
    progress(0.75);
    out = applyFx(out, sampleRate, fx);
    progress(1);
    return { channels: out };
  },
};
self.onmessage = ({ data }) => {
  try {
    const result = ops[data.op](data.input, (p) => self.postMessage({ progress: p }));
    self.postMessage({ result });
  } catch (e) {
    self.postMessage({ error: String(e.message || e) });
  }
};
