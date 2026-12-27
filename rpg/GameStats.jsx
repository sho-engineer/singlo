// 運営の部屋: ゲームの集計。どの場面で止まったか、歌えたか、また来たか
import React, { useState } from "react";
import { STEPS, EPISODES, MADE } from "./story";
import { Bars, SRC, DEV, num, pct } from "./tables";
import { stops, clears, worst } from "./stops";
const KIND = { story: "物語", dojo: "稽古", puzzle: "謎", book: "歌本", hum: "鼻歌", count: "拍", guess: "予想", battle: "戦い" };
export function Flow({ site, g }) {
  const v = (k) => g[k] || 0, list = [["サイトを開いた（回）", site], ["ゲームをはじめて開いた", v("new")], ["第1話をはじめた", v("start")], ...clears(v).flatMap((n, i) => [[`第${i + 1}話を終えた`, n], ...(i ? [] : [["アンケートに答えた", v("poll")]])])];
  return <div className="flow"><Bars title="全体の流れ" note="右の割合は、ひとつ上の段から進んだ割合です。" rows={list.map(([t, n], i) => [t, n, i > 1 ? pct(n, list[i - 1][1]) : ""])} /></div>;
}
function Table({ title, dim, names, g, note }) {
  const keys = [...new Set(Object.keys(g).filter((k) => k.startsWith(dim + "=")).map((k) => k.slice(dim.length + 1, k.indexOf("|"))))].map((k) => [k, (x) => g[`${dim}=${k}|${x}`] || 0]).sort((a, b) => b[1]("start") - a[1]("start") || b[1]("open") - a[1]("open") || (a[0] < b[0] ? -1 : 1));
  return <section className="wide"><h2>{title}</h2>{note && <p className="sub">{note}</p>}{keys.length ? <div className="scroll stopat"><table><thead><tr><th scope="col"></th><th scope="col">はじめた</th>{clears(() => 0).map((_, i) => <React.Fragment key={i}><th scope="col">{i + 1}話<br />終えた</th>{!i && <th scope="col">答え<br />た</th>}</React.Fragment>)}<th scope="col" className="where">いちばん止まっている場面</th></tr></thead><tbody>{keys.map(([k, v]) => { const w = worst(stops(v), 1)[0]; return <tr key={k}><th scope="row">{names[k] || k}{w && <small className="under">{w.ep}話　{w.name} <span>{num(w.stop)}人</span></small>}</th><td>{num(v("start"))}</td>{clears(v).map((n, i) => <React.Fragment key={i}><td>{num(n)}</td>{!i && <td>{num(v("poll"))}</td>}</React.Fragment>)}<td className="where">{w ? <>{w.ep}話　{w.name}<small>{num(w.stop)}人</small></> : "―"}</td></tr>; })}</tbody></table></div> : <p>まだありません。</p>}</section>;
}
const AT = { title: "表紙", town: "町", karaoke: "好きな曲で戦う", dojo: "道場", other: "そのほかの画面" }, BY = { ios: "iPhone・iPad", android: "Android", chrome: "Chrome（PC）", firefox: "Firefox", safari: "Safari（Mac）", other: "そのほか" };
// 画面が止まった・エラーが出た場所。多い順に12件
export function Troubles({ e }) {
  const m = {}; for (const k in e) { const [at, kind, by, ...t] = k.split("|"), id = at + "|" + t.join("|"), x = (m[id] ||= { at, text: t.join("|"), n: 0, stop: 0, by: {} }); x.n += e[k]; if (kind === "stop") x.stop += e[k]; x.by[by] = (x.by[by] || 0) + e[k]; }
  const list = Object.values(m).sort((a, b) => b.stop - a.stop || b.n - a.n), name = (id) => { const s = STEPS.find((s) => s.id === id); return s ? `第${s.ep}話　${s.name}` : AT[id] || id; };
  return <section className="troubles" id="troubles"><h2>不具合</h2>{!list.length ? <p className="empty">この期間に届いた不具合はありません。</p> : <><p className="sub">「止まった」は、画面が出せなくなって、やり直しの案内を出した回数です。</p><ul>{list.slice(0, 12).map((x) => <li key={x.at + x.text} className={x.stop ? "stop" : ""}><b>{name(x.at)}</b><em>{x.stop ? `止まった ${num(x.stop)}回` : `${num(x.n)}回`}</em><span>{Object.entries(x.by).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${BY[k] || k} ${num(n)}`).join("　")}</span><code>{x.text}</code></li>)}</ul></>}</section>;
}
export function Game({ g }) {
  const [ep, setEp] = useState(1), v = (k) => g[k] || 0, all = stops(v), top = worst(all), start = v("start"), max = Math.max(1, ...all.map((r) => r.came)), rows = all.filter((r) => r.ep === ep), one = clears(v)[0], fights = STEPS.filter((s) => s.type === "battle");
  return <section className="game" id="game"><h2 className="part">ゲーム</h2>
    <div className="heads"><div><span>第1話をはじめた</span><b>{num(start)}</b><small>はじめて開いた {num(v("new"))}台のうち {pct(start, v("new"))}</small></div><div><span>第1話を終えた</span><b>{pct(one, start)}</b><small>{num(one)}人</small></div><div><span>声を出して歌った</span><b>{pct(v("sang"), start)}</b><small>{num(v("sang"))}人</small></div><div><span>次の日にまた来た</span><b>{pct(v("day1"), v("new"))}</b><small>{num(v("day1"))}人・7日のうちに {num(v("week1"))}人</small></div></div>
    <section className="worst"><h2>止まった人が多い場面</h2>{top.length ? <ol>{top.map((r) => <li key={r.id}><button onClick={() => { setEp(r.ep); document.getElementById("scenes").scrollIntoView({ block: "start" }); }}><small>第{r.ep}話・{r.boss ? "ボス" : KIND[r.type]}</small><b>{r.name}</b><span>来た {num(r.came)}人のうち <strong>{num(r.stop)}人</strong>（{pct(r.stop, r.came)}）</span></button></li>)}</ol> : <p className="empty">{start ? "来た人が5人をこえた場面から、ここに出します。" : "この期間に遊んだ人は、まだいません。"}</p>}</section>
    <section className="scenes" id="scenes"><h2>どこで止まったか</h2><p className="sub">明るい所が「終えた」、しま模様が「来たけれど、まだ終えていない」人です。遊んでいる途中の人も入ります。</p>
      <div role="group" aria-label="話">{Array.from({ length: MADE }, (_, i) => <button key={i} aria-pressed={ep === i + 1} onClick={() => setEp(i + 1)}>第{i + 1}話</button>)}</div>
      <p className="eptitle">{EPISODES[ep - 1][0]}</p>
      <ol><li className="cols"><span>場面</span><i /><em>来た</em><em className="st">止まった</em></li>{rows.map((r) => <li key={r.id} className={top.some((t) => t.id === r.id) ? "hot" : ""}><span><small>{r.boss ? "ボス" : KIND[r.type]}</small>{r.name}</span><i>{r.did > 0 && <b style={{ width: r.did / max * 100 + "%" }} />}{r.stop > 0 && <s style={{ width: r.stop / max * 100 + "%" }} />}</i><em>{num(r.came)}</em><em className="st">{num(r.stop)}<small>{r.came ? pct(r.stop, r.came) : ""}</small></em>{r.stop > 0 && r.at.length > 0 && <p>{r.at.map(([t, n]) => `${t} ${num(n)}人`).join("　")}</p>}</li>)}</ol></section>
    <div className="two">
      <section><h2>戦いの勝ち負け</h2><p className="sub">数字は回数です。同じ人が何度も挑めば、その数だけ増えます。</p><div className="scroll"><table><thead><tr><th scope="col"></th><th scope="col">勝ち</th><th scope="col">負け</th><th scope="col">とばした</th><th scope="col">勝率</th></tr></thead><tbody>{fights.map((s) => { const w = v("win:" + s.id), l = v("lose:" + s.id); return <tr key={s.id}><th scope="row">{s.ep}話　{s.name}</th><td>{num(w)}</td><td>{num(l)}</td><td>{num(v("pass:" + s.id))}</td><td>{pct(w, w + l)}</td></tr>; })}</tbody></table></div></section>
      <Bars title="冒頭の戦い" note="数字は端末の台数です。1台につき1回だけ数えます。" of={Math.max(1, start)} rows={[["最後まで見た", "cold:end"], ["とばした", "cold:skip"], ["ボタンではなく、声を出した", "cold:voice"]].map(([t, k]) => [t, v(k), pct(v(k), start)])} />
      <Bars title="どの歌で戦ったか" note="数字は回数です。曲名は集めていません。" rows={[["YouTube・自分の曲", "own"], ["みんなの歌", "minna"], ["ゲームの歌", "game"], ["声が入らなかった", "quiet"]].map(([t, k]) => [t, v("song:" + k), pct(v("song:" + k), ["own", "minna", "game", "quiet"].reduce((a, x) => a + v("song:" + x), 0))])} />
      <Bars title="どの長さで歌ったか" note="数字は回数です。声が入ったときだけ数えます。曲名は集めていません。" rows={[["サビだけ", "sabi"], ["1番だけ", "one"], ["1曲まるごと", "all"]].map(([t, k]) => [t, v("size:" + k), pct(v("size:" + k), ["sabi", "one", "all"].reduce((a, x) => a + v("size:" + x), 0))])} />
      <Bars title="つまずいた所" note="数字は端末の台数です。1台につき1回だけ数えます。" of={Math.max(1, start)} rows={[["マイクを使えなかった", "mic:no"], ["YouTubeの動画を開けなかった", "yt:no"], ["15秒の動画を作れなかった", "clip:no"]].map(([t, k]) => [t, v(k), pct(v(k), start)])} />
      <Bars title="みんなに知らせた" note="数字は、ボタンを押した回数です。実際に投稿したかは分かりません。" of={Math.max(1, v("post"))} rows={[["画面を開いた", "post"], ["アプリを選んで送った", "post:app"], ["X", "post:x"], ["Facebook", "post:fb"], ["LINE（挑戦状）", "post:line"], ["リンクをコピー（挑戦状）", "post:copy"], ["絵を保存した", "post:save"]].map(([t, k]) => [t, v(k), k === "post" ? "" : pct(v(k), v("post"))])} />
      <Bars title="挑戦状" note="数字は回数です。同じ人が何度も開けば、その数だけ増えます。" rows={[["送る画面を開いた", "send"], ["届いて、開いた", "open"], ["曲を選んで歌った", "go"], ["勝った", "win"], ["物語へ進んだ", "next"]].map(([t, k], i, all) => [t, v("duel:" + k), i > 1 ? pct(v("duel:" + k), v("duel:" + all[i - 1][1])) : ""])} />
      <Bars title="寄り道" note="数字は回数です。" rows={[["宝箱をあけた", "box"], ["町の外のノイズに勝った", "wild"], ["ふたりで歌った", "duo"], ["応援のページを開いた", "shop"], ["支払いの画面へ進んだ", "shop:go"], ["応援パックを買った", "shop:paid"]].map(([t, k]) => [t, v(k), ""])} />
      <Table title="だれが、どこから来たか" dim="src" names={SRC} g={g} note="ゲームのURLの最後に ?from=t01 のように付けて配ると、その名前ごとに、どこで止まったかが分かれます（半角英数字）。" />
      <Table title="端末" dim="dev" names={DEV} g={g} />
    </div></section>;
}
