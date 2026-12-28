// コブシ道場: 音程の稽古と技の稽古。お手本 → 自分の声の線 → 実測で合否
import React, { useEffect, useState } from "react";
import { ArrowLeft, Volume2, Mic, Square, ChevronRight } from "lucide-react";
import { Oops } from "./Oops";
import { TECH_PATH, TECH_COLOR } from "../fx";
import { LESSONS, BELTS, beltOf, canExam, examName, examOf, goalText, lessonOf, SPECIAL } from "./core";
import { Backdrop, art } from "./ui";
import { useTake } from "./take";
import { amb } from "./amb";

const VOICES = [["低め", 48], ["ふつう", 55], ["高め", 60]];
export function Dojo({ save, onPass, onBelt, onScene, onBack, only, start, onNext }) {
  const [id, setId] = useState(only || start || null), [exam, setExam] = useState(false);
  if (exam) return <Exam save={save} onBelt={onBelt} onScene={onScene} onBack={() => setExam(false)} />;
  if (id) return <Lesson key={id} lesson={lessonOf(id)} save={save} onPass={onPass} onNext={onNext} onBack={() => (only ? onBack() : setId(null))} />;
  return (
    <div className="rpg dojo">
      <Backdrop name="dojo" />
      <div className="sheet">
        <button className="back" onClick={onBack}><ArrowLeft size={19} />戻る</button>
        <h1>コブシ道場</h1>
        <img className="master" src={art("shihan")} alt="コブシ師範" />
        <p className="saying"><span className="nb">「うまく歌うな。</span><span className="nb">届くように歌え」</span></p>
        <Belts save={save} onExam={() => setExam(true)} />
        {[["pitch", "音程の稽古"], ["tech", "技の稽古"]].map(([c, name]) => (
          <section key={c}>
            <h2>{name}</h2>
            <ul className="lessons">
              {LESSONS.filter((l) => l.course === c).map((l) => (
                <li key={l.id}>
                  <button onClick={() => setId(l.id)}>
                    <b>{l.name}</b>
                    <small>{l.aim}</small>
                    {SPECIAL[l.id] && <em>戦いの技「{SPECIAL[l.id]}」</em>}
                    <span className="dan" aria-label={`${save.stars[l.id] || 0}段 / 3段`}>{[0, 1, 2].map((k) => <i key={k} className={k < (save.stars[l.id] || 0) ? "on" : ""} />)}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}

// 帯のピラミッド: 下が白帯、上が黒帯。いまいる段に、主人公の顔と「あなたはここ」
function Belts({ save, onExam }) {
  const { hero, belt } = save, { n } = beltOf(save.stars), next = BELTS[belt + 1], ready = canExam(save);
  return (
    <div className="belts">
      <ol reversed aria-label="帯と、必要な段の数">
        {BELTS.map(([name, need, color], k) => (
          <li key={name} className={k === belt ? "here" : ""} aria-current={k === belt ? "step" : undefined} style={{ "--belt": color, "--k": BELTS.length - 1 - k }}>
            {k === belt && <i aria-hidden="true" style={{ backgroundImage: `url(${art(hero)})`, backgroundPositionX: hero === "hero_m" ? "62%" : "50%" }} />}
            <p><b>{name}</b><small>{need ? `${need}段` : "はじめ"}</small>{k === belt && <em>あなたはここ</em>}</p>
          </li>
        )).reverse()}
      </ol>
      <p className="ahead"><span className="nb">いま、合計{n}段。</span><span className="nb">{ready ? "師範が、あなたを呼んでいます。" : next ? `あと${next[1] - n}段で、${next[0]}の審査です。` : "すべての稽古を修めました。"}</span></p>
      {ready && <button className="go" onClick={onExam}>{next[0]}の審査を受ける<ChevronRight size={20} /></button>}
    </div>
  );
}

const Graph = ({ canvas, state, count }) => (
  <div className="graph">
    <canvas ref={canvas} aria-label="お手本の形と、自分の声の動き" role="img" />
    {state === "model" && <span>お手本を聴く</span>}
    {state === "count" && <strong key={count}>{count}</strong>}
    {state === "sing" && <span className="you">あなたの番</span>}
  </div>
);
const Verdict = ({ res, children }) => (
  <div className={"verdict" + (res.passed ? " pass" : "")} role="status">
    <h2>{!res.measured ? "測定不能" : res.passed ? "合格" : "もう一歩"}{res.measured && <small>{res.label} {res.value}{res.unit}</small>}</h2>
    {children || <p>{res.advice}</p>}
  </div>
);

function Lesson({ lesson: l, save, onPass, onBack, onNext }) {
  const have = save.stars[l.id] || 0;
  const [level, setLevel] = useState(Math.min(2, have)),
    [voice, setVoice] = useState(VOICES[localStorage.rpgVoice] ? +localStorage.rpgVoice : 1);
  const base = VOICES[voice][1],
    { canvas, state, count, res, error, busy, start, stop } = useTake({ l, level, base, onDone: (r) => r.passed && onPass(l.id, level + 1) });
  return (
    <div className="rpg dojo">
      <Backdrop name="dojo" />
      <div className="sheet lesson">
        <button className="back" onClick={() => { stop(); onBack(); }}><ArrowLeft size={19} />戻る</button>
        <h1>{TECH_PATH[l.id] && <svg viewBox="0 0 24 24" aria-hidden="true"><path d={TECH_PATH[l.id]} stroke={TECH_COLOR[l.id]} /></svg>}{l.name}</h1>
        <p className="aim">{l.aim}</p>
        <div className="levels" role="group" aria-label="段">
          {["一段", "二段", "三段"].map((n, k) => <button key={n} disabled={busy || k > have} aria-pressed={level === k} onClick={() => setLevel(k)}>{n}<small>{goalText(l, k).map((t) => <span key={t} className="nb">{t}</span>)}</small></button>)}
        </div>
        <Graph canvas={canvas} state={state} count={count} />
        {res && (
          <Verdict res={res}>
            <p>{res.advice}</p>
            {res.passed && canExam(save) && <p className="called"><span className="nb">コブシ道場で、</span><span className="nb">{BELTS[save.belt + 1][0]}の審査を受けられます。</span></p>}
          </Verdict>
        )}
        {error && <Oops text={error} />}
        <div className="acts">
          {busy ? <button className="go" onClick={stop}><Square size={17} />止める</button> : <button className={res?.passed && onNext ? "" : "go"} onClick={() => start(true)}><Mic size={20} />{res ? "もう一度" : "稽古をはじめる"}</button>}
          <button disabled={busy} onClick={() => start(false)}><Volume2 size={19} />お手本</button>
          {onNext && !busy && (have > 0 || error || res) && <button className={res?.passed ? "go" : ""} onClick={onNext}>物語へ進む</button>}
        </div>
        {!l.need && <div className="voices" role="group" aria-label="お手本の高さ">{VOICES.map(([n], k) => <button key={n} disabled={busy} aria-pressed={voice === k} onClick={() => { setVoice(k); localStorage.rpgVoice = k; }}>{n}</button>)}<small>1オクターブ違いで歌っても、同じ音として測ります</small></div>}
      </div>
    </div>
  );
}

// 審査: 覚えた稽古をつづけて歌う。昇級（黄・緑・茶）は2つ、昇段（黒帯）は3つ。どれか1つでも届かなければ、はじめから受け直す（帯は下がらない）
const NTH = ["一", "二", "三"], SAY = {
  hello: ["うまく歌わんでよい。", "覚えたものを、届けてみい。"], miss: ["あわてるでない。", "帯は逃げん。"],
  1: ["届いておる。", "今日から、黄帯じゃ。"], 2: ["声に、芯が通ってきたの。", "緑帯を締めい。"], 3: ["もう、手本はいらんかもしれんの。", "茶帯じゃ。"], 4: ["黒帯は、終わりの印ではない。", "ここからが、稽古じゃ。"],
};
const Say = ({ of }) => <p className="saying"><span className="nb">「{SAY[of][0]}</span><span className="nb">{SAY[of][1]}」</span></p>;
function Exam({ save, onBelt, onScene, onBack }) {
  const [to] = useState(save.belt + 1), [tasks] = useState(() => examOf(save)), [at, setAt] = useState(-1), [up, setUp] = useState(false), // at = いまの稽古（-1 は始まる前）
    [voice] = useState(VOICES[localStorage.rpgVoice] ? +localStorage.rpgVoice : 1), { l, level } = tasks[Math.max(0, at)],
    { canvas, state, count, res, error, busy, start, stop, clear } = useTake({ l, level, base: VOICES[voice][1], shown: at >= 0, onDone: (r) => amb.se(r.passed ? "good" : "bad") }),
    last = at === tasks.length - 1, belt = BELTS[to], name = examName(to);
  if (up) return <BeltUp to={to} hero={save.hero} onScene={onScene} onBack={onBack} />;
  const win = () => { onBelt(to); amb.se("win"); setUp(true); }, again = () => { clear(); setAt(-1); };
  if (at < 0) return (
    <div className="rpg dojo exam">
      <Backdrop name="dojo" />
      <div className="sheet">
        <button className="back" onClick={onBack}><ArrowLeft size={19} />戻る</button>
        <h1>{name}</h1>
        <img className="master" src={art("shihan")} alt="コブシ師範" />
        <Say of="hello" />
        <div className="exams">
          <h2>{belt[0]}の審査</h2>
          <ol>{tasks.map((t, k) => <li key={k}><i aria-hidden="true">{NTH[k]}</i><b>{t.l.name}</b><small>{goalText(t.l, t.level).join("・")}</small></li>)}</ol>
          <p><span className="nb">{tasks.length}つ続けて合格すると、{belt[0]}です。</span><span className="nb">何度でも受けられて、帯は下がりません。</span></p>
          <div className="acts"><button className="go" onClick={() => setAt(0)}>審査をはじめる<ChevronRight size={20} /></button></div>
        </div>
      </div>
    </div>
  );
  return (
    <div className="rpg dojo exam">
      <Backdrop name="dojo" />
      <div className="sheet lesson">
        <button className="back" onClick={() => { stop(); onBack(); }}><ArrowLeft size={19} />やめる</button>
        <ol className="stamps" aria-label={`${tasks.length}つのうち、${at + 1}つ目`}>{tasks.map((t, k) => <li key={k} className={k < at || (k === at && res?.passed) ? "ok" : k === at ? "now" : ""}>{k < at || (k === at && res?.passed) ? "合格" : NTH[k]}</li>)}</ol>
        <h1>{TECH_PATH[l.id] && <svg viewBox="0 0 24 24" aria-hidden="true"><path d={TECH_PATH[l.id]} stroke={TECH_COLOR[l.id]} /></svg>}{l.name}</h1>
        <p className="aim">{l.aim}<b className="nb">（{goalText(l, level).join("・")}）</b></p>
        <Graph canvas={canvas} state={state} count={count} />
        {res && <Verdict res={res}>{!res.measured ? null : res.passed ? <p>{last ? "これで、すべての稽古に合格しました。" : "この調子で、次の稽古へ進みましょう。"}</p> : <><Say of="miss" /><p>{res.advice}</p></>}</Verdict>}
        {error && <Oops text={error} />}
        <div className="acts">
          {busy ? <button className="go" onClick={stop}><Square size={17} />止める</button>
            : res?.passed ? <button className="go" onClick={() => (last ? win() : (clear(), setAt(at + 1)))}>{last ? "帯を受けとる" : "次の稽古へ"}<ChevronRight size={20} /></button>
            : res?.measured ? <><button className="go" onClick={again}>受け直す</button><button onClick={onBack}>稽古にもどる</button></>
            : <><button className="go" onClick={() => start(true)}><Mic size={20} />{res || error ? "もう一度" : "歌う"}</button><button onClick={() => start(false)}><Volume2 size={19} />お手本</button></>}
        </div>
      </div>
    </div>
  );
}

// 帯が変わる場面: 主人公の前で、新しい帯が結ばれる
function BeltUp({ to, hero, onScene, onBack }) {
  useEffect(() => { onScene(true); return () => onScene(false); }, []); // 「手に入れた」の知らせは、この場面が終わってから出す
  return (
    <div className="rpg dojo beltup" style={{ "--old": BELTS[to - 1][2], "--belt": BELTS[to][2] }}>
      <Backdrop name="dojo" />
      <img className="m" src={art("shihan")} alt="" /><img className="h" src={art(hero)} alt="" />
      <div className="foot"><div className="obi" aria-hidden="true"><i /><i /><svg viewBox="0 0 120 130"><path d="M52 34 20 122l24 6 20-84zM68 34l32 88-24 6-20-84z" /><path d="M34 16q26-10 52 0l6 30q-32 12-64 0z" /><path className="fold" d="M46 14 40 47M74 14l6 33" /></svg></div>
      <div className="won" role="status">
        <small>{examName(to)} 合格</small><h1>{BELTS[to][0]}</h1><Say of={to} />
        <button className="go" autoFocus onClick={onBack}>道場へもどる<ChevronRight size={20} /></button>
      </div></div>
    </div>
  );
}
