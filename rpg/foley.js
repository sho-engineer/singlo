// 物語の効果音。本物の録音を、1本の音から切り出して鳴らす（その場で合成した音は、本物に聞こえないので使わない）。
// 録音は、どれも作者が権利を放棄したもの（CC0）:
//   Freesound … ノック colo777「pukanie1」、ガラス m1a2t3z4「Window breaking」、時計 Adam_N「Ticking_clock」、ちょうつがい kyles「door hinge squeak」、
//     しずく・息・笑い声（sagetyrtle ほか）。どれも ESC-50 の中で CC0 と書かれているもの
//   Kenney「RPG Audio」… 戸の閉まる音、革、金具　　VCSL … 太鼓
// 出どころの一覧は SOUNDS.md。鼻歌だけは、ロロの声と同じ「VOICEVOX:満別花丸」
import { later } from "./queue.js";
// 名前 → [はじまり, 長さ]（秒）。音を作り直したら、下の番号も上げる
export const CUT = { glass: [0.1, 1.25], knock4: [1.5, 1.8], tap: [3.45, 0.24], clock: [3.84, 1.32], door: [5.31, 2.0], laugh: [7.46, 3.8], rope: [11.41, 1.85], drum7: [13.41, 4.94], drum8: [18.5, 5.36], drip: [24.01, 2.6], breath: [26.76, 1.4], click: [28.31, 0.596], hum: [29.056, 4.411], tape: [33.616, 2.0] };
export const SILENT = new Set(["lull", "off"]); // 曲だけを止めて、文字に任せる所
let sound = null, wait = null;
export const loadFoley = (ctx) => (wait ||= later(() => fetch("/rpg/foley.mp3?2"), true).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("foley")))).then((b) => ctx.decodeAudioData(b)).then((b) => (sound = b)).catch(() => (wait = null)));
// 鳴らせたら、止めるための関数を返す
export function cut(ctx, name, to, at = 0) {
  const a = CUT[name]; if (!a || !sound) return null;
  const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = sound; s.connect(g).connect(to); s.start(ctx.currentTime + at, a[0], a[1]);
  return () => { g.gain.setTargetAtTime(0, ctx.currentTime, 0.08); try { s.stop(ctx.currentTime + 0.5); } catch { /* もう終わっている */ } };
}
