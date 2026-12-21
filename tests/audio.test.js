// 音声エンジン（Phase 5）のテスト: 答えのわかっている合成音で、各処理が正しい値を返すことを確かめる
import assert from "node:assert/strict";
import { fft, encodeWav, decodeWav, trim, rms } from "../audio/dsp.js";
import { pitchTrack, segmentNotes, estimateTempo, estimateKey, vocalRange, vibrato, analyzeVoice } from "../audio/analyze.js";
import { parseMidi, writeMidi, melodyOf } from "../audio/midi.js";
import { parseLrc, parseUltraStar } from "../audio/lyrics.js";
import { buildSong } from "../audio/importer.js";
import { separate } from "../audio/separate.js";
import { applyFx } from "../audio/effects.js";
import { harmonize, harmonySong } from "../audio/harmony.js";
import { correctPitch } from "../audio/correct.js";
import { scoreV11, conditions, estimateLatency, onsets } from "../audio/quality.js";
import { bestKey, weakPhrases, practiceMenu, growth } from "../audio/trainer.js";
import { comparePronunciation } from "../audio/pronounce.js";
import { JobQueue } from "../audio/jobs.js";
import { pitchGame, rhythmGame } from "../audio/games.js";
import { yin } from "../sound.js";
import { songs } from "../music.js";
import { ALGOS, verify } from "../algos.js";

const SR = 16000;
const hz = (p) => 440 * 2 ** ((p - 69) / 12);
// 声らしい合成音（倍音つき）。notes: [{start,dur,p}]、vib: ビブラート {rate, cents}
function voice(notes, total, { vib = null, noise = 0, amp = 0.4 } = {}) {
  const x = new Float32Array(Math.round(total * SR));
  let seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  for (const n of notes) {
    let ph = 0;
    for (let i = Math.round(n.start * SR); i < Math.min(x.length, Math.round((n.start + n.dur) * SR)); i++) {
      const t = i / SR - n.start;
      const p = n.p + (vib ? (vib.cents / 100) * Math.sin(2 * Math.PI * vib.rate * t) : 0);
      ph += (2 * Math.PI * hz(p)) / SR;
      const env = Math.min(1, t / 0.02, (n.start + n.dur - i / SR) / 0.02);
      x[i] += amp * env * (Math.sin(ph) + 0.4 * Math.sin(2 * ph) + 0.2 * Math.sin(3 * ph));
    }
  }
  if (noise) for (let i = 0; i < x.length; i++) x[i] += noise * rnd();
  return x;
}
const C_MAJOR = [60, 62, 64, 65, 67, 69, 71, 72];

