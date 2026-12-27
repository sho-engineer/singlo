// 歌い終わり: 曲の札、成長、くわしい結果。勝ったときは、明るくなった舞台で見せる
import React, { useEffect, useRef, useState } from "react";
import { AudioLines, Star, MicVocal, VolumeX, Compass, RotateCcw, Mic, Send, Users } from "lucide-react";
import { NAMES } from "../technique";
import { AXES, FEELS } from "./feel";
import { nameOf } from "./hero";
import { lit } from "./scene";
import { moodOf } from "./mood";
import { Listener } from "./Listener";
import { ClipButton } from "./Clip";
import { PostButton } from "./Post";
import { canDare, milestone } from "./post";
import { letterId } from "./letter";
import { Stage } from "./Stage";
import { PairUp } from "./Duo";
import { keepVoice, dropVoice } from "./myvoice";
import { Brush, Roll, art, named } from "./ui";
import { amb } from "./amb";

// r: Fight / Battle が渡す結果。kind = own（自分の歌・正解のメロディなし）/ bar（バーのある歌）
export function Result({ r, save, children }) {
  const you = nameOf(save), up = r.after.level > r.from, five = milestone(r.from, r.after.level), [kept, all] = r.kept || [0, 0],
    head = !r.heard ? "声を測れませんでした" : r.lost ? "声を持っていかれた" : r.won ? "" : r.beaten ? `${"〇一二三四五六七八九十"[r.beaten] ?? r.beaten}体 祓った` : r.left / r.full > 0.35 ? "まだほどけない" : "あと少し";
  const pair = (was, now) => <>{was != null && <>{was}<i>→</i></>}<em>{now}</em></>, pct = (x) => (x == null ? null : Math.round(x * 100) + "%");
  return (
    <>
      <Roll>
      {head && <h2>{head}</h2>}
      {r.lost && <p className="carry">ロロがのど飴をくれた。<span className="nb">次の戦いでは、少し打たれ強くなる。</span></p>}
      {r.heard && <>
        <div className="sungcard"><small>うた　{r.duo ? r.duo.team.map((x) => x.name).join(" と ") : you}</small><b>{named(r.title)}</b>{r.by && <small>{r.by}</small>}{r.count > 0 && <span className="stamp">{r.first ? "はじめて" : r.count + "回目"}</span>}</div>
        {r.word && <Word w={r.word} />}
        {r.duo && <PairUp d={r.duo} />}
        {r.stored && <Stored p={r.stored} />}
        <div className="grew">
          <b>{you}<small>Lv.{r.from}{up && <> → <strong>Lv.{r.after.level}</strong></>}</small></b>
          <i role="meter" aria-label="経験値" aria-valuemin="0" aria-valuemax={r.after.next ?? 1} aria-valuenow={r.after.next ? r.after.into : 1}><u style={{ width: (r.after.next ? r.after.into / r.after.next : 1) * 100 + "%" }} /></i>
          <span>EXP +{r.gain.xp}</span>
        </div>
        <h3 className="orna"><MicVocal size={20} aria-hidden="true" />{r.kind === "own" ? "聴き心地" : "歌の成長"}</h3>
        {r.kind === "own" && (r.mood ? <p className="mood"><b>{FEELS[r.mood.level]}</b></p> : <p className="fine">歌声が10秒に満たないため、1曲の聴き心地は測定できませんでした。</p>)}
        <dl className="metrics">
          {!!r.phrases?.length && <div><dt><Send aria-hidden="true" />届いたフレーズ</dt><dd><em>{r.phrases.filter((p) => p.acc >= 0.6).length}/{r.phrases.length}</em></dd></div>}
          {r.duo?.passes > 0 && <div><dt><Users aria-hidden="true" />つないだバトン</dt><dd><em>{r.duo.made}/{r.duo.passes}</em></dd></div>}
          {r.best != null && <div><dt><Star aria-hidden="true" />最大コンボ</dt><dd>{pair(r.wasBest, r.best)}</dd></div>}
          {all > 0 && <div><dt><VolumeX aria-hidden="true" />伴奏なしでつないだ</dt><dd><em>{kept}/{all}</em></dd></div>}
          {r.acc != null && <div><dt><AudioLines aria-hidden="true" />音程</dt><dd>{pair(pct(r.was), pct(r.acc))}</dd></div>}
          {r.same != null && <div><dt><AudioLines aria-hidden="true" />前の自分と重なった</dt><dd><em>{pct(r.same)}</em></dd></div>}
        </dl>
        {r.ep && r.voice && <ToEnd ep={r.ep} take={r.voice} />}
        {r.bars && <p className="note">今の歌声が、次に歌うときのお手本のバーになります。</p>}
        <Listener blob={r.blob} alone={r.alone ?? true} best={r.mood?.best} />
        {r.voice && <ClipButton take={r.voice} save={save} ep={r.ep}>この歌声で予告編を作る</ClipButton>}
        {r.won && r.foe && !five && canDare() ? <PostButton kind="duel" foe={r.foe} save={save} lv={r.after.level} ep={r.ep} song={r.title}>この相手への挑戦状を送る</PostButton>
          : (r.boss || five > 0) && <PostButton kind={five ? "level" : "boss"} save={save} lv={five || r.after.level} ep={r.ep} song={r.title}>{five ? `レベル${five}になったことを知らせる` : "この勝利を知らせる"}</PostButton>}
      </>}
      <details className="more" open={!r.won}>
        <summary>くわしく</summary>
        {r.heard && !r.won && r.full > 0 && <p className="total"><span>敵の残り {Math.max(1, Math.round((r.left / r.full) * 100))}%</span></p>}
        {!!r.gain.coin && <p className="total">夜光貨 +{r.gain.coin}</p>}
        {r.mood && <ul className="feelbars">{Object.entries(AXES).map(([k, t]) => <li key={k}><span>{t}</span><i role="meter" aria-label={t} aria-valuemin="0" aria-valuemax="1" aria-valuenow={r.mood.axes[k].toFixed(2)}><u style={{ width: r.mood.axes[k] * 100 + "%" }} /></i></li>)}</ul>}
        {r.advice && <p className="advice">{r.advice}</p>}
        {r.phrases && <ul>{r.phrases.map((p, i) => <li key={i} className={p.grade || "none"}><span>{p.text}</span><small>{p.techs.map((t) => NAMES[t]).join("・")}</small><b>{p.acc == null ? "測定不能" : Math.round(p.acc * 100) + "%"}</b></li>)}</ul>}
        {!!Object.keys(r.techs || {}).length && <p>出た技　{Object.entries(r.techs).map(([t, c]) => `${NAMES[t]} ${c}`).join("　")}</p>}
        {r.kind === "own" && <p className="fine">声の響きとつながりを測った結果です。原曲の音程と合っているかは測っていません。</p>}
      </details>
      </Roll>
      <div className="acts">{children}</div>
    </>
  );
}
// 物語の戦いに勝ったあと
// 歌い終わりのひとこと。AIの返事が2秒で届けばそれを、届かなければ用意した言葉を出す（あとから書きかえない）
function Word({ w }) {
  const [t, setT] = useState(w.ask ? null : w.text);
  useEffect(() => { if (!w.ask) return; let on = true; Promise.race([w.ask, new Promise((ok) => setTimeout(ok, 2000, null))]).then((x) => on && setT(x?.say ? { ai: x.say } : w.text)); return () => { on = false; }; }, []);
  return <p className="afterword"><span className={"round " + w.face}><img src={art(w.face)} alt="" /></span><span><small>{w.who}{t?.ai && <i className="byai">AI</i>}</small>{t?.ai || t || "……"}</span></p>;
}
// 「この端末に残す」をえらんだ歌声が、ほんとうに残ったか
function Stored({ p }) {
  const [ok, setOk] = useState(null); useEffect(() => { let on = true; p.then((x) => on && setOk(x), () => on && setOk(false)); return () => { on = false; }; }, [p]);
  return ok == null ? null : <p className="note" role="status">{ok ? "歌声を記憶の図書館に残しました。" : "歌声をこの端末に残せませんでした。"}</p>;
}
// 話のおわりに、いまの歌声を流すか
function ToEnd({ ep, take }) {
  const [on, setOn] = useState(true);
  useEffect(() => { if (on) keepVoice(ep, take); else dropVoice(ep, take); }, [on]);
  return <label className="toend"><input type="checkbox" checked={on} onChange={(e) => setOn(e.target.checked)} /><span>この歌声を話の終わりに流す<small>外部には送信しません。ゲームを閉じると消えます。</small></span></label>;
}
export function Finale({ step, save, r, onNext, onAgain, onEncore }) {
  const api = useRef(), mood = moodOf(r);
  useEffect(() => { amb.se("win"); const id = setTimeout(() => amb.scene("dawn", false, "win"), 1500); return () => { clearTimeout(id); amb.leave(); }; }, []); // 勝った音のあとに、サビの曲
  return (
    <div className="rpg battle in-result won">
      <div className="enemy"><Stage api={api} names={["joy_" + save.hero.slice(-1)]} read={() => ({ dead: true, joy: true, hero: save.hero, stage: lit(step.stage), chorus: 1, mood })} /></div>
      <h2 className="victory">{step.wild ? "声がほどけた！" : "サビを取り戻した！"}<Brush /></h2>
      <section className="slip split result">
        <Result r={{ ...r, ep: step.ep, boss: step.boss, foe: letterId(step) }} save={save}>
          <button className="go" onClick={onNext}><Compass size={24} />{step.duel ? "次へ" : step.wild ? "道へ戻る" : "冒険を続ける"}</button>
          {!step.wild && <><button onClick={onEncore}><Mic size={18} />アンコール<small>1曲まるごと</small></button>
          <button className="quietbtn" onClick={onAgain}><RotateCcw size={17} />もう一度戦う</button></>}
        </Result>
      </section>
    </div>
  );
}
