// 敵とのやりとり: Bout（foe.js）で起きたことを、絵・音・文字にする。バーのある歌（Battle）と自分の歌（Fight）で同じものを使う
import React, { useEffect } from "react";
import { Flame, ShieldCheck, Flag } from "lucide-react";
import { KNEEL, STAND, DANGER, FINISH } from "./foe";
import { PALS } from "./pals";
import { Coach, LESSON, usedFin } from "./coach";
import { Face, art, named, widthOf } from "./ui";

// 出来事を見せるまでの遅れ（ミリ秒）。歌の光が敵に届いてから、敵が動く
const LATE = { aid: 200, counter: 640, flinch: 440, kneel: 520, lose: 520, rage: 760, ready: 260 };
// [上の小さな文, 大きな文, 見せる長さ, 種類]。{foe} = 敵の名前、{move} = 技の名前
const SAY = {
  first: ["{foe}の先制攻撃", "{move}", 1500, "bad"], hit: ["{move}", "くらった", 1100, "bad"], crit: ["{move}", "急所に当たった", 1300, "bad"], guard: ["{move}", "声で防いだ", 1100, "good"],
  parry: ["{move}", "はね返した！", 1200, "best"], evade: ["{move}", "ひらりとかわした", 1100, "good"], counter: ["{foe}の", "カウンター", 1100, "bad"], dodge: ["{foe}に", "かわされた", 900, "calm"],
  flinch: ["{foe}が", "ひるんだ！", 1000, "best"], rage: ["{foe}が", "怒りだした", 1400, "bad"], break: ["{foe}の技を", "打ち消した！", 1000, "best"], lead: ["歌の力がたまった", "先手をとった", 1300, "best"],
  stand: ["もう一度", "声が出る", 1300, "best"], big: ["{move}", "のみこまれた", 1500, "bad"], watch: ["{foe}は", "様子を見ている", 1000, "calm"],
};
const RIGHT = 0.35, LEFT = -0.35; // 音の左右。敵は右、主人公は左