// FFT は往復で元に戻る
{
  const re = Float64Array.from({ length: 64 }, (_, i) => Math.sin(i) + (i % 5)),
    im = new Float64Array(64),
    orig = re.slice();
  fft(re, im);
  fft(re, im, true);
  re.forEach((v, i) => assert.ok(Math.abs(v - orig[i]) < 1e-9));
}
// WAV の書き出しと読み込み
{
  const a = Float32Array.from({ length: 1000 }, (_, i) => Math.sin(i / 10) * 0.5);
  const w = decodeWav(encodeWav([a, a], SR));
  assert.equal(w.sampleRate, SR);
  assert.equal(w.channels.length, 2);
  assert.ok(Math.abs(w.channels[1][123] - a[123]) < 1e-3);
  const t = trim([a], SR, 0.01, 0.03)[0];
  assert.equal(t.length, 320);
}
// 音程の軌跡・音符・キー・音域
const melody = C_MAJOR.map((p, i) => ({ start: 0.2 + i * 0.5, dur: 0.45, p }));
const sing = voice(melody, 4.5);
const track = pitchTrack(sing, SR);
const notes = segmentNotes(track);
assert.equal(notes.length, 8, "8 notes found");
assert.deepEqual(notes.map((n) => n.p), C_MAJOR);
assert.ok(Math.abs(notes[3].start - 1.7) < 0.06);
assert.equal(estimateKey(notes).name, "C");
const range = vocalRange(track);
assert.ok(range.low >= 59.5 && range.low <= 62.5 && range.high >= 70.5 && range.high <= 72.5, JSON.stringify(range));
// テンポ: 120 BPM のクリック
{
  const x = new Float32Array(SR * 8);
  for (let b = 0; b < 16; b++) for (let i = 0; i < 400; i++) x[Math.round(b * 0.5 * SR) + i] = Math.sin(i / 3) * (1 - i / 400);
  const { bpm } = estimateTempo(x, SR);
  assert.ok(Math.abs(bpm - 120) <= 1.5, "tempo " + bpm);
}
// ビブラート: 5.5Hz ±60セントを検出し、まっすぐな音では検出しない
{
  const v = vibrato(pitchTrack(voice([{ start: 0.1, dur: 2, p: 64 }], 2.3, { vib: { rate: 5.5, cents: 60 } }), SR));
  assert.equal(v.length, 1);
  assert.ok(Math.abs(v[0].rate - 5.5) < 1, "rate " + v[0].rate);
  assert.ok(v[0].extent > 60 && v[0].extent < 160, "extent " + v[0].extent);
  assert.equal(vibrato(pitchTrack(voice([{ start: 0.1, dur: 2, p: 64 }], 2.3), SR)).length, 0);
}
// 歌声の分析: お手本どおりならほぼ満点、無音なら全項目「測定不能」
{
  const a = analyzeVoice(track, melody);
  assert.ok(a.items.pitch > 0.9 && a.items.rhythm > 0.7 && a.items.stability > 0.9, JSON.stringify(a.items));
  assert.equal(a.items.longtone, null);
  assert.match(a.reasons.longtone, /1秒以上/);
  const off = analyzeVoice(pitchTrack(voice(melody.map((n) => ({ ...n, p: n.p + 1 })), 4.5), SR), melody);
  assert.ok(off.items.pitch < a.items.pitch - 0.3, "half-step off scores lower");
  const silent = analyzeVoice(pitchTrack(new Float32Array(SR * 2), SR), melody);
  assert.ok(Object.values(silent.items).every((v) => v === null));
  assert.match(silent.reasons.pitch, /無音/);
  const noisy = analyzeVoice(pitchTrack(voice(melody, 4.5, { noise: 0.3, amp: 0.25 }), SR), melody);
  assert.equal(noisy.items.dynamics, null, "noisy room → dynamics unmeasurable");
}
// MIDI: 書いて読むと同じ旋律、和音は一番上の音、打楽器は除く
{
  const m = parseMidi(writeMidi(melody.map((n) => ({ ...n, start: n.start - 0.2 })), 90));
  assert.equal(m.bpm, 90);
  const mel = melodyOf(m);
  assert.deepEqual(mel.map((n) => n.p), C_MAJOR);
  assert.ok(Math.abs(mel[2].start - 1) < 0.01);
  assert.throws(() => parseMidi(new Uint8Array([1, 2, 3, 4])), /MIDI/);
}
// 同期歌詞
{
  const l = parseLrc("[ti:Test]\n[offset:+100]\n[00:01.50]Hello <00:01.50>Hel<00:01.90>lo\n[00:03.00][00:09.00]World\nnot a lyric");
  assert.equal(l.meta.ti, "Test");
  assert.deepEqual(l.lines.map((x) => [Math.round(x.t * 100) / 100, x.text]), [[1.4, "Hello Hello"], [2.9, "World"], [8.9, "World"]].map(([t, s], i) => [t, i ? s : "Hello Hello".replace("Hello Hello", l.lines[0].text)]));
  assert.equal(l.lines[0].words.length, 2);
  const u = parseUltraStar("#TITLE:Song\n#BPM:60\n#GAP:1000\n: 0 4 0 Twin\n: 4 4 7 kle\n- 10\n* 12 8 9 star\nE");
  assert.equal(u.meta.title, "Song");
  assert.deepEqual(u.notes.map((n) => n.p), [60, 67, 69]);
  assert.ok(Math.abs(u.notes[1].start - 2) < 1e-9 && Math.abs(u.notes[1].dur - 1) < 1e-9);
  assert.deepEqual(u.lines.map((x) => x.text), ["Twinkle", "star"]);
}
// 取り込み: 採点画面で使える曲データ
{
  const s = buildSong({ id: "m:1", title: "My song", melody, lyrics: [{ t: 0.2, text: "ド レ ミ ファ" }, { t: 2.2, text: "ソ ラ シ ド" }], bpm: 120 });
  assert.equal(s.notes.length, 8);
  assert.deepEqual([s.notes[0].i, s.notes[4].i], [0, 1]);
  assert.equal(s.notes[0].t, 4.4);
  assert.equal(s.lineTimes.length, 2);
  assert.ok(s.end > s.notes.at(-1).t);
  assert.equal(s.key.name, "C");
  assert.throws(() => buildSong({ melody: [] }), /旋律/);
}
// 分離: 中央の声と左に寄せた楽器
{
  const v = voice([{ start: 0, dur: 1, p: 69 }], 1),
    inst = voice([{ start: 0, dur: 1, p: 52 }], 1);
  const L = v.map((x, i) => x + inst[i]),
    R = v.map((x, i) => x + inst[i] * 0.1);
  const out = separate(L, R);
  const err = (a, b) => rms(a.map((x, i) => x - b[i]).subarray(2000, 14000)) / rms(b.subarray(2000, 14000));
  assert.ok(err(out.vocal, v) < 0.5, "vocal residual " + err(out.vocal, v));
  assert.ok(rms(out.accompaniment[0]) > rms(out.accompaniment[1]) * 3, "instrument stays left");
  assert.throws(() => separate(L, null), /ステレオ/);
}
// 加工: エコーは指定の時間後に現れ、原音は変わらない
{
  const x = new Float32Array(SR);
  x[100] = 1;
  const [y] = applyFx([x], SR, { volume: 1, echo: { time: 0.1, feedback: 0, mix: 0.5 }, reverb: { mix: 0 } });
  assert.equal(y[100], 1);
  assert.ok(Math.abs(y[100 + 1600] - 0.5) < 1e-6);
  assert.equal(x[1700], 0);
  const [z] = applyFx([x], SR, { volume: 0.5, echo: { mix: 0 }, reverb: { seconds: 0.5, mix: 0.5 } });
  assert.ok(rms(z, 200, 8000) > 0, "reverb tail");
}
// ハモリ: ハ長調で ド→ミ、シ→レ、3度下はミ→ド
{
  const h = harmonize([{ p: 60 }, { p: 71 }, { p: 64 }], "3up", { tonic: 0, mode: "major" });
  assert.deepEqual(h.map((n) => n.p), [64, 74, 67]);
  assert.deepEqual(harmonize([{ p: 64 }, { p: 60 }], "3down", { tonic: 0, mode: "major" }).map((n) => n.p), [60, 57]);
  const hs = harmonySong(songs[0], "3up");
  assert.equal(hs.notes.length, songs[0].notes.length);
  assert.ok(hs.practiceOnly && hs.lead === songs[0].notes);
}
// 音程補正: 450Hz（A から +34 セント）を 440Hz に寄せる。強さ 0.5 なら半分
{
  const x = Float32Array.from({ length: SR }, (_, i) => 0.5 * Math.sin((2 * Math.PI * 450 * i) / SR) + 0.2 * Math.sin((4 * Math.PI * 450 * i) / SR));
  const f = (a) => 440 * 2 ** ((yin(a.subarray(6000, 8048), SR).pitch - 69) / 12);
  assert.ok(Math.abs(f(correctPitch(x, SR)) - 440) < 2, "corrected " + f(correctPitch(x, SR)));
  const half = f(correctPitch(x, SR, { strength: 0.5 }));
  assert.ok(half > 442 && half < 448, "half " + half);
}
// 採点 v1.1: 無音・雑音・回り込み・ロングトーンなし
{
  const s = songs[0];
  const sung = s.notes.flatMap((n) => Array.from({ length: Math.round(n.len * 10) }, (_, k) => ({ t: n.t + k * 0.1, n, e: 20 * Math.sin(k), rms: 0.2 })));
  const quiet = Array.from({ length: 40 }, () => ({ rms: 0.005, voiced: false }));
  const good = scoreV11(sung, s, { rests: quiet, guide: 0.5 });
  assert.equal(good.version, "1.1");
  assert.ok(good.values.every((v) => v != null) && !good.reference, JSON.stringify(good.reasons));
  assert.ok(good.total > 60);
  const silent = scoreV11(sung.map((f) => ({ ...f, e: NaN, rms: 0.001 })), s, { rests: quiet });
  assert.ok(silent.values.every((v) => v === null) && silent.reference && silent.total === 0);
  const noisy = scoreV11(sung, s, { rests: Array.from({ length: 40 }, () => ({ rms: 0.15, voiced: false })) });
  assert.equal(noisy.values[3], null);
  assert.match(noisy.reasons[3], /環境ノイズ/);
  const exact = scoreV11(sung.map((f) => ({ ...f, e: 1 })), s, { rests: quiet, guide: 0.5 });
  assert.ok(exact.quality.bleed && exact.reference, "too exact with guide → bleed");
  assert.ok(!conditions(sung.map((f) => ({ ...f, e: 1 })), quiet, { guide: 0 }).bleed, "a cappella exactness is fine");
  const bleedy = conditions(sung, Array.from({ length: 40 }, () => ({ rms: 0.15, voiced: true })), { guide: 0 });
  assert.ok(bleedy.bleed);
  const shortOnly = { ...s, notes: s.notes.map((n) => ({ ...n, len: 1 })) };
  assert.equal(scoreV11(sung.map((f) => ({ ...f, n: shortOnly.notes[s.notes.indexOf(f.n)] })), shortOnly, { rests: quiet }).values[4], null);
  // 検算: null（測定不能）は 0 点として合計し、版 1.1 の配点で通る
  const sub = { items: good.values, bonus: 0, total: good.total, duration: 60, voiced: 20, mode: "normal" };
  assert.equal(verify("1.1", sub, { seconds: 60 }), null);
  assert.equal(verify("1.1", { ...sub, items: silent.values, total: 0, voiced: 20 }, { seconds: 60 }), null);
  assert.ok(ALGOS["1.1"]);
}
// マイク遅延: クリックに 80ms 遅れて入った音
{
  const clicks = [0.5, 1, 1.5, 2, 2.5, 3];
  const x = new Float32Array(SR * 4);
  clicks.forEach((c) => {
    for (let i = 0; i < 800; i++) x[Math.round((c + 0.08) * SR) + i] = 0.5 * Math.sin(i / 2);
  });
  const lat = estimateLatency(onsets(x, SR), clicks);
  assert.ok(Math.abs(lat.ms - 80) <= 10, "latency " + lat.ms);
  assert.equal(estimateLatency([], clicks).ms, null);
}
// トレーナー
{
  const s = songs[0];
  const k = bestKey(s, { low: 48, high: 62, comfortLow: 50, comfortHigh: 60 });
  const ps = s.notes.map((n) => n.p);
  assert.ok(Math.min(...ps) + k.shift + k.octave >= 48 && Math.max(...ps) + k.shift + k.octave <= 62 && k.fits, JSON.stringify(k));
  assert.equal(bestKey(s, null), null);
  const run = (total, parts, extra = {}) => ({ sid: 0, mic: true, coverage: 0.8, values: [total * 0.4, 10, 10, 5, 8, 4], total, parts, practice: false, ...extra });
  const history = [run(80, [0.9, 0.5, 0.9, 0.9, 0.9, 0.9]), run(70, [0.9, 0.3, 0.8, 0.9, 0.9, 0.9], { practice: true, part: 1 }), run(60, [0.8, 0.2, 0.8, 0.8, 0.8, 0.8])];
  assert.equal(weakPhrases(history, s)[0].line, 1);
  const menu = practiceMenu({ history, songs });
  assert.equal(menu[0].id, "phrase");
  assert.match(menu[0].why, /%/);
  assert.equal(menu.at(-1).id, "range");
  assert.equal(practiceMenu({})[0].id, "range");
  const g = growth(history);
  assert.ok(g.enough && g.total.after > g.total.before);
  assert.deepEqual(g.phrases, [{ sid: 0, line: 1, before: 0.2, after: 0.5 }]);
  assert.equal(growth([history[0]]).enough, false);
}
// 発音: 単語単位の一致（記号・大文字は無視）、日本語は文字単位
{
  const r = comparePronunciation("Twinkle, twinkle, little star", "twinkle twinkle litter star");
  assert.equal(r.score, 0.75);
  assert.deepEqual(r.words.map((w) => w.ok), [true, true, false, true]);
  assert.equal(comparePronunciation("さくら さくら", "さくらさくら").score, 1);
  assert.equal(comparePronunciation("a b", "").score, 0);
}
// ジョブ: 進捗・失敗の自動再試行・キャンセル・手動再試行
{
  const seen = [];
  const q = new JobQueue({ retries: 1, onChange: (l) => seen.push(l.map((j) => j.status).join()) });
  let tries = 0;
  const a = q.add("flaky", async (progress) => {
    progress(0.5);
    if (++tries < 2) throw Error("一時的な失敗");
    return 42;
  });
  const b = q.add("broken", async () => {
    throw Error("壊れた入力");
  });
  let delivered = 0;
  const c = q.add(
    "long",
    async (progress) => {
      for (let i = 0; i < 100; i++) {
        await new Promise((r) => setTimeout(r, 5));
        progress(i / 100);
      }
      return "ok";
    },
    () => delivered++,
  );
  setTimeout(() => q.cancel(c.id), 60);
  assert.equal((await q.wait(a.id)).result, 42);
  assert.equal(a.attempts, 2);
  const bb = await q.wait(b.id);
  assert.deepEqual([bb.status, bb.attempts, bb.error], ["failed", 2, "壊れた入力"]);
  assert.equal((await q.wait(c.id)).status, "cancelled");
  assert.equal(delivered, 0);
  q.retry(c.id);
  assert.equal((await q.wait(c.id)).status, "done");
  assert.equal(delivered, 1, "result delivered after manual retry");
  assert.ok(seen.some((s) => s.includes("running")));
}
// ミニゲーム
{
  const samples = Array.from({ length: 100 }, (_, i) => ({ t: i * 0.04, p: i < 20 ? NaN : 69 + (i < 80 ? 0.1 : 1) }));
  const r = pitchGame(samples, 57, { hold: 2 }); // オクターブ違いでも同じ音
  assert.ok(r.measured && r.cleared && Math.abs(r.longestHold - 2.4) < 0.05 && Math.abs(r.hitRatio - 0.6) < 1e-9);
  assert.equal(pitchGame([{ t: 0, p: NaN }], 60).measured, false);
  const g = rhythmGame([1, 2, 3, 4], [1.11, 2.13, 3.22, 5], { latency: 0.1 });
  assert.deepEqual(g.judge.map((j) => j.grade), ["PERFECT", "PERFECT", "GOOD", "MISS"]);
  assert.equal(g.extraTaps, 1);
}
console.log("audio engine: dsp, analysis (pitch/notes/tempo/key/range/vibrato/voice), MIDI, LRC, UltraStar, import, separation, fx, harmony, pitch correction, scoring v1.1 conditions, latency, trainer, pronunciation, jobs, games OK");
