// 話の頭の題字と、話の結び。結びは、黒い画面 →（自分の歌声）→ 曲と題字 → 次回の予告編（動画） → 次回、の順
import React, { useEffect, useState } from "react";
import { ChevronRight, Cloud, Footprints, Heart } from "lucide-react";
import { EPISODES, MADE, TITLE } from "./story";
import { amb } from "./amb";
import { still } from "./Stage";
import { nameOf } from "./hero";
import { hasVoice, openMine, playMine, stopMine, takeOf } from "./myvoice";
import { ClipButton } from "./Clip";
import { PostButton } from "./Post";
import { Joined } from "./Pals";
import { Thanks } from "./Shop";
import { useShop } from "./shop";
import { Preview } from "./Opening";
import { Backdrop, art } from "./ui";

export const EPNO = ["一", "二", "三", "四", "五", "六"];
// 話の頭。押すか、少し待つと始まる
export function Card({ ep, onDone }) {
  const [title] = EPISODES[ep - 1], before = EPISODES[ep - 2]?.[4], [on, setOn] = useState(!before);
  useEffect(() => { amb.leave(); const a = before ? setTimeout(() => setOn(true), 3400) : 0, b = setTimeout(onDone, (before ? 3400 : 0) + 3600); return () => { clearTimeout(a); clearTimeout(b); }; }, []);
  return (
    <button className="rpg epcard" onClick={() => (on ? onDone() : setOn(true))} aria-label={`第${ep}話　${title}`}>
      {!on ? <p className="before" key="b"><small>前回</small>{before}</p>
        : <div key="t"><small>第{EPNO[ep - 1]}話</small><h1>{title}</h1><i aria-hidden="true" /></div>}
    </button>
  );
}
export function Closing({ ep, save, locked, onNext, onTown, onKeep, onShop }) {
  // mine = この話で歌った自分の声 → black = 黒い画面 → title = 曲と題字 → film = 予告編 → next = 次回
  const shop = useShop(), [step, setStep] = useState(() => (hasVoice(ep) && amb.on ? "mine" : "black")), [mine, setMine] = useState(null), [title, , , , left] = EPISODES[ep - 1], coming = EPISODES[ep], ready = ep < MADE, place = ep === 1 ? "dawn" : ep === 2 ? "under" : "deep";
  useEffect(() => { amb.leave(); return () => { stopMine(); amb.stopTheme(); }; }, []);
  useEffect(() => {
    let gone = false, id = 0;
    const wait = (f, ms) => { id = setTimeout(() => !gone && f(), ms); };
    if (step === "mine") openMine(ep, amb.ac?.state === "running" ? amb.ac : null).then((m) => {
      if (gone) return;
      if (!m) return setStep("black");
      setMine(m); wait(() => { playMine(amb.ac, amb.out, m); wait(() => setStep("black"), m.sec * 1000 + 400); }, 900);
    });
    if (step === "black") { stopMine(); wait(() => wait(() => setStep("title"), amb.theme() * 1000), still() ? 0 : mine ? 500 : 1100); }
    if (step === "title") wait(() => setStep(still() ? "next" : "film"), still() ? 2500 : 6200);
    if (step === "film") amb.leave();
    return () => { gone = true; clearTimeout(id); };
  }, [step]);
  if (step !== "next") return (
    <button className={"rpg endtitle" + (step === "title" ? " s1" : " s0")} onClick={() => setStep(step === "mine" ? "black" : step === "film" || still() ? "next" : "film")} aria-label={step === "film" ? `第${EPNO[ep]}話の予告編。押すと飛ばす` : "次へ"}>
      {step === "mine" && mine && <div className="mine" style={{ "--sec": mine.sec + "s" }}><Backdrop name={place} /><img src={art("sing_" + save.hero.slice(-1))} alt="" /><p><small>うた　{nameOf(save)}</small><b>{mine.title}</b></p><div aria-hidden="true">{mine.wave.map((h, i) => <i key={i} style={{ "--h": h.toFixed(2), "--i": (i / mine.wave.length).toFixed(3) }} />)}</div></div>}
      {step === "title" && <><Backdrop name={place} /><div className="credit"><h1>{TITLE}</h1><p>第{EPNO[ep - 1]}話　{title}</p>{save.last && <small>劇中歌「{save.last.title}」　うた　{nameOf(save)}</small>}<small>ロロの歌声　VOICEVOX:満別花丸</small><Thanks /></div></>}
      {!still() && <Preview ep={ep + 1} on={step === "film"} onDone={() => setStep("next")} />}
    </button>
  );
  return (
    <div className="rpg nextep">
      <Backdrop name={ep === 1 ? "under" : ep === 2 ? "deep" : "hall"} />
      <div className={"trailer t-" + coming[2][0]}>
        {coming[2].map((x) => <img key={x} src={art(x)} alt="" />)}
        <div>
          <small>次回　第{EPNO[ep]}話{!ready && "（制作中）"}</small>
          <h1>{coming[0]}</h1>
          <blockquote>{coming[5]}</blockquote>
          <p>{coming[1]}</p>
          <Joined ep={ep} />
          <div className="acts">
            {ready && <button className="go" onClick={onNext}><span>次の話へ{locked && <small>3問のアンケート</small>}</span><ChevronRight size={22} /></button>}
            <button className={ready ? "" : "go"} onClick={onTown}><Footprints size={20} />町を歩く</button>
            {!ready && shop.enabled && !shop.mine && <button onClick={onShop}><Heart size={19} />続きを応援する</button>}
          </div>
          <div className="keeps">
            <ClipButton take={takeOf(ep)} save={save} ep={ep}>15秒の予告編を作る</ClipButton>
            <PostButton kind="ep" save={save} ep={ep} song={save.last?.title}>歌いきったことを知らせる</PostButton>
            {onKeep && <button className="clipgo keepgo" onClick={onKeep}><Cloud size={21} aria-hidden="true" /><span>ログインして続きを保存<small>しばらく開かないと、<wbr />記録が消えることがあります</small></span></button>}
          </div>
        </div>
      </div>
      <p className="lastword">{left}</p>
    </div>
  );
}
