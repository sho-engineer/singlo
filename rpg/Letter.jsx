// 挑戦状の画面。戦う前（相手とお題を見せて、誘う）と、勝ったあと（ほどけた声を聞かせて、町へ誘う）
import React, { useEffect, useRef } from "react";
import { BookOpen, Footprints, MicVocal, RotateCcw } from "lucide-react";
import { amb } from "./amb";
import { PostButton } from "./Post";
import { letterId } from "./letter";
import { canDare } from "./post";
import { Backdrop, art, longest, named } from "./ui";

// started = もう遊んでいる人。はじめての人には、主人公をえらんでもらう
export function Letter({ duel, won, save, started, onHero, onFight, onStory, onAgain, children }) {
  const top = useRef(); useEffect(() => { top.current.focus({ preventScroll: true }); amb.scene(duel.bg || "street", false, won ? "win" : "night"); return () => amb.leave(); }, [won]);
  return (
    <div className={"rpg dared" + (won ? " won" : "")}>
      <Backdrop name={won ? "dawn" : duel.bg} />
      <main>
        <img className="foeart" src={art(won ? "lolo_joy" : duel.foeArt)} alt="" />
        <div className="body">
          {!won ? <>
            <small>挑戦状が届いた</small>
            <h1 ref={top} tabIndex={-1} style={{ "--n": longest(duel.enemy) }}>{named(duel.enemy)}</h1>
            <p className="dare">この相手に勝った人がいる。<b>あなたなら、<wbr /><span className="nb">何を歌う？</span></b></p>
            <p className="theme"><small>お題</small>{named(duel.theme)}</p>
            {!started && <div className="maker"><fieldset><legend>主人公</legend>{[["hero_m", "黒髪の主人公"], ["hero_f", "ポニーテールの主人公"]].map(([h, t]) => <button key={h} aria-pressed={save.hero === h} aria-label={t} className={h} onClick={() => onHero(h)}><img src={art("t/" + h)} alt="" /></button>)}</fieldset></div>}
            <div className="acts"><button className="go" onClick={onFight}><MicVocal size={22} /><span className="nb">歌で受けて立つ</span></button></div>
            <p className="fine">歌うのはサビだけ。<wbr /><span className="nb">うまくなくても大丈夫。</span></p>
          </> : <>
            <h1 ref={top} tabIndex={-1} style={{ "--n": 6.3 }}>声がほどけた</h1>
            <p className="heard">{duel.after[0]}</p>
            <p className="lolosays"><small>ロロ</small>{duel.after[1]}</p>
            <div className="acts"><button className="go" data-back="" onClick={onStory}>{started ? <Footprints size={21} /> : <BookOpen size={21} />}{started ? "冒険に戻る" : "第1話をはじめる"}</button></div>
            {canDare() && <div className="keeps"><PostButton kind="duel" foe={letterId(duel)} save={save} song={save.last?.title}>次の人へ挑戦状を送る</PostButton></div>}
          </>}
          <button className="quietbtn" data-back={won ? undefined : ""} onClick={won ? onAgain : onStory}>{won ? <><RotateCcw size={17} />ほかの歌でもう一度</> : "戦わずに表紙へ"}</button>
        </div>
      </main>
      {children}
    </div>
  );
}
