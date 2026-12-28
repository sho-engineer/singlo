// 応援のページ: 応援パックの中身と値段、買う前の確認、買ったあとの受け取り（名前・光の色・曲・画集）
import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronRight, Copy, Download, Heart, Pause, Play } from "lucide-react";
import { PLANS, LAW, NAME_MAX, planOf, yen } from "./plans";
import { useShop, buy, settle, restore, refresh, rename, roll, pending, giveUp, ray, pickRay, RAYS } from "./shop";
import { amb } from "./amb";
import { cloud } from "./cloud";
import { art } from "./ui";
import { Room } from "./Places";
import * as tally from "./tally";

const SONGS = [["title", "表紙"], ["town", "港町・雨"], ["town2", "港町・第1話のあと"], ["memory", "思い出"], ["dojo", "コブシ道場"], ["night", "謎解き"], ["mute", "サビどろぼう"], ["dread", "ノイズとの戦い"], ["boss", "ボス戦"], ["win", "勝利"]];
// [絵, 題, ひとこと]。まだ出ていない話の絵は入れない
const ARTS = [["人物", [["hero_m", "ソラ"], ["hero_f", "ハル"], ["sing_m", "歌うソラ"], ["sing_f", "歌うハル"], ["lolo", "ロロ"], ["shihan", "コブシ師範"], ["riku", "陸"], ["ai", "藍"], ["mute", "サビどろぼう"]]],
  ["ノイズ", [["noise", "ノイズ"], ["foe-pair", "ふたつのノイズ"], ["foe-horn", "ラッパのノイズ"], ["foe-thirty", "三十年のノイズ"], ["foe-rope", "縄のノイズ"], ["foe-cymbal", "シンバルのノイズ"], ["foe-eight", "八つ目の穴"], ["foe-jelly", "くらげのノイズ"], ["foe-hand", "手のノイズ"], ["foe-lips", "閉じた口"]]],
  ["景色", [["bg-street", "夜明け横丁・雨"], ["bg-street-dry", "夜明け横丁・雨あがり"], ["bg-shops", "岸壁通り"], ["bg-counter", "店のカウンター"], ["bg-room", "5番ルーム"], ["bg-dojo", "道場"], ["bg-under", "高架下"], ["bg-beach-dry", "浜辺"], ["bg-cape-dry", "岬"], ["bg-hill-day", "丘"], ["bg-bath", "銭湯"], ["bg-dawn", "夜明けの港"]]]];
const FAIL = { 409: "すでに受け取っている内容です。", 429: "しばらくしてから、もう一度お試しください。", 507: "この端末にコードを保存できません。ブラウザのプライベートモードを終了してから、お試しください。", 503: "いまは受けつけていません。" }, NET = "つながりませんでした。お金はかかっていません。もう一度お試しください。";

