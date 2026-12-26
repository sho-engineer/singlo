// 映画のような、はじまりと予告編。どちらも、画面のどこを押しても先へ進める
import React, { useEffect, useRef, useState } from "react";
import { TITLE } from "./story";
import { amb } from "./amb";
import { still } from "./config";
import { image, needed } from "./queue";
import { tallScreen, art, Brush } from "./ui";

const Skip = () => <small className="tapon" aria-hidden="true">押すと、とばせます</small>;
// はじまり: 最後の夜の店 → 今夜の知らせ → テープ → 題。[場面, 長さ（ミリ秒）]
export const CUTS = [["shop", 2800], ["last", 2000], ["tape", 3000], ["dawn", 3900]];
export function Opening({ hero, onDone }) {
  const [k, setK] = useState(-1), back = "back_" + hero.slice(-1), sky = tallScreen() ? "stage-dawn" : "bg-dawn", at = k < 0 ? "" : CUTS[k][0], on = (...x) => (x.includes(at) ? " on" : "");
  // 動きをひかえる設定のときは、題字から
  useEffect(() => { if (still()) return onDone(); let off; amb.leave(); amb.warm(["title"]); needed(["bg-street", "tape", back, sky].map((n) => image(n, "high")), 4000).then(() => off || setK(0)); return () => { off = true; }; }, []);
  useEffect(() => {
    if (k < 0) return;
    let id, two;
    if (at === "shop") { amb.scene("street", true); two = setTimeout(() => amb.se("door"), 500); }
    if (at === "tape") { amb.leave(); amb.se("click"); two = setTimeout(() => amb.se("tape"), 420); }
    if (at === "dawn") { amb.se("click"); amb.scene("dawn", false, "title@sabi"); }
    id = setTimeout(() => (k + 1 < CUTS.length ? setK(k + 1) : onDone()), CUTS[k][1]);
    return () => { clearTimeout(id); clearTimeout(two); };
  }, [k]);
  return (
    <button className="rpg opening" onClick={onDone} aria-label="はじまりの映像。押すと、先へ進む">
      <div className={"op-shop" + on("shop", "last") + (at === "last" ? " dim" : "")}><i />
        <p key={at}>{at === "last" ? "……今夜で、閉店です。" : <><span>港町の、カラオケ店</span><wbr /><span>「夜明け」。</span></>}</p></div>
      <div className={"op-tape" + on("tape")}><img src={art("tape")} alt="" /><p><b>ご注意</b><span>この物語の歌には、</span><wbr /><span>サビが、ありません。</span><small>物語に出てくる店や人物は、<span>架空のものです。</span></small></p></div>
      <div className={"op-dawn" + on("dawn")}><i style={{ backgroundImage: `url(${art(sky)})` }} /><img src={art(back)} alt="" /><h1>{TITLE}<Brush /></h1></div>
      {k >= 0 && at !== "dawn" && <Skip />}
    </button>
  );
}
// 次の話の予告編（10秒ほど）。絵は動画、音は別のファイル（こうしておくと、iPhoneでも必ず始まり、音量の設定も効く）
export function Preview({ ep, on, onDone }) {
  const film = useRef(null), name = `/rpg/next/ep${ep}`, src = useRef(name + (tallScreen() ? "-v" : "-h") + ".mp4"), sound = useRef(null), end = useRef(onDone); end.current = onDone;
  // 題字が出ている間に、音を読んでおく
  useEffect(() => { if (!amb.on) return; sound.current = fetch(name + ".mp3").then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null); }, []);
  useEffect(() => {
    if (!on) return;
    const v = film.current, ac = amb.on && amb.ac?.state === "running" ? amb.ac : null; let off = false, s = null, begun = false;
    const done = () => { if (off) return; off = true; end.current(); }, late = setTimeout(() => begun || done(), 5000); // 始まらない端末（省電力など）では、次の画面へ
    const play = () => { if (begun) return; begun = true; if (!ac || !sound.current) return;
      sound.current.then((b) => b && ac.decodeAudioData(b)).then((b) => { if (!b || off) return; const g = ac.createGain(); g.gain.value = 0.62; s = ac.createBufferSource(); s.buffer = b; s.connect(g).connect(amb.kit); s.start(0, Math.min(v.currentTime, b.duration)); s.fade = g; }).catch(() => {}); };
    const back = () => { if (!document.hidden && !off) v.play().catch(done); };
    v.addEventListener("playing", play); v.addEventListener("ended", done); v.addEventListener("error", done); document.addEventListener("visibilitychange", back);
    if (v.error) done(); else { v.muted = true; v.currentTime = 0; v.play().catch(done); }
    return () => { off = true; clearTimeout(late); v.removeEventListener("playing", play); v.removeEventListener("ended", done); v.removeEventListener("error", done); document.removeEventListener("visibilitychange", back); v.pause(); if (s) { s.fade.gain.setTargetAtTime(0, ac.currentTime, 0.08); s.stop(ac.currentTime + 0.5); } };
  }, [on]);
  return <div className={"preview" + (on ? " on" : "")}><video ref={film} src={src.current} muted playsInline preload="auto" disablePictureInPicture tabIndex={-1} aria-hidden="true" />{on && <Skip />}</div>;
}