export class Clash {
  // scene = () => 舞台、se = 効果音、foe = 敵の名前
  constructor({ bout, se, scene, foe, coach = new Coach() }) { Object.assign(this, { bout, se, scene, foe, coach, me: bout.me, queue: [], say: null, id: 0, pulse: 0, called: 0 }); bout.slow = coach.needs("guard"); }
  // 歌が、はじめて敵に届いたとき。上手かどうかは問わない。ほかの知らせが出ている間は待ち、間があいたら、次に届いたときに言う
  landed() { if (this.coach.needs("hit")) this.hitAt = performance.now(); }
  // 必殺技を出した
  fired() { this.coach.done("fin"); usedFin(); }
  // 毎回呼ぶ。起きたことを順に見せて、いま見せたものを返す
  react(now = performance.now()) {
    const b = this.bout;
    for (const e of b.news()) this.queue.push({ ...e, at: now + (LATE[e.kind] || 0) });
    const due = this.queue.filter((e) => e.at <= now);
    if (due.length) { this.queue = this.queue.filter((e) => e.at > now); due.forEach((e) => this.show(e, now)); }
    if (!this.queue.length) this.me = b.me;
    // busy = 帯がかくれている間（合図や、本音の文）。見えないうちに、教えたことにしない
    const free = !b.kneel && !b.lost && !b.warn && !this.queue.length && now > (this.say?.till || 0) && !this.busy;
    // はじめて防げたときのひとことは、帯に見えている時間がたりるまで、教えたことにしない（かくれたり、次の知らせに消されたりしたら、もう一度言う）
    const o = this.praise;
    if (o) {
      if (!this.busy && this.say?.id === o.id && now < this.say.till) o.seen += Math.min(200, Math.max(0, now - (o.last ?? now)));
      o.last = now;
      if (o.seen >= 1400) { this.praise = null; this.coach.done("guard"); b.slow = false; }
      else if (now - o.at > 9000) this.praise = null; // 時間がたちすぎたら、次に防げたときに言う
      else if (free) { this.tell(...LESSON.guard, 2200, "good mate"); o.id = this.id; }
    }
    if (free && !this.praise && this.hitAt && now - this.hitAt < 3500 && this.coach.needs("hit")) { this.hitAt = 0; this.coach.done("hit"); this.tell(...LESSON.hit, 2400, "mate"); }
    else if (free && !this.praise && this.wait) { const { words, at } = this.wait; this.wait = null; if (now - at < 12000) this.tell(...words); }
    // 力が満ちたのに、まだ一度も必殺技を出していない人には、間をおいて、もう一度知らせる
    else if (b.ready && free && !this.praise && this.coach.needs("fin") && (this.hint?.() ?? true) && this.called < 3 && now - (this.calledAt || -1e6) > 9000) { this.called++; this.calledAt = now; this.tell(...LESSON.fin, 2600, "best"); }
    // 倒れそうなときの、心臓の音
    if (!b.lost && (b.kneel || b.me <= b.max * DANGER) && now - this.pulse > (b.kneel ? 640 : 1050)) { this.pulse = now; this.se.play("heart", { vol: b.kneel ? 1 : 0.7 }); }
    return due;
  }
  show(e, now) {
    const s = this.scene?.(), se = this.se, hurt = e.n ? Math.min(1, e.n / (this.bout.max * 0.26)) : 0, to = { pan: LEFT }, from = { pan: RIGHT };
    if (e.n) this.me = Math.max(0, this.me - e.n);
    const land = () => (e.n ? setTimeout(() => this.scene?.()?.hurt(hurt), 170) : 0);
    ({
      warn: () => se.play("warn", { ...from, rate: Math.max(0.78, 1.86 / this.bout.warn?.sec || 1) }),
      first: () => { s?.foe("strike"); se.play("first", to); land(); },
      hit: () => { s?.foe("strike"); se.play(hurt > 0.7 ? "heavy" : "blow", to); land(); },
      crit: () => { s?.foe("strike"); se.play("heavy", to); land(); },
      guard: () => { s?.foe("strike"); s?.play("guard"); se.play("guard", { ...to, at: 0.13 }); },
      parry: () => { s?.play("guard"); s?.foe("stagger"); se.play("parry", to); },
      evade: () => { s?.foe("strike"); s?.play("evade"); se.play("evade", to); },
      counter: () => { s?.foe("counter"); se.play("counter", to); land(); },
      dodge: () => { s?.foe("dodge"); se.play("miss", from); },
      flinch: () => { s?.foe("stagger"); se.play("flinch", from); },
      break: () => { s?.foe("stagger"); se.play("flinch", from); },
      rage: () => { s?.foe("rage"); se.play("rage", from); },
      lead: () => se.play("good", to),
      ready: () => se.play("ready", { ...to, gap: 1 }),
      big: () => { s?.foe("strike"); se.play("big"); land(); },
      kneel: () => se.play("kneel", to),
      stand: () => { s?.play("guard"); se.play("stand", to); },
      lose: () => se.play("lose"),
      aid: () => { if (e.by === "riku") { s?.foe("stagger"); se.play("hit3", { rate: 0.8 }); } else { s?.play("guard"); if (e.by === "lolo") s?.lend(); se.play(e.by === "ai" ? "stand" : "good", to); } },
    })[e.kind]?.();
    let say = SAY[e.kind];
    if (this.coach.needs("guard") && ["guard", "parry", "hit", "crit"].includes(e.kind)) { // はじめて防げるまで
      const ok = e.kind === "guard" || e.kind === "parry";
      say = ok ? [...LESSON.guard, 2200, "good mate"] : [LESSON.miss, say[1], 1700, "bad"]; if (ok) this.praise = { at: now, seen: 0, id: this.id + 1 }; else { this.praise = null; this.coach.tried("guard"); } this.bout.slow = this.coach.needs("guard");
    }
    if (e.kind === "aid") { const p = PALS[e.by]; this.say = { id: ++this.id, text: [p.name + "の", p.big], n: 0, till: now + 1700, tone: "best", by: e.by, after: { lolo: "歌の力がたまった", riku: `${e.move || "技"}を止めた`, ai: "声が戻った" }[e.by] }; }
    if (say) this.say = { id: ++this.id, text: say.slice(0, 2).map((x) => x.replace("{foe}", this.foe).replace("{move}", e.move || "")), n: e.n || 0, till: now + say[2], tone: say[3] };
  }
  // いそがない知らせ。ほかの知らせが終わって、帯があいてから出す
  mention(...words) { this.wait = { words, at: performance.now() }; }
  // 戦いの出来事のほかに、帯で伝えること
  tell(small, big, ms = 1600, tone = "calm") { this.say = { id: ++this.id, text: [small, big], n: 0, till: performance.now() + ms, tone }; }
  get menace() { const w = this.bout.warn; return w ? 0.22 + 0.78 * Math.min(1, w.rest / w.sec) : 0; }
  // 画面に出すもの
  view(now = performance.now()) {
    const b = this.bout, w = b.warn, k = b.kneel;
    return {
      me: this.me, max: b.max, power: b.power, ready: b.ready, peril: b.me <= b.max * DANGER, rage: b.rage, foe: this.foe, point: b.ready && !k && this.coach.needs("fin"),
      warn: w && { move: w.move, heavy: w.heavy, left: Math.max(0, w.left / w.sec), voice: Math.min(1, w.voice / w.need), lesson: this.coach.needs("guard") },
      kneel: k && { left: k.left / KNEEL, voice: Math.min(1, k.voice / STAND) },
      say: this.say && now < this.say.till ? this.say : null,
    };
  }
}

