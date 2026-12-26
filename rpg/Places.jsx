// 町の施設: カラオケ夜明け・楽器工房・記憶の図書館・自分の成長
import { amb } from "./amb";
import { FEELS } from "./feel";
import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, MessageSquare, Swords, Trash2, MailCheck } from "lucide-react";
import { classicBy } from "./songbook";
import { Radar5 } from "../Coach";
import { FOES } from "../engine/songbattle";
import { ITEMS, SLOTS, STAT, statsOf, levelOf, nameOf, HERO_NAME } from "./hero";
import { current, compare, advise } from "./voice";
import { CAST, known } from "./people";
import { beltOf, BELTS } from "./core";
import { loadTakes, dropTakes } from "./takes";
import { CLUES, STEPS, EPISODES, MADE, firstOf } from "./story";
import { SONGS } from "./songs";
import { TAPES } from "./townmap";
import { BOXES, OUT } from "./outside";
import { palsOf } from "./pals";
import { Pals } from "./Pals";
import { ERRANDS, finished } from "./errands";
import { Backdrop, art } from "./ui";

const titleOf = (sid) => (classicBy(sid) || Object.values(SONGS).find((s) => s.id === sid))?.title || "曲";
const NOTE = ["ド", "ド♯", "レ", "レ♯", "ミ", "ファ", "ファ♯", "ソ", "ソ♯", "ラ", "ラ♯", "シ"];
const noteName = (p) => NOTE[((p % 12) + 12) % 12] + (Math.floor(p / 12) - 1);
export function Room({ bg, title, onBack, backLabel = "町へもどる", children }) {
  return (
    <div className="rpg dojo place">
      <Backdrop name={bg} />
      <div className="sheet"><button className="back" onClick={onBack}><ArrowLeft size={19} />{backLabel}</button><h1>{title}</h1>{children}</div>
    </div>
  );
}
const Bonus = ({ item }) => <em>{Object.keys(STAT).filter((k) => item[k]).map((k) => `${STAT[k]}+${item[k]}`).join("　")}</em>;

export function Craft({ save, onBack, onBuy, onEquip }) {
  return (
    <Room bg="shop" title="楽器工房" onBack={onBack}>
      <p className="purse">夜光貨　<b>{save.coin}</b></p>
      <Items save={save} onEquip={onEquip} onBuy={onBuy} ids={Object.keys(ITEMS)} />
    </Room>
  );
}
function Items({ save, ids, onEquip, onBuy }) {
  return Object.entries(SLOTS).map(([slot, name]) => (
    <section key={slot}><h2>{name}</h2>{!ids.some((id) => ITEMS[id].slot === slot) && <p>まだ持っていません。町の楽器工房で、手に入ります。</p>}<ul className="lessons items">
      {ids.filter((id) => ITEMS[id].slot === slot).map((id) => {
        const it = ITEMS[id], have = save.items.includes(id), on = save.equip[slot] === id;
        return (
          <li key={id} className={on ? "on" : ""}><b>{it.name}</b><small>{it.text}</small><Bonus item={it} />
            {on ? <span className="worn"><Check size={16} />装備中</span> : have ? <button onClick={() => onEquip(slot, id)}>装備する</button> : it.cost ? <button disabled={save.coin < it.cost} onClick={() => onBuy(id)}>夜光貨 {it.cost} と交換</button> : <span className="worn">{it.from}</span>}
          </li>
        );
      })}
    </ul></section>
  ));
}

