// ロロが、えらんだものの名前を言う（VOICEVOX:満別花丸 で作った声のファイル）。「えらぶ画面」とマイページで使う
import { amb } from "./amb";
import { later } from "./queue.js";
// 名前 → [はじまり, 長さ]（秒）。声を作り直したら、下の番号も上げる
export const CALL = { story: [0.1, 0.714], dojo: [1.114, 0.64], song: [2.054, 1.666], town: [4.019, 1.278], me: [5.597, 0.746], set: [6.643, 0.581], login: [7.524, 0.606], talk: [8.43, 1.481], eps: [10.211, 1.306], saved: [11.816, 0.746] };
let bytes = null, sound = null, last = null, turn = 0;
export const readCalls = () => (bytes ||= later(() => fetch("/rpg/call.mp3?1"), true).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error("call")))).catch(() => (bytes = null)));
const quiet = () => { if (!last) return; const { g, s, a } = last; last = null; g.gain.setTargetAtTime(0, a.currentTime, 0.02); try { s.stop(a.currentTime + 0.12); } catch { /* もう終わっている */ } };
// つぎの名前を言うときは、前の声を止める。音を出せるようになるまで、少しだけ待つ（待ちすぎると、画面とずれるので言わない）
export async function call(name) {
  const me = ++turn; quiet(); amb.wake(); if (!CALL[name] || !amb.on) return false;
  const from = performance.now(), b = await readCalls(); if (!b || !amb.ac) return false;
  for (const a = amb.ac; a.state !== "running"; await new Promise((r) => setTimeout(r, 40))) if (me !== turn || performance.now() - from > 1200) return false;
  const a = amb.ac; if (sound?.a !== a) try { sound = { a, wave: await a.decodeAudioData(b.slice(0)) }; } catch { return false; }
  if (me !== turn || amb.ac !== a || performance.now() - from > 1600) return false;
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = sound.wave; g.gain.value = 0.95; s.connect(g).connect(amb.kit); s.start(0, ...CALL[name]); last = { s, g, a }; return true;
}
