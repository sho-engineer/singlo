// サビどろぼう: 表紙、物語、道場、戦い、町をつなぐ
import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, SlidersHorizontal, CloudDownload, LogIn } from "lucide-react";
import { STEPS, EPISODES, MADE, TITLE, firstOf, lastOf } from "./story";
import { load, moved, store, progress } from "./save";
import { aim, bring } from "./slots";
import { dropLine } from "./line";
import { SONGS } from "./songs";
import { amb } from "./amb";
import { townTune } from "./bgm";
import { TAPES } from "./townmap";
import { BOXES, boxOf, outOf, calm as hide } from "./outside";
import { ITEMS, levelOf, nameOf } from "./hero";
import { KEEP } from "./voice";
import { useCloud } from "./useCloud";
import { loaded, pages, fonts, calm, ahead, reel, fought, faces, useReady } from "./later";
import { settle, later } from "./queue";
import { dress } from "./config";
import * as tally from "./tally";
import { here } from "./watch";
import { forgets } from "./mic";
import * as shop from "./shop";
import { FREE, retell } from "./poll";
import { duelOf, letterIn } from "./letter";
import * as turn from "./back";
import { start as watchNet } from "./again";
import { Before } from "./Before";
import { agreed, agree, PAGE } from "./agree";
import { Backdrop, Coming, art } from "./ui";
import "./font/first.css";
import "./rpg.css";
import "./scenes.css";