export function Library({ save, onBack, onReplay }) {
  const [takes, setTakes] = useState({}), name = nameOf(save);
  useEffect(() => { loadTakes().then(setTakes); }, []);
  const seen = new Set(save.foes);
  return (
    <Room bg="room" title="記憶の図書館" onBack={onBack}>
      <section><h2>残した歌声</h2>
        {takes.first ? <>
          <Take label="はじめての歌声" take={takes.first} />{takes.last && <Take label="いちばん新しい歌声" take={takes.last} />}
          <button className="quietbtn" onClick={async () => { await dropTakes(); setTakes({}); }}><Trash2 size={16} />この端末から歌声を消す</button>
        </> : <p>まだありません。話のさいごの戦いで、残すかどうかを選べます。</p>}
      </section>
      <section className="notebook"><h2>手帳（{save.clues.length} / {Object.keys(CLUES).length}）</h2>
        <ul>{Object.entries(CLUES).map(([id, [t, d]]) => save.clues.includes(id) ? <li key={id}><b>{t}</b>{d.replaceAll("{name}", name)}</li> : <li key={id} className="blank">まだ気づいていない</li>)}</ul></section>
      <section className="notebook"><h2>拾ったテープ（{save.tapes.length} / {TAPES.length}）</h2>
        <ul>{TAPES.map((t, i) => save.tapes.includes(i) ? <li key={i}><b>{t.label}</b>{t.text}</li> : <li key={i} className="blank">町のどこかに落ちている</li>)}</ul></section>
      <section className="notebook"><h2>夜祭りの宝箱（{save.boxes.length} / {BOXES.length}）</h2>
        <ul>{BOXES.map((b) => save.boxes.includes(b.id) ? <li key={b.id}><b>{b.by}</b>{b.note.replace("見つけた人へ。", "")}</li> : <li key={b.id} className="blank">まだ、見つけていない</li>)}</ul></section>
      <section className="notebook"><h2>聴きとどけた声（{OUT.filter((x) => save.won[x.id]).length} / {OUT.length}）</h2>
        <ul>{OUT.map((x) => save.won[x.id] ? <li key={x.id}><b>{x.enemy}</b>{x.after.join("")}</li> : <li key={x.id} className="blank">まだ、聴いていない</li>)}</ul></section>
      <section className="notebook"><h2>寄り道（{finished(save).length} / {ERRANDS.length}）</h2>
        <ul>{ERRANDS.map((e) => finished(save).includes(e) ? <li key={e.id}><b>{e.name}</b>{e.end}</li> : <li key={e.id} className="blank">町のだれかが、困っている</li>)}</ul></section>
      <section className="notebook"><h2>ノイズ図鑑</h2>
        <ul>{FOES.map((f) => seen.has(f.id) ? <li key={f.id}><b>{f.name}</b>弱点　{f.weak}</li> : <li key={f.id} className="blank">まだ祓っていない</li>)}</ul></section>
      {STEPS.some((s) => save.guess[s.id]) && <section className="notebook"><h2>予想の封筒</h2><ul>{STEPS.filter((s) => save.guess[s.id]).map((s) => <li key={s.id} className="envelope"><b><MailCheck size={18} aria-hidden="true" />{s.ask}</b>「{save.guess[s.id].text}」<small>{new Date(save.guess[s.id].at).toLocaleDateString("ja-JP")}に封をしました。答えが出る話まで、あけられません。</small></li>)}</ul></section>}
      <section><h2>回想</h2>{EPISODES.slice(0, MADE).map(([t], e) => save.best > firstOf(e + 1) && <React.Fragment key={t}><h3>第{e + 1}話　{t}</h3><ol className="steps">{STEPS.map((s, i) => s.ep === e + 1 && <li key={s.id}><button disabled={i >= save.best} onClick={() => onReplay(i)}>{i >= save.best ? "？？？" : s.name}</button></li>)}</ol></React.Fragment>)}</section>
    </Room>
  );
}
function Take({ label, take }) {
  const url = useMemo(() => URL.createObjectURL(take.blob), [take]);
  useEffect(() => () => { URL.revokeObjectURL(url); amb.hold(false); }, [url]);
  return <div className="take"><b>{label}</b><small>{new Date(take.at).toLocaleDateString("ja-JP")}　{titleOf(take.sid)}{take.entry && `　音程 ${Math.round(take.entry.axes.acc * 100)}`}</small><audio controls src={url} aria-label={label} onPlay={() => amb.hold(true)} onPause={() => amb.hold(false)} onEnded={() => amb.hold(false)} /></div>;
}

