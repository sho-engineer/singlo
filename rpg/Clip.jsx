// 15秒の予告編をつくる画面。歌声と町の絵から、この端末の中で動画を組み立てる。保存するかどうかは、本人が決める
import React, { useEffect, useRef, useState } from "react";
import { Clapperboard, Download, RotateCcw, Share2, X } from "lucide-react";
import { SEC, W, H, canShoot, chime, draw, filmed, shoot, stock } from "./clip";
import { openTake } from "./myvoice";
import { nameOf } from "./hero";
import { amb } from "./amb";
import { hit, once } from "./tally";
import { STEPS } from "./story";

const WHY = { hidden: "画面が隠れたので、止めました。15秒のあいだ、このまま開いておいてください。", fail: "動画を、つくれませんでした。もう一度ためしてください。", never: "この端末では、うまくつくれないようです。スマホの画面録画なら、残せます。" };
// take = 歌声（ないときは、ゲームの曲でつくる）
export function ClipButton({ take, save, ep, children }) {
  const [on, setOn] = useState(false);
  if (!canShoot()) return null;
  return <><button className="clipgo" onClick={() => setOn(true)}><Clapperboard size={21} aria-hidden="true" />{children}</button>{on && <ClipBox take={take} save={save} ep={ep} onClose={() => setOn(false)} />}</>;
}
export function ClipBox({ take, save, ep = 1, onClose }) {
  const box = useRef(), pic = useRef(), bar = useRef(), job = useRef({}), [step, setStep] = useState("load"), [film, setFilm] = useState(null), [why, setWhy] = useState(""), [mine, setMine] = useState(!!take);
  const name = nameOf(save), title = take?.title || "", foe = STEPS.filter((s) => s.ep === ep && s.foeArt).at(-1)?.foeArt || "noise", j = job.current;
  useEffect(() => {
    let on = true; const d = box.current; j.on = true; d.showModal(); amb.leave();
    stock({ ep, hero: save.hero, foe, words: name + title }).then((a) => { if (!on) return; j.a = a; draw(pic.current.getContext("2d"), 7.2, { a, m: null, name, title }); setStep("ready"); }, () => on && (setWhy(WHY.fail), setStep("ready")));
    const hide = () => { if (document.hidden && j.take) { j.why = WHY.hidden; j.take.stop(); } };
    document.addEventListener("visibilitychange", hide);
    return () => { on = j.on = false; document.removeEventListener("visibilitychange", hide); j.take?.stop(); j.ac?.close().catch(() => {}); j.url && URL.revokeObjectURL(j.url); d.open && d.close(); };
  }, []);
  async function go() {
    setWhy(""); setStep("roll"); j.why = "";
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext, ac = (j.ac ??= new Ctx()); await ac.resume();
      j.a ??= await stock({ ep, hero: save.hero, foe, words: name + title });
      const m = await openTake(take, ac); if (!j.on) return; setMine(!!m);
      j.take = shoot({ canvas: pic.current, ac, speaker: amb.on ? ac.destination : null, fx: chime, look: { a: j.a, m, name, title }, onTick: (k) => bar.current && (bar.current.style.scale = k + " 1") });
      const blob = await j.take.done; j.take = null; if (!j.on) return; if (!(await filmed(blob))) throw Error("絵が入っていない"); if (!j.on) return;
      const type = blob.type || "video/mp4", file = new File([blob], "sabidorobou-15s." + (type.includes("webm") ? "webm" : "mp4"), { type });
      j.url && URL.revokeObjectURL(j.url); j.url = URL.createObjectURL(blob); draw(pic.current.getContext("2d"), 11.9, { a: j.a, m, name, title }); setFilm({ url: j.url, face: pic.current.toDataURL("image/jpeg", 0.85), file, share: !!navigator.canShare?.({ files: [file] }) }); setStep("done"); hit("clip");
    } catch { j.take = null; if (!j.on) return; if (!j.why) { j.bad = (j.bad || 0) + 1; once("clip:no"); } setWhy(j.why || (j.bad > 1 ? WHY.never : WHY.fail)); setStep("ready"); }
  }
  async function send() { try { await navigator.share({ files: [film.file], text: "サビどろぼう　声で戦う、カラオケRPG\nhttps://sabidorobou.vercel.app/" }); hit("clip:out"); } catch { /* やめたとき */ } }
  return (
    <dialog ref={box} className={"clipbox " + step} aria-labelledby="clipbox" onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <button className="shut" aria-label="閉じる" onClick={onClose}><X size={24} /></button>
      <div className="film">
        <canvas ref={pic} width={W} height={H} hidden={step === "done"} aria-hidden="true" />
        {step === "done" && <video src={film.url} poster={film.face} controls playsInline loop aria-label="できあがった予告編" />}
        {step === "roll" && <i aria-hidden="true"><u ref={bar} /></i>}
      </div>
      <div className="side">
        <h2 id="clipbox">{step === "done" ? "予告編が、できました" : step === "roll" ? "撮影中" : "十五秒の予告編"}</h2>
        {step === "roll" ? <p role="status">{SEC}秒、このまま待ってください。</p> : step === "done" ? <p>{mine ? "あなたの歌声で、町に色がもどりました。" : "ゲームの曲で、つくりました。"}</p>
          : <p>{take ? "あなたの歌声で、町に色がもどっていく動画をつくります。" : "ゲームの曲で、町に色がもどっていく動画をつくります。"}</p>}
        {why && <p className="why" role="alert">{why}</p>}
        <div className="acts">
          {(step === "load" || step === "ready") && <button className="go" disabled={step === "load"} onClick={go}><Clapperboard size={22} />つくる</button>}
          {step === "done" && <>{film.share && <button className="go" onClick={send}><Share2 size={20} />送る・保存する</button>}<a className={film.share ? "plainbtn" : "go"} href={film.url} download={film.file.name} onClick={() => hit("clip:out")}><Download size={20} />この端末に保存</a><button className="quietbtn" onClick={go}><RotateCcw size={17} />撮りなおす</button></>}
        </div>
        {step !== "roll" && <p className="fine">動画は、この端末の中だけでつくります。<span className="nb">どこにも送りません。</span>{take && <><br />ネットに出すときは、<span className="nb">歌った曲の権利と、</span><span className="nb">投稿先のきまりを</span><span className="nb">確かめてください。</span></>}</p>}
      </div>
    </dialog>
  );
}
