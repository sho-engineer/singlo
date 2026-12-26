// サビどろぼう: 表紙、物語、道場、戦い、町をつなぐ
import React, { useEffect, useMemo, useRef, useState } from "react";
import { X, ChevronDown, Check, Swords, MicVocal, BookOpen, NotebookPen, UserRound, MessageSquare, Lock, Footprints, SlidersHorizontal, Cloud, CloudDownload } from "lucide-react";
import { STEPS, EPISODES, MADE, TITLE, CLUES, firstOf, lastOf } from "./story";
import { load, store, progress } from "./save";
import { SONGS } from "./songs";
import { amb } from "./amb";
import { townTune } from "./bgm";
import { BELTS, beltOf } from "./core";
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
import { FREE, retell } from "./poll";
import { duelOf, letterIn } from "./letter";
import { Before } from "./Before";
import { agreed, agree, PAGE } from "./agree";
import { Backdrop, Coming, art } from "./ui";
import "./font/first.css";
import "./rpg.css";
import "./scenes.css";

const DRY = STEPS.findIndex((s) => s.id === "e2nine"); // この場面で、雨があがる
const AWAY = { e2store: ["riku"], e2hole: ["riku"], e3ai: ["ai"], e3deep: ["ai"] }; // 物語でいっしょにいる人は、町に立っていない
const thumb = (n) => art("t/" + n); // 話の一覧は、小さな絵で足りる
const KIND = { story: "物語", dojo: "稽古", puzzle: "謎", book: "歌本", hum: "歌", count: "拍", guess: "予想" };
// 表紙の、うしろの人たち。遊びはじめに要るものを読んでから、そっと出す。表紙を離れたら、読みかけはやめる
function Side({ n, on }) {
  const img = useRef(null);
  useEffect(() => { const i = img.current; return () => { if (!i.complete) i.removeAttribute("src"); }; }, []);
  return <img ref={img} className={"p-" + n} src={on ? art(n) : undefined} alt="" fetchPriority="low" onLoad={(e) => e.currentTarget.classList.add("in")} />;
}
export function Rpg({ exit }) {
  const [save, setSave] = useState(load), [dare, setDare] = useState(() => letterIn(location.search)), [view, setView] = useState(dare ? "letter" : "title"), [lesson, setLesson] = useState(null), [got, setGot] = useState(null), [home, setHome] = useState(false), [ended, setEnded] = useState(1), [open, setOpen] = useState(null), [gate, setGate] = useState(null); // gate = 同意のあとにすること
  const latest = useRef(save), sky = useCloud(), via = useRef("title"), signup = useRef(false), [P, setP] = useState(loaded), [lost, setLost] = useState(null), [wild, setWild] = useState(null), told = useRef(null), [beat, setBeat] = useState(false), duel = useMemo(() => dare && duelOf(dare, levelOf(latest.current.xp).level), [dare]); // dare = 届いた挑戦状の番号、duel = その相手、beat = 勝ったか、wild = 町の外で戦っている相手、told = 町にもどったとき、はじめに出すせりふ、via = 引き継ぎの画面から、もどる先。P = 表紙のほかの画面
  // ログインしている人だけ: アカウントの続きと合わせる。置きかわったら、新しい続きで表紙から
  useEffect(() => { sky.start(() => { const s = load(); latest.current = s; setSave(s); setView((v) => (["account", "letter"].includes(v) ? v : "title")); }); return () => sky.rest(); }, []);
  // 条件を満たした装備は、その場で手に入る
  const put = (patch) => {
    const s = { ...latest.current, ...patch }, gift = [["mic2", s.tapes.length >= TAPES.length], ["wear2", Object.values(s.stars).reduce((a, b) => a + b, 0) >= 3], ["charm3", s.best >= firstOf(2)], ["wear4", s.boxes.length >= BOXES.length]].filter(([id, ok]) => ok && !s.items.includes(id)).map(([id]) => id);
    if (gift.length) { s.items = [...s.items, ...gift]; setGot(ITEMS[gift[0]].name); }
    for (let k = latest.current.best; k < s.best; k++) tally.hit("did:" + STEPS[k].id);
    latest.current = s;
    store(s);
    setSave(s);
  };
  useEffect(() => { if (!got) return; const id = setTimeout(() => setGot(null), 3600); return () => clearTimeout(id); }, [got]);
  useEffect(() => { tally.begin(latest.current.best); if (dare) tally.hit("duel:open"); retell(); dress(); document.body.style.overflow = "hidden"; return () => { document.body.style.overflow = ""; amb.leave(); }; }, []);
  useEffect(() => here(view === "play" ? STEPS[save.at].id : ["town", "karaoke", "dojo", "title"].includes(view) ? view : "other"), [view, save.at]);
  // 表紙が出たら、ほかの画面と書体を読む。遊んでいる間は、次の場面の絵も先に読む
  const fetchPages = () => pages().then((m) => setP(() => m), setLost);
  if (lost && view !== "title") throw lost; // 読めなかったときは、受け皿の画面へ
  const [rest, setRest] = useState(false); // 表紙の下の話の絵は、表紙がそろってから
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
    else if (view === "card" || !P) amb.scene("dawn", false); // 題字は、波の音だけで
    else if (["craft", "library", "status", "feedback", "ask"].includes(view)) amb.scene("room", rain, home ? "title" : tune);
    else if (view === "play" && step.type === "puzzle" && !["voice", "knock"].includes(step.kind)) amb.scene(step.bg, rain, "night");
    else if (view === "dojo" || (view === "play" && !["story", "battle"].includes(step.type))) amb.leave();
  }, [view, save.at, P, rest]);

  // 話の頭なら、題字から
  const goTo = (at) => unlock(STEPS[at].ep, () => { put({ at, best: Math.max(latest.current.best, at) }); setView(at === 0 ? (latest.current.best > 0 || !fought() ? "cold" : "opening") : at === firstOf(STEPS[at].ep) ? "card" : "play"); }); // 第1話の前には、冒頭の戦いと、はじまりの映像。はじめての人には戦いを一度だけ、読み返すときは毎回
  // 次の場面へ。place がある場面は、町を歩いてその場所へ行くと始まる
  const next = () => {
    const s = latest.current, at = s.at + 1, ep = STEPS[s.at].ep;
    put({ at: Math.min(at, STEPS.length - 1), best: Math.max(s.best, at) });
    if (at >= STEPS.length || STEPS[at].ep !== ep) { setEnded(ep); return setView("closing"); }
    setView(STEPS[at].place ? "town" : "play");
  };
  const pass = (id, level) => { const s = latest.current, had = s.stars[id] || 0; if (level > had) put({ stars: { ...s.stars, [id]: level }, xp: s.xp + 20 * (level - had) }); };
  const note = (id) => id && !latest.current.clues.includes(id) && put({ clues: [...latest.current.clues, id] });
  // 戦いの結果をしまう。経験値（キャラクター）と、測った歌声の記録（本人）は別々に残す。バーのある歌と、自分の歌の記録も混ぜない
  const keep = (id, r) => {
    if (id && STEPS.some((x) => x.id === id)) tally.hit((r.won ? "win:" : "lose:") + id);
    tally.hit("song:" + ({ own: "own", bar: "minna", learned: "game" }[r.last?.kind] || "quiet")); if (r.last) tally.once("sang"); if (r.duo && r.last) tally.hit("duo");
    const s = latest.current, key = r.entry && Object.keys(SONGS).find((k) => SONGS[k].id === r.entry.sid);
    put({ xp: s.xp + r.gain.xp, coin: s.coin + r.gain.coin, log: r.entry ? [...s.log, r.entry].slice(-KEEP) : s.log, open: r.open ? [...s.open, r.open].slice(-100) : s.open, won: r.won && id ? { ...s.won, [id]: true } : s.won,
      foes: r.foes?.length ? [...new Set([...s.foes, ...r.foes])] : s.foes, last: r.last || s.last, learned: key && !s.learned.includes(key) ? [...s.learned, key] : s.learned });
  };
  const resume = () => (over ? setView("town") : unlock(step.ep, () => setView(fresh ? "card" : step.place ? "town" : "play")));
  const equip = (slot, id) => put({ equip: { ...latest.current.equip, [slot]: id } });
  const account = (from, first = false) => { via.current = from; signup.current = first; setView("account"); }; // first = はじめて預ける人
  const back = () => { setHome(false); setView("title"); }, town = () => { setLesson(null); setView("town"); }, walked = flags.includes("down"), stroll = walked && !over && (!step.place || locked); // 物語の途中でも、表紙から町へ出られる

  // 町の外のノイズと戦う。しりぞいたら、もとの道へもどる
  const flee = (sec) => { hide(wild.id, sec); town(); };
  const wildEnd = (r) => {
    if (r.stay) { keep(wild.id, r); if (r.won) tally.hit("wild"); return put({ damage: { ...latest.current.damage, [wild.id]: r.won ? 1 : r.left } }); }
    if (r.dojo) { hide(wild.id, 20); return setView("dojo"); }
    if (!r.won) return flee(60);
    told.current = [["", `${wild.enemy}が、ほどけた。`], ["", wild.after[0]], ["lolo", wild.after[1]]]; flee(240);
  };
  // 届いた挑戦状。町の進みとは別で、勝っても物語の場面は進まない
  const duelEnd = (r) => {
    if (r.stay) { keep(duel.id, r); if (r.won) tally.hit("duel:win"); return put({ damage: { ...latest.current.damage, [duel.id]: r.won ? 1 : r.left } }); }
    if (r.dojo) return setView("dojo");
    if (r.won) { setBeat(true); return setView("letter"); }
    if (r.skipped) story();
  };
  // 挑戦状を閉じて、物語へ。はじめての人は第1話、遊んでいる人は続きから。住所も、ふつうのものにもどす
  const shut = () => { setDare(null); setBeat(false); history.replaceState(null, "", "/app/"); }, begin = () => { tally.once("start"); goTo(0); },
    story = () => { tally.hit("duel:next"); shut(); if (latest.current.best > 0) { setHome(false); return resume(); } begin(); };
  const before = gate && <Before onNo={() => setGate(null)} onYes={() => { agree(); setGate(null); gate(); }} />;
  const enter = (f) => (agreed() ? f() : setGate(() => f)); // 遊びはじめる前に、一度だけ同意をもらう
  const mark = (kind) => save.at === save.best && tally.mark(kind, step.id); // 場面のどこまで来たか。はじめて通るときだけ
  const ready = useReady(view === "play" ? faces(step, save.hero) : []);
  let page = null;
  if (view !== "title" && !P) return <div className="rpg waiting"><Coming /></div>;
  if (!ready) return <div className="rpg waiting"><Coming /></div>;
  if (view === "cold") page = <P.Cold hero={save.hero} onDone={() => { fought(true); setView("opening"); }} />;
  else if (view === "opening") page = <P.Opening hero={save.hero} onDone={() => setView("card")} />;
  else if (view === "card") page = <P.Card key={step.ep} ep={step.ep} onDone={() => setView(step.place ? "town" : "play")} />;
  else if (view === "closing") page = <P.Closing ep={ended} save={save} locked={locked} onNext={() => unlock(step.ep, () => setView("card"))} onTown={town} onKeep={sky.state === "out" && forgets() ? () => account("town", true) : null} />;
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
  else if (view === "letter") page = <P.Letter duel={duel} won={beat} save={save} started={started} onHero={(hero) => put({ hero })} onFight={() => enter(() => { setHome(true); setView("duel"); })} onAgain={() => { setBeat(false); setView("duel"); }} onStory={beat ? () => enter(story) : () => { shut(); back(); }}>{before}</P.Letter>;
  else if (view === "duel") page = <P.Sing key={"duel" + dare} step={duel} save={full} rain={false} onTry={() => tally.hit("duel:go")} onPal={(pal) => put({ pal })} onExit={() => setView("letter")} onEnd={duelEnd} />;
  else if (view === "wild") page = <P.Sing key={"wild" + wild.id} step={wild} save={full} rain={rain} onPal={(pal) => put({ pal })} onExit={() => flee(30)} onEnd={wildEnd} />;
  else if (view === "dojo") page = <P.Dojo save={save} onPass={pass} start={lesson} onBack={() => (dare ? setView("letter") : walked && !home ? town() : back())} />;
  else if (view === "town") page = <P.Town save={full} n={progress(save)} rain={rain} tune={tune} away={step.place ? AWAY[step.id] : []} goal={locked ? undefined : step.place} hint={step.place && !locked ? step.hint : ""} chapter={step.place && !locked ? null : over ? { text: `第${MADE + 1}話は、いま作っています` } : { text: fresh ? `第${step.ep}話　${EPISODES[step.ep - 1][0]}` : "物語のつづきへ", go: resume }}
    onReach={() => { mark("in"); setView("play"); }} onEnter={setView} onMove={(where) => put({ where })} onErrand={(id, k, xp) => { const s = latest.current; put({ errands: { ...s.errands, [id]: k }, xp: s.xp + xp }); }} onExit={back}
    onMeet={(id) => { if (!latest.current.met.includes(id)) put({ met: [...latest.current.met, id] }); }}
    news={told.current} onTold={() => (told.current = null)} onFoe={(id) => { setWild(outOf(id, full)); setView("wild"); }}
    onBox={(id) => { const s = latest.current, b = boxOf(id); if (s.boxes.includes(id)) return; tally.hit("box"); if (b.item) setGot(ITEMS[b.item].name); put({ boxes: [...s.boxes, id], coin: s.coin + b.coin, items: b.item && !s.items.includes(b.item) ? [...s.items, b.item] : s.items }); }}
    onTape={(i) => put({ tapes: [...latest.current.tapes, i], xp: latest.current.xp + 10 })} />;
  else if (view === "craft") page = <P.Craft save={save} onBack={town} onEquip={equip} onBuy={(id) => { const s = latest.current; if (s.coin >= ITEMS[id].cost && !s.items.includes(id)) put({ coin: s.coin - ITEMS[id].cost, items: [...s.items, id] }); }} />;
  else if (view === "library") page = <P.Library save={save} onBack={town} onReplay={goTo} />;
  else if (view === "status") page = <P.Status save={full} onBack={home ? back : town} backLabel={home ? "もどる" : undefined} onProfile={put} onFeedback={() => setView("feedback")} onEquip={equip} onPal={(pal) => put({ pal })} onDojo={(id) => { setLesson(id); setView("dojo"); }} />;
  else if (view === "account") page = <P.Handover rain={rain} first={signup.current} backLabel="もどる" onBack={() => setView(via.current)} />;
  else if (view === "settings") page = <P.Settings rain={rain} tune={home ? "title" : tune} onAccount={() => account("settings")} onBack={home ? back : town} backLabel={home ? "もどる" : undefined} />;
  else if (view === "feedback") page = <P.Feedback step={step.id} onBack={back} />;
  else if (view === "ask") page = <P.Poll ep={asked.current.ep} onBack={asked.current.town ? town : back} onDone={() => { put({ asked: Date.now() }); tally.once("poll"); asked.current.f(); }} />;
  if (page) return <>{page}{got && <p className="gift" role="status">「{got}」を手に入れた</p>}</>;

  const belt = beltOf(save.stars), done = EPISODES.slice(0, MADE).filter((_, i) => save.best > lastOf(i + 1)).length, riddle = done ? EPISODES[done - 1][4] : "", show = open ?? (started ? step.ep : null);
  return (
    <div className={"rpg title" + (started ? " again" : "")}>
      <Backdrop name="dawn" />
      {exit && <button className="close" aria-label="SINGLOへもどる" onClick={exit}><X /></button>}
      <button className="gear" onClick={() => { setHome(true); setView("settings"); }}><SlidersHorizontal size={18} />設定</button>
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
        <div className={"acts" + (stroll ? " four" : "")}>
          <button className="go" onClick={() => enter(() => { if (!started) begin(); else resume(); })}>
            {over ? <Footprints size={21} /> : <BookOpen size={21} />}<span>{!started ? "第1話をはじめる" : over ? "町を歩く" : fresh ? `第${step.ep}話をはじめる` : "つづきから"}{started && !over && <small>{locked ? "3問のアンケートで、開きます" : fresh ? EPISODES[step.ep - 1][0] : `第${step.ep}話　${step.name}`}</small>}</span>
          </button>
          {stroll && <button onClick={() => enter(() => { setHome(false); town(); })}><Footprints size={19} />町を歩く</button>}
          <button onClick={() => enter(() => { setHome(true); setView("karaoke"); })}><MicVocal size={19} /><span>好きな曲で<wbr />戦う</span><small>{started ? "ふたりでも" : "すぐ歌える"}</small></button>
          <button onClick={() => enter(() => { setHome(true); setView("dojo"); })}><Swords size={19} />コブシ道場<small>{BELTS[belt.i][0]}</small></button>
          <button onClick={() => { setHome(true); setView("status"); }}><UserRound size={19} />マイページ</button>
        </div>
        {!started && sky.state === "out" && <button className="quietbtn fromelse" onClick={() => account("title")}><CloudDownload size={17} />ほかの端末の続きから</button>}
        {started && sky.state === "out" && forgets() && <button className="quietbtn fromelse" onClick={() => account("title", true)}><Cloud size={17} />つづきを残す</button>}
        {sky.state === "clash" && <button className="elsewhere" onClick={() => account("title")}><CloudDownload size={20} /><span>ほかの端末で進めた続きがあります<small>どちらで遊ぶか、えらぶ</small></span></button>}
        {riddle && <blockquote className="riddle"><small>いまの謎</small>{riddle}</blockquote>}
        </section>
        <h2 className="chapter">第一章</h2>
        <ol className="episodes">
          {EPISODES.map(([t, d, who, color], i) => {
            const ep = i + 1, made = ep <= MADE, can = made && save.best >= firstOf(ep), key = can && ep > FREE && !save.asked, clear = made && save.best > lastOf(ep), body = <><i className="view" style={rest ? { backgroundImage: `url(${thumb(["bg-street", "bg-under", "bg-deep", "night", "port", "night"][i])})` } : undefined} />{rest && who.map((x) => <img key={x} src={thumb(x)} alt="" loading="lazy" />)}<div><small>第{ep}話</small><b>{t}</b><span>{d}</span></div></>;
            return (
              <li key={t} style={{ "--c": color }} className={"e-" + who[0] + (made ? "" : " later") + (made && (!can || key) ? " shut" : "") + (show === ep && can && !key && started ? " open" : "")}>
                {key ? <button className="ep" onClick={() => enter(() => unlock(ep, !over && step.ep === ep ? resume : () => goTo(firstOf(ep))))}>{body}<strong><Lock size={14} />アンケートで開く</strong></button>
                  : can && started ? <button className="ep" aria-expanded={show === ep} aria-label={`第${ep}話の場面をえらぶ`} onClick={() => setOpen(show === ep ? 0 : ep)}>{body}<strong className={clear ? "clear" : ""}>{clear ? <><Check size={15} />クリア</> : "つづき"}<ChevronDown size={17} /></strong></button>
                  : <div className="ep">{body}{!made ? <strong className="soon">Coming soon</strong> : !can && <strong><Lock size={14} />第{ep - 1}話のあとに</strong>}</div>}
                {can && !key && started && show === ep && <ol className="steps">
                  {STEPS.map((s, k) => s.ep === ep && (
                    <li key={s.id}><button disabled={k > save.best} aria-current={k === save.at && !over ? "step" : undefined} onClick={() => enter(() => goTo(k))}>
                      <small>{s.type === "battle" ? (s.boss ? "ボス" : "戦い") : KIND[s.type]}</small>{k > save.best ? "？？？" : s.name}{save.won[s.id] && <Check size={16} aria-label="勝利" />}
                    </button></li>
                  ))}
                </ol>}
              </li>
            );
          })}
        </ol>
        <p className="onward">物語は、第1章のあとも続きます。</p>
        {save.clues.length > 0 && (
          <details className="notebook">
            <summary><NotebookPen size={18} />手帳（{save.clues.length} / {Object.keys(CLUES).length}）<ChevronDown size={17} /></summary>
            <ul>{Object.entries(CLUES).map(([id, [t, d]]) => save.clues.includes(id) ? <li key={id}><b>{t}</b>{d.replaceAll("{name}", nameOf(save))}</li> : <li key={id} className="blank">まだ気づいていない</li>)}</ul>
          </details>
        )}
        <button className="letter" onClick={() => setView("feedback")}><MessageSquare size={18} />ご意見・ご感想を送る</button>
        <p className="voices-by"><a href={PAGE}>プライバシーと利用のきまり</a><span>ロロの歌声　VOICEVOX:満別花丸</span></p>
      </div>
      {before}
    </div>
  );
}