// 名前と見た目。物語の途中でも変えられる
function Profile({ save, onProfile }) {
  const [name, setName] = useState(nameOf(save)), [sure, setSure] = useState(false), next = name.trim() || HERO_NAME[save.hero], back = () => { setName(nameOf(save)); setSure(false); }; // 名前は、もう一度たしかめてから変える
  return <div className="profile maker">
    <fieldset><legend>見た目</legend>{[["hero_m", "黒髪の主人公"], ["hero_f", "ポニーテールの主人公"]].map(([h, t]) => <button key={h} aria-pressed={save.hero === h} aria-label={t} className={h} onClick={() => { const own = save.name && !Object.values(HERO_NAME).includes(save.name), n = own ? save.name : HERO_NAME[h]; setName(n); setSure(false); onProfile({ hero: h, name: n }); }}><img src={art(h)} alt="" /></button>)}</fieldset>
    {sure ? <div className="rename" role="group" aria-label="名前の確認"><p>「<b>{next}</b>」で、いいですか？</p><button type="button" className="yes" onClick={() => { setName(next); setSure(false); onProfile({ name: next }); }}>はい</button><button type="button" onClick={back}>もとのまま</button></div>
      : <form onSubmit={(e) => { e.preventDefault(); if (next !== nameOf(save)) setSure(true); else setName(next); }}><label>名前<input value={name} maxLength={8} autoComplete="off" enterKeyHint="done" onChange={(e) => setName(e.target.value)} /></label>{next !== nameOf(save) && <button>この名前にする</button>}</form>}
  </div>;
}
function Cast({ save }) {
  const list = CAST.map((c) => [c, known(c, save, save.flags)]);
  return <section><h2>出会った人（{list.filter((x) => x[1]).length} / {CAST.length + 1}）</h2><ul className="castlist">
    {list.map(([c, who]) => <li key={c.id} className={who ? "k-" + c.id : "hidden k-" + c.id}><span><img src={art(c.id)} alt="" loading="lazy" /></span><div>{who ? <><b>{who.name}</b><small>{who.role}</small><p>{who.text}</p></> : <b>まだ会っていない</b>}{c.ep > MADE ? <em>第{c.ep}話　Coming soon</em> : null}</div></li>)}
    <li className="hidden blank"><span /><div><b>まだ会っていない</b></div></li>
  </ul></section>;
}
export function Status({ save, onBack, backLabel, onEquip, onDojo, onProfile, onFeedback, onPal }) {
  const [tab, setTab] = useState("hero"), l = levelOf(save.xp), st = statsOf(save.xp, save.equip);
  return (
    <Room bg="dojo" title="マイページ" onBack={onBack} backLabel={backLabel}>
      <div className="levels tabs" role="group" aria-label="表示"><button aria-pressed={tab === "hero"} onClick={() => setTab("hero")}>キャラクター</button><button aria-pressed={tab === "voice"} onClick={() => setTab("voice")}>ほんとうの歌声</button><button aria-pressed={tab === "cast"} onClick={() => setTab("cast")}>出会った人</button></div>
      {tab === "cast" ? <Cast save={save} /> : tab === "hero" ? <>
        <div className="herocard"><img src={art(save.hero)} alt="" /><div>
          <h2>{nameOf(save)}</h2><p className="lv">Lv.<b>{l.level}</b></p>
          <div className="xpbar" role="meter" aria-label="次のレベルまで" aria-valuemin="0" aria-valuemax={l.next || 1} aria-valuenow={l.into}><i style={{ width: l.next ? (l.into / l.next) * 100 + "%" : "100%" }} /></div>
          <small>{l.next ? <>次のレベルまで<wbr /><span className="nb">あと {l.next - l.into}</span></> : "これ以上は上がりません"}</small>
          <dl>{Object.entries(STAT).map(([k, n]) => <div key={k}><dt>{n}</dt><dd>{st[k]}</dd></div>)}</dl>
        </div></div>
        <ul className="tally">{[["道場", BELTS[beltOf(save.stars).i][0]], ["祓ったノイズ", save.foes.length + Object.keys(save.won).filter((k) => save.won[k] && !k.startsWith("q")).length], ["手がかり", `${save.clues.length} / ${Object.keys(CLUES).length}`], ["テープ", `${save.tapes.length} / ${TAPES.length}`], ["歌った回数", save.log.length + save.open.length], ["夜光貨", save.coin]].map(([a, b]) => <li key={a}><small>{a}</small><b>{b}</b></li>)}</ul>
        {palsOf(save).length > 1 && <section><h2>となりで戦う仲間</h2><Pals save={save} onPal={onPal} /></section>}
        <Items save={save} onEquip={onEquip} ids={save.items} />
        <section><h2>主人公を変える</h2><Profile save={save} onProfile={onProfile} /></section>
        <button className="quietbtn" onClick={onFeedback}><MessageSquare size={16} />ご意見・ご感想を送る</button>
      </> : <Voice save={save} onDojo={onDojo} />}
    </Room>
  );
}
// 正解のメロディがない歌の記録。物差しがちがうので、上の「音程」とは混ぜない
function OpenLog({ list }) {
  if (!list?.length) return null;
  return <section><h2>好きな曲の記録</h2><ul className="diffs">{list.slice(-8).reverse().map((r) => <li key={r.at}><span>{r.name || "曲名なし"}</span><b>{r.feel != null ? FEELS[r.feel] : r.total != null ? r.total.toFixed(1) + "点" : "測定不能"}</b><em>{r.beaten}体</em></li>)}</ul><p className="fine">端末が測った聴き心地です。原曲どおりかは測っていません。</p></section>;
}
function Voice({ save, onDojo }) {
  const c = current(save.log), tip = advise(save.log), sets = useMemo(() => { const m = new Map(); for (const r of save.log) { const k = r.sid + "|" + r.key; m.set(k, [...(m.get(k) || []), r]); } return [...m.entries()].sort((a, b) => b[1].length - a[1].length); }, [save.log]);
  const [pick, setPick] = useState(null), [span, setSpan] = useState(null);
  if (!c) return <><p>まだ記録がありません。戦いで歌うと、マイクで測れた声だけがここに残ります。</p><OpenLog list={save.open} /></>;
  const [, runs] = sets.find(([k]) => k === pick) || sets[0], diff = compare(save.log, runs[0].sid, runs[0].key, span), W = 560, H = 150, x = (i) => 34 + (i / Math.max(1, runs.length - 1)) * (W - 50), y = (v) => 12 + (1 - v) * (H - 34);
  return <>
    <p className="fine">マイクで測った値です。レベルや装備では変わりません。</p>
    <div className="voicenow"><Radar5 items={c.axes} /><div>
      <p>直近 {c.runs} 回の平均</p>
      {c.low != null && <p>安定して歌えた音域<br /><b>{noteName(c.low)} 〜 {noteName(c.high)}</b></p>}
      <p>いま伸ばすなら<br /><b>{tip.axis}</b></p><button className="go" onClick={() => onDojo(tip.lesson[0])}><Swords size={18} />{tip.lesson[1]}の稽古</button>
    </div></div>
    <section><h2>同じ曲での変化</h2>
      <label className="pick">曲<select value={pick || sets[0][0]} onChange={(e) => setPick(e.target.value)}>{sets.map(([k, r]) => <option key={k} value={k}>{titleOf(r[0].sid)}　キー{r[0].key > 0 ? "+" : ""}{r[0].key}（{r.length}回）</option>)}</select></label>
      <svg viewBox={`0 0 ${W} ${H}`} className="trend" role="img" aria-label={`音程の変化。${runs.map((r) => Math.round(r.axes.acc * 100)).join("、")}`}>
        {[0, 0.5, 1].map((v) => <g key={v}><line x1="34" x2={W - 10} y1={y(v)} y2={y(v)} /><text x="26" y={y(v) + 4} textAnchor="end">{v * 100}</text></g>)}
        <polyline points={runs.map((r, i) => x(i) + "," + y(r.axes.acc)).join(" ")} />
        {runs.map((r, i) => <circle key={i} cx={x(i)} cy={y(r.axes.acc)} r="4.5"><title>{new Date(r.at).toLocaleDateString("ja-JP")} 音程 {Math.round(r.axes.acc * 100)}</title></circle>)}
        <text x={W - 10} y={H - 4} textAnchor="end">音程（左が古い記録）</text>
      </svg>
      <div className="levels" role="group" aria-label="比べる相手">{[[null, "はじめの頃と"], [7, "前の週と"], [30, "前の月と"]].map(([d, n]) => <button key={n} aria-pressed={span === d} onClick={() => setSpan(d)}>{n}</button>)}</div>
      {diff ? <ul className="diffs">{diff.map((d) => { const v = Math.round((d.now - d.past) * 100); return <li key={d.k}><span>{d.name}</span><b>{Math.round(d.past * 100)} → {Math.round(d.now * 100)}</b><em className={v > 0 ? "up" : ""}>{v > 0 ? "+" : ""}{v}</em></li>; })}</ul> : <p>比べるには、同じ曲・同じキーの記録がもう少し必要です。</p>}
    </section>
    <OpenLog list={save.open} />
  </>;
}
