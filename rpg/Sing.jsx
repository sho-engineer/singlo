// 歌の戦いの流れ: 曲をえらぶ → 歌う → ロロのまねっこ → 夜明け（→ アンコール）。曲を決めるのは、いつも歌う人
import React, { useState } from "react";
import { generateBattle } from "../engine/songbattle";
import { Choose } from "./Choose";
import { Fight } from "./Fight";
import { Battle } from "./Battle";
import { Echo } from "./Echo";
import { Finale } from "./Finale";
import { Encore } from "./Encore";
import { SONGS } from "./songs";
import { loadSongs, putSong } from "./songbook";

// step = 物語の戦い。なければ、好きな曲で戦う
export function Sing({ step, save, rain, onEnd, onExit, onNormal, onTry, onPal }) {
  const [pick, setPick] = useState(null), [won, setWon] = useState(null), [stage, setStage] = useState("choose"), [two, setTwo] = useState(false), duo = two && (!step || !!step.wild); // two = ふたりで歌う（物語の戦いでは、えらべない）。choose → fight → echo → finale → encore
  const again = () => { setWon(null); setPick(null); setStage("choose"); };
  const quiet = step ? () => onEnd({ skipped: true }) : undefined; // 声を出さずに、物語だけ進める
  if (stage === "choose") return <Choose step={step} save={save} rain={rain} onPick={(p) => { onTry?.(); setPick(p); setStage("fight"); }} onSkip={quiet} onExit={onExit} onNormal={onNormal} onPal={onPal} duo={duo} onDuo={!step || step.wild ? setTwo : null} />;
  if (stage === "echo") return <Echo step={step} save={save} onDone={() => setStage("finale")} onExit={onExit} />;
  if (stage === "finale") return <Finale step={step} save={save} r={won} onNext={() => onEnd({ won: true })} onAgain={again} onEncore={() => setStage("encore")} />;
  if (stage === "encore") return <Encore step={step} save={save} pick={pick} gate={won.gate} onNext={() => onEnd({ won: true })} onBack={() => setStage("finale")} />;
  // 場面の歌をバーどおりに歌い切ったとき・町の外の戦いでは、まねっこは済んだことにする
  const done = (r) => { setWon(r); setStage(pick.kind === "scene" || step.wild ? "finale" : "echo"); };
  if (pick.kind === "own") return <Fight step={step} duo={duo} level={pick.level} song={pick.song} save={save} onEnd={onEnd} onWon={done} onExit={onExit} onBack={again} onSkip={quiet} />;
  const track = pick.song || SONGS[pick.key], free = !step && generateBattle(track, pick.level),
    quest = step || { id: "q" + track.id + pick.level, free, song: track.id, enemy: free.foe.name, from: track.title, hp: free.hp, rec: free.rec, bg: free.stage };
  // 歌本に書いた題が「みんなの歌」だったときも、歌った回数を歌本に残す
  const end = (r) => {
    if (r.stay && r.last && pick.own && !r.duo) { const s = loadSongs().find((x) => x.id === pick.own); if (s) putSong({ ...s, n: s.n + 1, keep: s.keep + (r.kept || 0), to: r.won && step && !s.to.includes(step.enemy) ? [...s.to, step.enemy] : s.to }); }
    onEnd(r.stay && !step ? { ...r, quest: quest.id, foes: r.won ? [free.foe.id] : [] } : r);
  };
  return <Battle step={quest} duo={duo} track={track} save={save} onEnd={end} onWon={step ? done : null} onExit={onExit} onBack={again} onSkip={quiet} />;
}
