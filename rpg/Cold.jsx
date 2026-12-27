// 第1話の、いちばんはじめ。戦いの途中から始まり、決着の前に切れる。点数も勝ち負けもない。声は、出ているかどうかだけを見て、録音しない
import React, { useEffect, useRef, useState } from "react";
import { FastForward, Mic } from "lucide-react";
import { Stage } from "./Stage";
import { Ear } from "./ear";
import { Se } from "./se";
import { amb } from "./amb";
import { still } from "./config";
import { microphone } from "../Player";
import { noMic, once } from "./tally";
import { image, needed, seen } from "./queue";
import { night } from "./later";
import { Coming, tallScreen, told } from "./ui";

const NEED = [0.45, 0.7]; // 声が合わせて何秒たまったら届くか（1回目・2回目）。大きさは問わない
const LOOK = { hp: 1, boss: true, foe: "foe-thirty", stage: "shop", pale: 1, down: false, voice: 0, menace: 0, rage: false, eat: 0, chorus: 0 };
export function Cold({ hero, onDone }) {
  const [at, setAt] = useState("wait"), [ear, setEar] = useState("off"), [fill, setFill] = useState(0), [error, setError] = useState(""); // at: wait → open → call → burst → again → rise → white。ear: off → ask → on
  const view = useRef({ ...LOOK, hero }), scene = useRef(), run = useRef(null), now = useRef("wait"), timers = useRef([]), gone = useRef(false);
  const look = (x) => Object.assign(view.current, x), go = (x) => { now.current = x; setAt(x); }, after = (ms, f) => timers.current.push(setTimeout(f, ms));
  const play = (name, o) => (run.current?.se || amb.fx)?.play(name, o);
  const shut = () => { const r = run.current; run.current = null; if (!r) return; clearInterval(r.timer); r.stream?.getTracks().forEach((t) => t.stop()); r.ctx?.close(); };
  const leave = (how) => { if (gone.current) return; gone.current = true; once("cold:" + how); onDone(); };
  // 絵がそろったら始める。そろわないとき（電波がないなど）と、動きをひかえる設定のときは、つぎの映像へ
  useEffect(() => {
    if (still()) return void onDone();
    let off; const list = night(hero); amb.leave();
    needed(list.map((n) => image(n, "high")), 9000).then(() => { if (off) return; if (!list.every(seen)) return onDone(); go("open"); });
    return () => { off = true; timers.current.forEach(clearTimeout); shut(); amb.leave(); };
  }, []);
  useEffect(() => {
    if (at === "open") { // にらみあい → 敵の一撃 → ひざをつく
      if (scene.current) scene.current.low = 150; amb.scene("street", true, "boss");
      after(500, () => { scene.current?.foe("rage"); play("rage", { pan: 0.35 }); });
      for (let i = 1; i <= 12; i++) after(1300 + i * 80, () => look({ menace: i / 12 }));
      after(1300, () => play("warn", { pan: 0.35, rate: 1.5 }));
      after(2500, () => { look({ menace: 0 }); scene.current?.foe("strike"); play("heavy", { pan: -0.35 }); });
      after(2680, () => scene.current?.hurt(1));
      after(3150, () => { look({ down: tallScreen() ? 2 : 3 }); /* 横長の画面では、ひざをつくと見えなくなる */ play("kneel", { pan: -0.35 }); });
      after(3900, () => go("call"));
    }
    if (at === "burst") { // 声が届く。町に、いっときだけ色が戻る
      look({ down: false, voice: 1, pale: 0, chorus: 1 }); scene.current?.play("attack"); play("sabi");
      after(260, () => { scene.current?.hit(200); scene.current?.foe("stagger"); play("crit", { pan: 0.35 }); });
      after(900, () => look({ voice: 0 }));
      after(2500, () => { look({ pale: 1, chorus: 0, rage: true }); scene.current?.foe("rage"); play("rage", { pan: 0.35, gap: 0 }); });
      after(3300, () => look({ eat: 1 }));
      after(3700, () => go("again"));
    }
    if (at === "rise") { // 光が集まって、放つ直前に、音も絵も消える
      look({ eat: 0, rage: false, down: false, voice: 0.8 }); scene.current?.finish("#ffd98a"); play("finish");
      after(690, () => { amb.leave(); shut(); go("white"); });
    }
    if (at === "white") after(4300, () => leave("end"));
  }, [at]);
  // 声を待っている間だけ、心臓の音
  useEffect(() => { if (at !== "call") return; const f = () => play("heart", { vol: 0.9 }), id = setInterval(f, 900); f(); return () => clearInterval(id); }, [at]);
  const land = () => { setFill(0); if (run.current) run.current.sec = 0; if (now.current === "call") go("burst"); else if (now.current === "again") go("rise"); };
  async function listen() {
    if (run.current) return;
    const r = (run.current = { sec: 0 }); setError(""); setEar("ask"); amb.leave();
    try { r.ctx = new AudioContext(); await r.ctx.resume(); r.stream = await microphone(); } catch { if (run.current === r) { shut(); noMic(); setEar("off"); setError("マイクを使えません。下のボタンで進めます。"); } return; }
    if (run.current !== r) return r.stream.getTracks().forEach((t) => t.stop());
    r.se = new Se(r.ctx, 0.62); const e = new Ear(r.ctx, r.stream, { gate: 0.004 }); setEar("on");
    r.timer = setInterval(() => {
      const got = e.read().filter((s) => Number.isFinite(s.pitch)).length, k = now.current === "call" ? 0 : now.current === "again" ? 1 : -1;
      if (k < 0) return void (r.sec = 0);
      r.sec += got * 0.04; look({ voice: got ? 0.7 : 0 }); setFill(Math.min(1, r.sec / NEED[k]));
      if (r.sec >= NEED[k]) { once("cold:voice"); land(); }
    }, 60);
  }
  // 画面を離れている間は、聞かない
  useEffect(() => { const f = () => run.current?.ctx?.[document.hidden ? "suspend" : "resume"]?.(); document.addEventListener("visibilitychange", f); return () => document.removeEventListener("visibilitychange", f); }, []);
  const asks = at === "call" || at === "again";
  return (
    <div className={"rpg coldopen is-" + at}>
      {at === "wait" ? <Coming /> : <Stage read={() => view.current} api={scene} names={["foe-thirty", "stage-shop", "sing_" + hero.slice(-1)]} />}
      {asks && <div className="cry" key={at}>
        <h2>{at === "call" ? "声を出して" : "もう一度"}</h2>
        {ear === "on" ? <i className="fill" style={{ "--w": fill }} role="img" aria-label="声のたまり具合" /> : null}
        <p role={error ? "alert" : undefined}>{told(error || (ear === "on" ? "「あー」と声を出すだけで届きます。" : at === "call" ? "小さな声で大丈夫です。録音はしません。" : ""))}</p>
        <div className="acts">{ear !== "on" && !error && at === "call" && <button className="go" disabled={ear === "ask"} onClick={listen}><Mic size={20} />声を出す</button>}<button className={ear === "on" || (at === "call" && !error) ? "quietbtn" : "go"} onClick={land}>{at === "call" ? "声を出さずに立ち向かう" : "力をこめる"}</button></div>
      </div>}
      {at === "white" ? <button className="after" onClick={() => leave("end")} aria-label="少し前のこと。押すと先へ進む"><span>少し前のこと。</span></button>
        : at !== "wait" && at !== "rise" && <button className="skipall" onClick={() => leave("skip")}><FastForward size={17} aria-hidden="true" />飛ばす</button>}
    </div>
  );
}