// 舞台の下の帯: 敵の技の予告、結果、ひざをついたとき。hide = ほかの大事な文が出ているとき
export function Band({ v, hide }) {
  if (!v || hide) return null;
  const { kneel, say, warn } = v;
  if (kneel) return <div className="keepon clash kneel" role="alert"><small>まだ終わっていない</small><b>声を出して立ち上がれ</b><i><u style={{ width: kneel.voice * 100 + "%" }} /></i></div>;
  if (say) return <div key={say.id} className={"keepon clash said " + say.tone + (say.by ? " aid" : "")} role="status">{say.by && <img src={art(say.by === "lolo" ? say.by : say.by + "_aid")} alt="" className={say.by} />}<div className="row"><small>{say.text[0]}</small><b>{say.text[1]}{!!say.n && <em>−{say.n}</em>}</b>{say.after && <span>{say.after}</span>}</div></div>;
  if (warn) return <div className={"keepon clash warn" + (warn.voice >= 1 ? " safe" : "")} style={{ "--left": warn.left }}><div className="row"><small>{v.foe}の</small><b>{warn.move}</b></div><i><u style={{ width: warn.voice * 100 + "%" }} /></i><p>{warn.voice >= 1 ? <><ShieldCheck size={18} aria-hidden="true" />防げる</> : warn.lesson ? <><em className="coach">ロロ</em>{LESSON.warn}</> : "声を切らすな"}</p></div>;
  return null;
}
// 歌に答える、敵やとなりの人のひとこと。x = words.js の Talk.view()、foe = 敵の名前
export const Say = ({ x, foe }) => (x ? <div key={x.id} className={"keepon talk" + (x.who ? " mate" : "")} role="status"><small>{x.who || foe}{x.ai && <i className="byai">AI</i>}</small><b>{x.text}</b></div> : null);
// 主人公の帯: 顔・名前・HPと、必殺技のボタン。mark = 押すと「ここからサビ」になるとき
export function Vital({ hero, name, lv, st, v, hue, mark, onFire }) {
  const me = v?.me ?? st.hp, max = v?.max ?? st.hp, power = v?.power ?? 0, ready = !!v?.ready || mark, w = (me / max) * 100 + "%";
  return (
    <div className={"vital" + (v?.peril ? " down" : "")}>
      <Face hero={hero} />
      <div className="who" style={{ "--n": Math.max(1, widthOf(name)) }}><b><span>{name}</span><small>Lv.{lv}</small></b><em>HP {me}<small>/{max}</small></em><i role="meter" aria-label="自分のHP" aria-valuemin="0" aria-valuemax={max} aria-valuenow={me}><s style={{ width: w }} /><u style={{ width: w }} /></i></div>
      <button type="button" className={"fin" + (ready ? " ready" : "") + (mark ? " mark" : "") + (v?.point && !mark ? " point" : "")} style={{ "--c": (FINISH[hue] || FINISH.none)[1], "--p": mark ? 1 : power / 100 }} aria-disabled={!ready} aria-label={mark ? "ここからサビ" : `必殺技（歌の力 ${Math.round(power)}%）`} onClick={() => ready && onFire?.()}>
        {mark ? <Flag size={18} aria-hidden="true" /> : <Flame size={18} aria-hidden="true" />}<span>{mark ? "サビで押す" : "必殺技"}</span>
      </button>
    </div>
  );
}
// パソコンでは、スペースかEnterでも必殺技を出せる
export function useFire(on, fire) {
  useEffect(() => {
    if (!on) return;
    const f = (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat && !e.target.closest?.("button, input, a")) { e.preventDefault(); fire(); } };
    addEventListener("keydown", f); return () => removeEventListener("keydown", f);
  }, [on]);
}
// 必殺技の、歌の題の一枚
export const FinishCut = ({ hero, title, hue }) => { const [name, color] = FINISH[hue] || FINISH.none; return <div className="cutin finishcut" style={{ "--c": color }} role="status"><img src={art(hero)} alt="" className={hero} /><div><small style={{ "--n": widthOf(title) }}>{named(title)}</small><b>{name}</b></div></div>; };
// 倒れそうなときの、赤いふち
export const Danger = ({ v }) => (v?.peril || v?.kneel ? <div className={"danger" + (v.kneel ? " deep" : "")} aria-hidden="true" /> : null);
// 戦いの前の、向かい合う一枚
export const Versus = ({ hero, name, foe, art: img }) => <div className="versus" role="status" aria-label={`${name} 対 ${foe}`}><div className="you"><img src={art("sing_" + hero.slice(-1))} alt="" /><b style={{ "--n": widthOf(name) }}>{name}</b></div><div className="it"><img src={art(img)} alt="" /><b style={{ "--n": widthOf(foe) }}>{foe}</b></div><strong aria-hidden="true">いざ</strong></div>;
// 負けたとき
export const Fell = () => <div className="fell" role="alert"><b>声を持っていかれた</b></div>;
