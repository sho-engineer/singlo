// 取り込んだ曲（端末内のみ）。メタデータと旋律・歌詞は "mysongs"、伴奏音源は "mysong-audio:<id>" に保存する
import { get, set, del } from "idb-keyval";
import { useEffect, useState } from "react";
import { extra } from "./music";
import { buildSong } from "./audio/importer.js";
import { JobQueue } from "./audio/jobs.js";
export async function loadMySongs() {
  const list = (await get("mysongs").catch(() => null)) || [];
  for (const m of list) extra.set(m.song.id, m.song);
  return list;
}
export async function saveMySong(input, audioBlob) {
  const id = "m:" + Date.now().toString(36);
  const song = buildSong({ ...input, id });
  song.hasAudio = !!audioBlob;
  const list = (await get("mysongs")) || [];
  if (audioBlob) await set("mysong-audio:" + id, audioBlob);
  await set("mysongs", [...list, { song, created: Date.now() }]);
  extra.set(id, song);
  return song;
}
export async function removeMySong(id) {
  const list = (await get("mysongs")) || [];
  await set("mysongs", list.filter((m) => m.song.id !== id));
  await del("mysong-audio:" + id);
  extra.delete(id);
}
// 再生前に伴奏音源を AudioBuffer にする
export async function withAudio(song) {
  if (!song.hasAudio || song.buffer) return song;
  const blob = await get("mysong-audio:" + song.id);
  if (!blob) return song;
  const ctx = new OfflineAudioContext(2, 1, 44100);
  return { ...song, buffer: await ctx.decodeAudioData(await blob.arrayBuffer()) };
}
// 端末内の重い処理のジョブ（画面全体で1つ）
let listeners = new Set();
export const queue = new JobQueue({ onChange: (l) => listeners.forEach((f) => f(l)) });
export function useJobs() {
  const [list, setList] = useState(queue.list());
  useEffect(() => {
    listeners.add(setList);
    return () => listeners.delete(setList);
  }, []);
  return list;
}
// ファイル → 各チャンネルの Float32Array
export async function decodeFile(file) {
  const ctx = new OfflineAudioContext(2, 1, 44100);
  const b = await ctx.decodeAudioData(await file.arrayBuffer());
  return { buffer: b, sampleRate: b.sampleRate, channels: Array.from({ length: b.numberOfChannels }, (_, i) => b.getChannelData(i)) };
}
// Web Worker で処理する。キャンセルされたら止める
export function inWorker(op, input) {
  return (progress, cancelled) =>
    new Promise((resolve, reject) => {
      const w = new Worker(new URL("./audio/worker.js", import.meta.url), { type: "module" });
      const watch = setInterval(() => {
        if (cancelled()) {
          w.terminate();
          clearInterval(watch);
          reject(Object.assign(Error("キャンセルしました"), { cancelled: true }));
        }
      }, 100);
      w.onmessage = ({ data }) => {
        if (data.progress != null) return progress(data.progress);
        clearInterval(watch);
        w.terminate();
        data.error ? reject(Error(data.error)) : resolve(data.result);
      };
      w.onerror = (e) => {
        clearInterval(watch);
        w.terminate();
        reject(Error(e.message || "処理に失敗しました"));
      };
      // 元のデータを壊さないようコピーして渡す
      w.postMessage({ op, input: { ...input, channels: input.channels.map((c) => c.slice()) } });
    });
}