export function Shop({ paid, onPaid, onBack, backLabel }) {
  const shop = useShop(), m = shop.mine, have = m?.level || 0, [pick, setPick] = useState(null), [news, setNews] = useState(() => (paid === "no" ? "no" : paid ? "look" : pending() ? "left" : null)), [names, setNames] = useState([]), top = useRef(null);
  const look = async (sid) => { setNews("look"); const r = await settle(sid); setNews(r); if (r === "ok") { amb.se("done"); onPaid(); } };
  useEffect(() => { tally.hit("shop"); roll().then(setNames); if (paid === "no") { giveUp(); onPaid(); } else if (paid) look(paid); else { refresh(); if (pending()) settle(undefined, 1).then((r) => setNews(r === "ok" ? "ok" : null)); } }, []);
  useEffect(() => { top.current?.closest(".rpg")?.scrollTo?.(0, 0); top.current?.closest(".sheet")?.scrollTo?.(0, 0); }, [pick]);
  if (pick) return <Room bg="dawn" title="買う前の確認" onBack={() => setPick(null)} backLabel="戻る"><i ref={top} /><Sure plan={pick} have={have} shop={shop} /></Room>;
  return (
    <Room bg="dawn" title="応援する" onBack={onBack} backLabel={backLabel}><i ref={top} />
      <div className="shop">
        {shop.test && <p className="trial">お試し中です。本物のお金は動きません。</p>}
        {news === "look" && <p className="note" role="status">お支払いを確認しています…</p>}
        {news === "ok" && <p className="note good" role="status"><Heart size={20} aria-hidden="true" />ありがとうございます。いまから使えます。</p>}
        {news === "no" && <p className="note" role="status">買うのをやめました。お金はかかっていません。</p>}
        {news === "wait" && <div className="note" role="alert"><p>お支払いを、まだ確認できません。少し待ってから、もう一度確認してください。</p><button onClick={() => look(paid)}>もう一度確認する</button></div>}
        {news === "lost" && <p className="note" role="alert">お支払いはできていますが、この画面には応援コードがありません。下の「応援コードを入れる」に、領収メールに書いてあるコードを入れてください。</p>}
        {have > 0 && <Mine m={m} />}
        {shop.enabled && have < 3 && <><p className="lead">{have ? "差額だけで、上のパックに変えられます。" : <>「サビどろぼう」は、少人数で作っています。<wbr />気に入ったら、続きの制作を応援してください。</>}</p>
          <ul className="plans">{PLANS.filter((p) => p.level > have).map((p) => { const now = p.price - (planAt(have)?.price || 0), under = PLANS.find((x) => x.level === p.level - 1); return (
            <li key={p.id} className={"plan-" + p.id}><h2>{p.name}</h2><p className="price"><b>{now.toLocaleString("ja-JP")}</b>円<small>税込み・1回だけ{have > 0 && "・差額"}</small></p>
              <ul>{under && under.level > have && <li>「{under.name}」の中身すべて</li>}{p.what.map((w) => <li key={w}>{w}</li>)}</ul>
              <button className={p.id === "pack" || have ? "go" : ""} onClick={() => { amb.se("click"); setPick(p); }}>{yen(now)}で応援する</button></li>); })}</ul>
          <p className="calm">買わなくても、物語は全部、同じように遊べます。買っても、点数や強さは変わりません。</p></>}
        {!have && <Enter />}
        {names.length > 0 && <section className="roll"><h2>応援してくれた人</h2><p>{names.map(([n, big], i) => <b key={i} className={big ? "big" : ""}>{n}</b>)}</p></section>}
        {shop.enabled && <Law shop={shop} />}
      </div>
    </Room>
  );
}
const planAt = (n) => PLANS.find((p) => p.level === n);
const Law = ({ shop, open }) => <details className="law" open={open}><summary>特定商取引法に基づく表記<ChevronRight size={17} aria-hidden="true" /></summary><dl>{LAW(shop).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></details>;

function Sure({ plan, have, shop }) {
  const [ok, setOk] = useState(false), [busy, setBusy] = useState(false), [bad, setBad] = useState(null), price = plan.price - (planAt(have)?.price || 0);
  useEffect(() => { const f = (e) => e.persisted && setBusy(false); addEventListener("pageshow", f); return () => removeEventListener("pageshow", f); }, []); // Stripeの画面から「戻る」で帰ってきたとき
  const go = async () => { setBusy(true); setBad(null); const s = await buy(plan.id).catch(() => 0); if (s !== 200) { setBusy(false); setBad(FAIL[s] || NET); } };
  return (
    <div className="shop sure">
      {shop.test && <p className="trial">お試し中です。本物のお金は動きません。</p>}
      <section className="bill"><h2>{plan.name}{have > 0 && "（差額）"}</h2><p className="price"><b>{price.toLocaleString("ja-JP")}</b>円<small>税込み・1回だけ</small></p><ul>{PLANS.filter((p) => p.level > have && p.level <= plan.level).flatMap((p) => p.what).map((w) => <li key={w}>{w}</li>)}</ul></section>
      <ul className="terms"><li>お支払いが終わると、すぐに使えます。エンディングの名前は、内容を確かめてから、翌月末までにのせます。</li><li>お客さまの都合による返品は、お受けできません。使えないときや、説明と違うときは、直すか、全額をお返しします。</li><li>買わなくても、物語は全部、同じように遊べます。買っても、点数や強さは変わりません。</li></ul>
      <label className="agree"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>18歳以上です。18歳未満の場合は、保護者の同意をもらいました。</span></label>
      {bad && <p className="error" role="alert">{bad}</p>}
      <button className="go" disabled={!ok || busy} onClick={go}>{busy ? "開いています…" : "支払いの画面へ進む"}</button>
      <p className="fine">支払いの画面は、決済会社Stripeのページです。カードの番号は、サビどろぼうには届きません。</p>
      <Law shop={shop} />
    </div>
  );
}
function Enter() {
  const [on, setOn] = useState(false), [code, setCode] = useState(""), [bad, setBad] = useState(null), [busy, setBusy] = useState(false);
  const send = async (e) => { e.preventDefault(); setBusy(true); setBad(null); const s = await restore(code).catch(() => 0); setBusy(false); if (s !== 200) setBad(s === 404 ? "このコードは見つかりませんでした。領収メールのコードと見くらべてください。" : FAIL[s] || "つながりませんでした。もう一度お試しください。"); };
  if (!on) return <button className="quietbtn have" onClick={() => setOn(true)}>応援コードを入れる</button>;
  return <form className="enter" onSubmit={send}><label>応援コード（12文字）<input value={code} onChange={(e) => setCode(e.target.value)} autoComplete="off" autoCapitalize="characters" spellCheck="false" maxLength={24} placeholder="XXXX-XXXX-XXXX" autoFocus /></label>{bad && <p className="error" role="alert">{bad}</p>}<button disabled={code.trim().length < 12 || busy}>確認する</button></form>;
}
function Mine({ m }) {
  const [name, setName] = useState(m.name || ""), [msg, setMsg] = useState(null), [copied, setCopied] = useState(false), [color, setColor] = useState(ray()[0]), mark = planAt(m.level);
  const save = async (e) => { e.preventDefault(); setMsg(null); const s = await rename(name.trim()); setMsg(s === 200 ? (name.trim() ? "保存しました。内容を確かめてから、エンディングにのせます。" : "名前を消しました。") : FAIL[s] || "つながりませんでした。もう一度お試しください。"); };
  const copy = async () => { try { await navigator.clipboard.writeText(m.code); setCopied(true); } catch { setCopied(false); } };
  return <>
    <section className="codebox"><h2>{mark.name}<span><Check size={16} aria-hidden="true" />受け取りずみ</span></h2><p>応援コード</p><b className="code">{m.code}</b><button onClick={copy}>{copied ? <Check size={17} /> : <Copy size={17} />}{copied ? "コピーしました" : "コピーする"}</button><p className="fine">端末を変えたときや、記録が消えたときは、このコードを入れると元に戻せます。ほかの人には見せないでください。{cloud.state === "on" && "ログイン中のアカウントにも保存しているので、ほかの端末では、同じアカウントでログインするだけで使えます。"}</p></section>
    <form className="nameit" onSubmit={save}><h2>名前をのせる</h2><label>名前（{NAME_MAX}文字まで。本名でなくてかまいません）<input value={name} maxLength={NAME_MAX} onChange={(e) => { setName(e.target.value); setMsg(null); }} autoComplete="off" /></label><button disabled={name.trim() === (m.name || "")}>{name.trim() || !m.name ? "保存する" : "名前を消す"}</button>
      <p className="fine" role="status">{msg || (m.name ? (m.shown ? "エンディングにのっています。いつでも変えたり、消したりできます。" : "のせる前に、内容を確かめています。") : "のせたくないときは、空のままでかまいません。")}</p></form>
    <section className="rays"><h2>声の光の色</h2><div role="radiogroup" aria-label="声の光の色">{RAYS.map(([id, n, c]) => <button key={id} role="radio" aria-checked={color === id} onClick={() => { amb.se("click"); setColor(id); pickRay(id); }}><i style={{ background: `linear-gradient(90deg, rgba(${c[2]},1), rgba(${c[1]},.95) 30%, rgba(${c[0]},.15))` }} aria-hidden="true" />{n}</button>)}</div></section>
    {m.level >= 2 && <><Songs /><section className="gallery"><h2>画集</h2><p className="fine">絵を押すと、大きく見られます。</p>{ARTS.map(([t, list]) => <div key={t}><h3>{t}</h3><ul className={t === "景色" ? "wide" : ""}>{list.map(([f, n]) => <li key={f}><a href={art(f)} target="_blank" rel="noopener"><img src={art(f)} alt="" loading="lazy" /><span>{n}</span></a></li>)}</ul></div>)}</section></>}
  </>;
}
function Songs() {
  const [on, setOn] = useState(null), au = useRef(null);
  useEffect(() => () => { au.current?.pause(); }, []);
  const play = (f) => { const a = (au.current ||= new Audio()); if (on === f) { a.pause(); return setOn(null); } amb.leave(); a.src = `/rpg/bgm/${f}.mp3`; a.onended = () => setOn(null); a.play().then(() => setOn(f)).catch(() => setOn(null)); };
  return <section className="songs"><h2>ゲームの曲</h2><ul>{SONGS.map(([f, n]) => <li key={f}><button aria-label={`${n}を${on === f ? "止める" : "聴く"}`} onClick={() => play(f)}>{on === f ? <Pause size={20} /> : <Play size={20} />}</button><span>{n}</span><a href={`/rpg/bgm/${f}.mp3`} download={`サビどろぼう_${n}.mp3`} aria-label={`${n}を保存する`}><Download size={19} aria-hidden="true" />保存</a></li>)}</ul><p className="fine">個人で楽しむために使ってください。配ったり、売ったりすることはできません。</p></section>;
}
// エンディングの題字の画面に出す、応援してくれた人。自分の名前は、確かめが終わる前でも、自分の画面にだけ出す
export function Thanks() {
  const shop = useShop(), [names, setNames] = useState([]), own = shop.mine?.name; useEffect(() => { roll().then(setNames); }, []);
  const all = [...(own ? [[own, shop.mine.level === 3 ? 1 : 0]] : []), ...names.filter(([n]) => n !== own)], big = all.filter((x) => x[1]), rest = all.filter((x) => !x[1]), show = [...big, ...rest].slice(0, 6); if (!show.length) return null;
  return <div className="cheers"><small>応援</small><p>{show.map(([n, b], i) => <span key={i} className={b ? "big" : ""}>{n}</span>)}{all.length > 6 && <span>ほか{all.length - 6}人</span>}</p></div>;
}