const DRY = STEPS.findIndex((s) => s.id === "e2nine"); // この場面で、雨があがる
const AWAY = { e2store: ["riku"], e2hole: ["riku"], e3ai: ["ai"], e3deep: ["ai"] }; // 物語でいっしょにいる人は、町に立っていない
const OFFLINE = ["インターネットに", "接続されていません"], FORGET = ["進行状況を", "この端末に保存できません"];
// 表紙の、うしろの人たち。遊びはじめに要るものを読んでから、そっと出す。表紙を離れたら、読みかけはやめる
function Side({ n, on }) {
  const img = useRef(null);
  useEffect(() => { const i = img.current; return () => { if (!i.complete) i.removeAttribute("src"); }; }, []);
  return <img ref={img} className={"p-" + n} src={on ? art(n) : undefined} alt="" fetchPriority="low" onLoad={(e) => e.currentTarget.classList.add("in")} />;
}
const PAID = new URLSearchParams(location.search).get("paid"); // 支払いの画面から帰ってきた（no = やめた）
export function Rpg({ exit }) {
  const [save, setSave] = useState(load), [dare, setDare] = useState(() => letterIn(location.search)), [view, setView] = useState(dare ? "letter" : PAID ? "shop" : "title"), [paid, setPaid] = useState(PAID), [lesson, setLesson] = useState(null), [got, setGot] = useState(null), [home, setHome] = useState(null), [mode, setMode] = useState("story"), [ended, setEnded] = useState(1), [gate, setGate] = useState(null); // home = 戻る先（title = 表紙、menu = えらぶ画面、なし = 町）、mode = えらんでいる遊びかた、gate = 同意のあとにすること
  const latest = useRef(save), sky = useCloud(), via = useRef("title"), signup = useRef(false), [P, setP] = useState(loaded), [lost, setLost] = useState(null), [wild, setWild] = useState(null), told = useRef(null), [beat, setBeat] = useState(false), duel = useMemo(() => dare && duelOf(dare, levelOf(latest.current.xp).level), [dare]); // dare = 届いた挑戦状の番号、duel = その相手、beat = 勝ったか、wild = 町の外で戦っている相手、told = 町にもどったとき、はじめに出すせりふ、via = 引き継ぎの画面から、戻る先。P = 表紙のほかの画面
  // ログインしている人だけ: アカウントのデータと合わせる。置きかわったら、新しい続きで表紙から
  useEffect(() => {
    const take = () => { const s = load(); latest.current = s; setSave(s); setView((v) => (["account", "letter", "menu", "shop"].includes(v) ? v : "title")); }, look = () => { if (!document.hidden && moved()) take(); };
    sky.start(take); addEventListener("storage", look); addEventListener("pageshow", look); document.addEventListener("visibilitychange", look); // ほかのタブで進んでいたら、このタブも、その続きから
    return () => { sky.rest(); removeEventListener("storage", look); removeEventListener("pageshow", look); document.removeEventListener("visibilitychange", look); };
  }, []);
  // 条件を満たした装備は、その場で手に入る
  const put = (patch) => {
    const s = { ...latest.current, ...patch }, gift = [["mic2", s.tapes.length >= TAPES.length], ["wear2", Object.values(s.stars).reduce((a, b) => a + b, 0) >= 3], ["charm3", s.best >= firstOf(2)], ["wear4", s.boxes.length >= BOXES.length]].filter(([id, ok]) => ok && !s.items.includes(id)).map(([id]) => id);
    if (gift.length) { s.items = [...s.items, ...gift]; setGot(ITEMS[gift[0]].name); }
    for (let k = latest.current.best; k < s.best; k++) tally.hit("did:" + STEPS[k].id);
    latest.current = s;
    store(s);
    setSave(s);
  };
  const [board, setBoard] = useState(false), hush = board || ["closing", "card", "play"].includes(view); // 物語の場面・話の終わりと始まりの映像・町で開いた板の上には、知らせを出さない。閉じるまで待つ
  useEffect(() => { if (!got || hush) return; const id = setTimeout(() => setGot(null), 3600); return () => clearTimeout(id); }, [got, hush]);
  useEffect(() => { tally.begin(latest.current.best); if (dare) tally.hit("duel:open"); retell(); dress(); shop.trial(); document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; amb.leave(); }; }, []);
  useEffect(() => here(["play", "bossask"].includes(view) ? STEPS[save.at].id : ["menu", "episodes"].includes(view) ? "title" : ["town", "karaoke", "dojo", "title"].includes(view) ? view : "other"), [view, save.at]);
  // 表紙が出たら、ほかの画面と書体を読む。遊んでいる間は、次の場面の絵も先に読む
  const fetchPages = () => pages().then((m) => setP(() => m), setLost);
  if (lost && view !== "title") throw lost; // 読めなかったときは、受け皿の画面へ
  const [rest, setRest] = useState(false); // 表紙がそろったか。曲とロロの声は、そのあとで読む
  useEffect(() => { let off; const hero = document.querySelector(".p-hero"); (hero ? Promise.race([settle(hero), new Promise((r) => setTimeout(r, 4000))]) : Promise.resolve()).then(() => off || requestAnimationFrame(() => off || fetchPages())); const end = calm(() => { setRest(true); later(fonts); }); return () => { off = true; end(); }; }, []); // 主人公の絵が先。押されたら、待たずに読む
  useEffect(() => { if (view !== "title" && !P) { setLost(null); fetchPages(); } }, [view]);
  useEffect(() => { const at = save.at; return calm(() => { if (!at) reel(save.hero); for (const s of STEPS.slice(at, at + 3)) ahead(s, save.hero); }); }, [save.at, save.hero]);
  const step = STEPS[save.at], over = save.best >= STEPS.length, started = save.best > 0, fresh = !over && step.ep > 1 && save.at === firstOf(step.ep) && save.best === save.at, flags = STEPS.slice(0, save.best).map((s) => s.id), full = { ...save, flags }, rain = save.at <= DRY && !over, tune = townTune(save.best, firstOf(2)), locked = !over && step.ep > FREE && !save.asked;
  // 第2話からは、アンケートに答えた人だけ。答えるのは一度でよい
  const asked = useRef(null), unlock = (ep, f) => { if (ep <= FREE || latest.current.asked) return f(); asked.current = { ep, f, town: view === "town" }; setView("ask"); };
  // 音: 触れた瞬間から鳴らせる。場面の音は、物語と曲えらびでは、その画面が決める
  useEffect(() => { const f = () => amb.wake(), g = () => amb.wake(true), on = [["pointerdown", f], ["keydown", f], ["pointerup", g], ["touchend", g], ["click", g]], o = { capture: true, passive: true }; for (const [k, h] of on) addEventListener(k, h, o); return () => { for (const [k, h] of on) removeEventListener(k, h, o); }; }, []);
  useEffect(() => {
    if (view === "title") amb.scene("dawn", false, started || rest ? "title" : null); // はじめての人は、絵がそろってから曲を読む
    else if (["menu", "episodes"].includes(view)) amb.scene("dawn", false, "title");
    else if (view === "card" || !P) amb.scene("dawn", false); // 題字は、波の音だけで
    else if (["craft", "library", "status", "save", "feedback", "ask", "shop"].includes(view)) amb.scene("room", rain, home ? "title" : tune);
    else if (view === "play" && step.type === "puzzle" && !["voice", "knock"].includes(step.kind)) amb.scene(step.bg, rain, "night");
    else if (view === "dojo" || (view === "play" && !["story", "battle"].includes(step.type))) amb.leave();
  }, [view, save.at, P, rest]);

  // スマホの「戻る」と Esc。閉じるものがない画面では、えらぶ画面へ。歌ったあとの、まだしまっていない所では、なにもしない
  const spot = useRef({}); spot.current = { inside: view !== "title" || !!gate, stay: ["play", "duel", "wild", "karaoke"].includes(view) };
  useEffect(() => turn.start({ inside: () => spot.current.inside, otherwise: () => { if (!spot.current.stay) { setHome(null); setView("menu"); } } }), []);

  // 端末からの知らせ: 圏外になった・この端末には保存できない。歌っている間は出さない
  const [tip, setTip] = useState(() => (window.rpgForget ? FORGET : null)), quiet = spot.current.stay || ["title", "bossask"].includes(view);
  useEffect(() => { const a = turn.once(), b = watchNet((off) => setTip(off ? OFFLINE : null)); return () => { a(); b(); }; }, []);
  useEffect(() => { if (!tip || quiet || got) return; const id = setTimeout(() => setTip(null), 5000); return () => clearTimeout(id); }, [tip, quiet, got]);

  // 話の頭なら、題字から
  const goTo = (at) => unlock(STEPS[at].ep, () => { dropLine(); put({ at, best: Math.max(latest.current.best, at) }); setView(at === 0 ? (latest.current.best > 0 || !fought() ? "cold" : "opening") : at === firstOf(STEPS[at].ep) ? "card" : "play"); }); // 第1話の前には、冒頭の戦いと、はじまりの映像。はじめての人には戦いを一度だけ、読み返すときは毎回
  // 次の場面へ。place がある場面は、町を歩いてその場所へ行くと始まる
  const sent = useRef(null), next = () => {
    const s = latest.current, at = s.at + 1, ep = STEPS[s.at].ep;
    put({ at: Math.min(at, STEPS.length - 1), best: Math.max(s.best, at) });
    if (at >= STEPS.length || STEPS[at].ep !== ep) { setEnded(ep); return setView("closing"); }
    if (STEPS[at].place) sent.current = at; // 町に出る前に、次のミッションを見せる
    setView(STEPS[at].place ? "town" : STEPS[at].boss ? "bossask" : "play");
  };
  const pass = (id, level) => { const s = latest.current, had = s.stars[id] || 0; if (level > had) put({ stars: { ...s.stars, [id]: level }, xp: s.xp + 20 * (level - had) }); };
  const note = (id) => id && !latest.current.clues.includes(id) && put({ clues: [...latest.current.clues, id] });
  // 戦いの結果をしまう。経験値（キャラクター）と、測った歌声の記録（本人）は別々に残す。バーのある歌と、自分の歌の記録も混ぜない
  const keep = (id, r) => {
    if (id && STEPS.some((x) => x.id === id)) tally.hit((r.won ? "win:" : "lose:") + id);
    tally.hit("song:" + ({ own: "own", bar: "minna", learned: "game" }[r.last?.kind] || "quiet")); if (r.last) { tally.once("sang"); if (r.size) tally.hit("size:" + r.size); } if (r.duo && r.last) tally.hit("duo");
    const s = latest.current, key = r.entry && Object.keys(SONGS).find((k) => SONGS[k].id === r.entry.sid);
    put({ xp: s.xp + r.gain.xp, coin: s.coin + r.gain.coin, log: r.entry ? [...s.log, r.entry].slice(-KEEP) : s.log, open: r.open ? [...s.open, r.open].slice(-100) : s.open, won: r.won && id ? { ...s.won, [id]: true } : s.won,
      foes: r.foes?.length ? [...new Set([...s.foes, ...r.foes])] : s.foes, last: r.last || s.last, learned: key && !s.learned.includes(key) ? [...s.learned, key] : s.learned });
  };
  const resume = (s = latest.current) => { const x = STEPS[s.at]; if (s.best >= STEPS.length) return setView("town"); if (x.place) sent.current = s.at; unlock(x.ep, () => setView(x.ep > 1 && s.at === firstOf(x.ep) && s.best === s.at ? "card" : x.place ? "town" : "play")); }; // 久しぶりに開いた人にも、次のミッションを先に見せる
  const reopen = (i) => { const s = bring(i, latest.current); if (!s) return; dropLine(); latest.current = s; store(s); setSave(s); told.current = sent.current = null; setHome(null); resume(s); }; // 自分で残したセーブから
  const equip = (slot, id) => put({ equip: { ...latest.current.equip, [slot]: id } });
  const account = (from, first = false) => { via.current = from; signup.current = first; setView("account"); }; // first = はじめて預ける人
  const back = () => { setView(home || "menu"); setHome(null); }, cover = () => { setHome(null); setView("title"); }, visit = (v) => { setHome("menu"); setView(v); }, town = () => { setLesson(null); setView("town"); }, walked = flags.includes("down"); // walked = 町を歩けるようになったか

  // 町の外のノイズと戦う。しりぞいたら、もとの道へ戻る
  const flee = (sec) => { hide(wild.id, sec); town(); };
  const wildEnd = (r) => {
    if (r.stay) { keep(wild.id, r); if (r.won) tally.hit("wild"); return put({ damage: { ...latest.current.damage, [wild.id]: r.won ? 1 : r.left } }); }
    if (r.dojo) { hide(wild.id, 20); return setView("dojo"); }
    if (!r.won) return flee(60);
    told.current = [["", `${wild.enemy}がほどけた。`], ["", wild.after[0]], ["lolo", wild.after[1]]]; flee(240);
  };
  // 届いた挑戦状。町の進みとは別で、勝っても物語の場面は進まない
  const duelEnd = (r) => {
    if (r.stay) { keep(duel.id, r); if (r.won) tally.hit("duel:win"); return put({ damage: { ...latest.current.damage, [duel.id]: r.won ? 1 : r.left } }); }
    if (r.dojo) return setView("dojo");
    if (r.won) { setBeat(true); return setView("letter"); }
    if (r.skipped) story();
  };
  // 挑戦状を閉じて、物語へ。はじめての人は第1話、遊んでいる人は続きから。住所も、ふつうのものにもどす
  const shut = () => { setDare(null); setBeat(false); history.replaceState(history.state, "", "/app/"); }, begin = () => { tally.once("start"); goTo(0); },
    story = () => { tally.hit("duel:next"); shut(); if (latest.current.best > 0) { setHome(null); return resume(); } begin(); };
  const before = gate && <Before onNo={() => setGate(null)} onYes={() => { agree(); setGate(null); gate(); }} />;
  const enter = (f) => (agreed() ? f() : setGate(() => f)); // 遊びはじめる前に、一度だけ同意をもらう
  const mark = (kind) => save.at === save.best && tally.mark(kind, step.id); // 場面のどこまで来たか。はじめて通るときだけ
  const ready = useReady(view === "play" ? faces(step, save.hero) : []);
  const done = EPISODES.slice(0, MADE).filter((_, i) => save.best > lastOf(i + 1)).length, riddle = done ? EPISODES[done - 1][4] : ""; // いまの謎
  let page = null;
  if (view !== "title" && !P) return <div className="rpg waiting"><Coming /></div>;
  if (!ready) return <div className="rpg waiting"><Coming /></div>;
  if (view === "cold") page = <P.Cold hero={save.hero} onDone={() => { fought(true); setView("opening"); }} />;
  else if (view === "opening") page = <P.Opening hero={save.hero} onDone={() => setView("card")} />;
  else if (view === "card") page = <P.Card key={step.ep} ep={step.ep} onDone={() => setView(step.place ? "town" : "play")} />;
  else if (view === "closing") page = <P.Closing ep={ended} save={save} locked={locked} onNext={() => unlock(step.ep, () => setView("card"))} onTown={town} onShop={() => { via.current = "closing"; setView("shop"); }} onKeep={sky.state === "out" && forgets() ? () => account("town", true) : null} />;
  else if (view === "play" && step.type === "puzzle") page = <P.Puzzle key={save.at} step={step} onSolve={() => { if (save.best <= save.at) put({ xp: latest.current.xp + 15 }); note(step.clue); next(); }} onExit={back} />;
  else if (view === "play" && step.type === "dojo") page = <P.Dojo key={save.at} save={save} onPass={pass} only={step.lesson} onBack={back} onNext={next} />;
  else if (view === "play" && step.type === "story") page = <P.Story key={save.at} step={step} name={nameOf(save)} named={!!save.name} onName={(n) => put({ name: n })} hero={save.hero} song={save.last?.title} clues={save.clues} rain={rain} tune={tune} onClue={note} onDone={next} onExit={back} />;
  else if (view === "play" && step.type === "hum") page = <P.Hum key={save.at} step={step} onDone={(voice) => { if (voice) put({ voice: { ...voice, at: Date.now() } }); next(); }} onExit={back} />;
  else if (view === "play" && step.type === "count") page = <P.Count key={save.at} step={step} onDone={next} onExit={back} />;
  else if (view === "play" && step.type === "book") page = <P.Book key={save.at} step={step} save={save} onDone={(id) => { if (id) put({ fav: id }); next(); }} onExit={back} />;
  else if (view === "play" && step.type === "guess") page = <P.Guess key={save.at} step={step} save={save} onDone={(text) => { if (text) put({ guess: { ...latest.current.guess, [step.id]: { text, at: Date.now() } } }); next(); }} onExit={back} />;
  else if (view === "play")
    page = <P.Sing key={save.at} step={step} save={full} rain={rain} onExit={back} onTry={() => mark("try")}
      onEnd={(r) => {
        if (r.stay) { keep(step.id, r); const { damage, help } = latest.current; return put({ damage: { ...damage, [step.id]: r.left }, help: r.lost ? { ...help, [step.id]: (help?.[step.id] || 0) + 1 } : help }); } // 負けたあとは、少し打たれ強くなる
        if (r.dojo) return setView("dojo");
        if (r.skipped) tally.hit("pass:" + step.id);
        if (r.won || r.skipped) next();
      }} />;
  else if (view === "karaoke") page = <P.Sing save={full} rain={rain} onExit={walked && !home ? town : back} onNormal={exit} onPal={(pal) => put({ pal })} onEnd={(r) => { if (r.stay) keep(r.quest, r); else if (r.dojo) setView("dojo"); }} />;
  else if (view === "letter") page = <P.Letter duel={duel} won={beat} save={save} started={started} onHero={(hero) => put({ hero })} onFight={() => enter(() => { setHome("title"); setView("duel"); })} onAgain={() => { setBeat(false); setView("duel"); }} onStory={beat ? () => enter(story) : () => { shut(); cover(); }}>{before}</P.Letter>;
  else if (view === "duel") page = <P.Sing key={"duel" + dare} step={duel} save={full} rain={false} onTry={() => tally.hit("duel:go")} onPal={(pal) => put({ pal })} onExit={() => setView("letter")} onEnd={duelEnd} />;
  else if (view === "wild") page = <P.Sing key={"wild" + wild.id} step={wild} save={full} rain={rain} onPal={(pal) => put({ pal })} onExit={() => flee(30)} onEnd={wildEnd} />;
  else if (view === "dojo") page = <P.Dojo save={save} onPass={pass} onBelt={(belt) => put({ belt })} onScene={setBoard} start={lesson} onBack={() => (dare ? setView("letter") : walked && !home ? town() : back())} />;
  else if (view === "town") page = <P.Town onBoard={setBoard} save={full} n={progress(save)} rain={rain} tune={tune} away={step.place ? AWAY[step.id] : []} goal={locked ? undefined : step.place} task={step.place && !locked ? step : null} brief={sent.current === save.at} chapter={step.place && !locked ? null : over ? { text: `第${MADE + 1}話は制作中です` } : { text: fresh ? `第${step.ep}話　${EPISODES[step.ep - 1][0]}` : "物語の続きへ", go: () => resume() }}
    onReach={() => { mark("in"); setView("play"); }} onEnter={setView} onMove={(where) => put({ where })} onErrand={(id, k, xp) => { const s = latest.current; put({ errands: { ...s.errands, [id]: k }, xp: s.xp + xp }); }} onExit={cover}
    onMeet={(id) => { if (!latest.current.met.includes(id)) put({ met: [...latest.current.met, id] }); }}
    news={told.current} onTold={() => { told.current = null; sent.current = null; }} onFoe={(id) => { setWild(outOf(id, full)); setView("wild"); }}
    onBox={(id) => { const s = latest.current, b = boxOf(id); if (s.boxes.includes(id)) return; tally.hit("box"); if (b.item) setGot(ITEMS[b.item].name); put({ boxes: [...s.boxes, id], coin: s.coin + b.coin, items: b.item && !s.items.includes(b.item) ? [...s.items, b.item] : s.items }); }}
    onTape={(i) => put({ tapes: [...latest.current.tapes, i], xp: latest.current.xp + 10 })} />;
  else if (view === "craft") page = <P.Craft save={save} onBack={town} onEquip={equip} onBuy={(id) => { const s = latest.current; if (s.coin >= ITEMS[id].cost && !s.items.includes(id)) put({ coin: s.coin - ITEMS[id].cost, items: [...s.items, id] }); }} />;
  else if (view === "library") page = <P.Library save={save} onBack={town} onReplay={goTo} />;
  else if (view === "status") page = <P.Status save={full} onBack={home ? back : town} backLabel={home ? "戻る" : undefined} onSave={put} sky={sky} onAccount={() => account("status")} onFeedback={() => { via.current = "status"; setView("feedback"); }} onShop={() => { via.current = "status"; setView("shop"); }} onDojo={(id) => { setLesson(id); setView("dojo"); }} />;
  else if (view === "shop") page = <P.Shop paid={paid} onPaid={() => { setPaid(null); history.replaceState(history.state, "", "/app/"); }} backLabel="戻る" onBack={() => { if (via.current === "status") return setView("status"); if (via.current === "closing") return town(); setHome(null); setView("menu"); }} />;
  else if (view === "account") page = <P.Handover rain={rain} first={signup.current} backLabel="戻る" onBack={() => setView(via.current)} />;
  else if (view === "settings") page = <P.Settings rain={rain} tune={home ? "title" : tune} onAccount={() => account("settings")} onBack={home ? back : town} backLabel={home ? "戻る" : undefined} />;
  else if (view === "feedback") page = <P.Feedback step={step.id} onBack={() => (via.current === "status" ? (via.current = "menu", setView("status")) : back())} />;
  else if (view === "ask") page = <P.Poll ep={asked.current.ep} onBack={asked.current.town ? town : back} onDone={() => { put({ asked: Date.now() }); tally.once("poll"); asked.current.f(); }} />;
  else if (view === "save") page = <P.Slots save={save} can={started} onLoad={(i) => enter(() => reopen(i))} onBack={home ? back : town} backLabel={home ? "戻る" : undefined} />;
  else if (view === "bossask") page = <P.BossSave step={step} save={save} onDone={() => setView("play")} />;
  else if (view === "menu") page = <P.Menu save={save} step={step} started={started} sky={sky} walked={walked} mode={mode} onMode={setMode} onBack={cover}
    story={{ go: !started ? "第1話をはじめる" : over ? "話を選ぶ" : fresh ? `第${step.ep}話をはじめる` : "続きから", line: !started ? `第1話　${EPISODES[0][0]}` : over ? `第${MADE + 1}話は制作中です` : locked ? `第${step.ep}話　3問のアンケートに答えると開きます` : fresh ? `第${step.ep}話　${EPISODES[step.ep - 1][0]}` : `第${step.ep}話　${aim(step)}` }}
    onGo={(m) => ({ story: over ? () => setView("episodes") : () => enter(started ? () => resume() : begin), dojo: () => enter(() => visit("dojo")), song: () => enter(() => visit("karaoke")), town: () => enter(() => { setHome(null); town(); }) })[m]()}
    onEpisodes={() => setView("episodes")} onStatus={() => visit("status")} onSave={() => visit("save")} onSettings={() => visit("settings")} onLogin={() => account("menu", started && forgets())} onFeedback={() => { via.current = "menu"; visit("feedback"); }} onShop={() => { via.current = "menu"; setView("shop"); }}>{before}</P.Menu>;
  else if (view === "episodes") page = <P.Episodes save={save} step={step} started={started} over={over} riddle={riddle} onBack={() => setView("menu")} onPick={(k) => enter(() => goTo(k))} onUnlock={(ep) => enter(() => unlock(ep, !over && step.ep === ep ? () => resume() : () => goTo(firstOf(ep))))}>{before}</P.Episodes>;
  const news = hush ? null : got ? [`「${got}」`, "を手に入れた"] : quiet ? null : tip;
  if (page) return <>{page}{news && <p className="gift" role="status">{news.map((x) => <span key={x}>{x}</span>)}</p>}</>;

  return (
    <div className={"rpg title" + (started ? " again" : "")}>
      <Backdrop name="dawn" />
      {exit && <button className="close" aria-label="SINGLOへ戻る" onClick={exit}><X /></button>}
      <button className="gear" onClick={() => { setHome("title"); setView("settings"); }}><SlidersHorizontal size={18} />設定</button>
      <div className="poster">
        <div className="sun" aria-hidden="true" />
        <div className="cast" aria-hidden="true">
          <Side n="mute" on={!!P || !!lost} />
          <Side n="shihan" on={!!P || !!lost} />
          <Side n="mio" on={!!P || !!lost} />
          <img className="p-hero" src={art(save.hero)} alt="" fetchPriority="high" />
          <Side n="lolo" on={!!P || !!lost} />
        </div>
        <h1>{TITLE.slice(0, 2)}<wbr />{TITLE.slice(2)}</h1>
      </div>
      <div className="desk"><section className="start">
        <p className="tagline">うまく歌うな。<wbr />届くように歌え。</p>
        {!started && (
          <div className="maker">
            <fieldset><legend>主人公</legend>
              {[["hero_m", "黒髪の主人公"], ["hero_f", "ポニーテールの主人公"]].map(([h, label]) => (
                <button key={h} aria-pressed={save.hero === h} aria-label={label} className={h} onClick={() => put({ hero: h })}><img src={`/rpg/t/${h}.webp`} alt="" /></button>
              ))}
            </fieldset>
          </div>
        )}
        <div className="acts"><button className="go" onClick={() => { setMode("story"); setView("menu"); }}>はじめる</button></div>
        {sky.state === "out" && <button className="quietbtn fromelse" onClick={() => account("title", started && forgets())}><LogIn size={18} /><u>ログイン</u><small>{started ? "続きを保存する" : "ほかの端末の続きから"}</small></button>}
        {sky.state === "clash" && <button className="elsewhere" onClick={() => account("title")}><CloudDownload size={20} /><span>ほかの端末で進めた続きがあります<small>どちらで続けるか選ぶ</small></span></button>}
        {riddle && <blockquote className="riddle"><small>いまの謎</small>{riddle}</blockquote>}
        </section>
        <p className="voices-by"><a href={PAGE}>プライバシーポリシー・利用規約</a><span>ロロの声　VOICEVOX:満別花丸</span></p>
      </div>
      {before}
    </div>
  );
}
