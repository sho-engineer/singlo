// 運営の部屋（/office/）: アクセスの集計と、届いた声。入れるのは登録した端末だけ（office.js）
import React, { useEffect, useState } from "react";
import { Inbox } from "./Feedback";
import { Bars, SRC, DEV, num, pct, sum } from "./tables";
import { Flow, Game, Troubles } from "./GameStats";
import "./office.css";
const LANG = { ja: "日本語", en: "英語", zh: "中国語", tl: "タガログ語", th: "タイ語", ms: "マレー語" }, SEEN = { first: "はじめて", again: "2回目以降" };
const ITEM = { deck: "カセットデッキ（登場人物）", clock: "止まった時計", tv: "モニター（遊び方）", lolo: "ロロと話す", note: "ノートを開く", photo: "仲間の写真", window: "窓の外", remote: "各話のあらすじ", dojo: "歌の道場", tag: "店の札" };
const STEPS = [["view", "開いた"], ["move", "歩き出した"], ["town", "町に着いた"], ["room", "店に入った"], ["voice", "声を貸す場面"], ["end", "最後の題名まで"]], STAY = [["stay:s10", "10秒未満"], ["stay:s30", "10〜30秒"], ["stay:s60", "30秒〜1分"], ["stay:s180", "1〜3分"], ["stay:s999", "3分以上"]];
const GOALS = [["end", "最後まで見た"], ["lit", "声を届けた"], ["note", "ノートに書いた"]];
const ask = (body) => fetch("/api/pay", { method: "POST", headers: { "Content-Type": "application/json", "x-office": "1" }, body: JSON.stringify(body) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
// 応援してくれた人の名前: 読んでから、のせる
function Cheers() {
  const [names, setNames] = useState(null), [bad, setBad] = useState(false), go = async (b) => { const x = await ask(b); setBad(!x); if (x) setNames(x.names); }; useEffect(() => { go({ do: "names" }); }, []);
  return <section><h2>応援してくれた人の名前</h2><p className="sub">「のせる」を押すと、ゲームのエンディングと応援のページに出ます。だれかの本名、いやな言葉、宣伝は外してください。</p>{bad && <p className="error" role="alert">読めませんでした。</p>}{names && !names.length && <p>まだありません。</p>}<ul className="mails">{(names || []).map((x) => <li key={x.id}><div><b>{x.name}</b>{x.big && <em>とくべつ応援</em>}<br /><small>{x.ok ? "のせています" : "まだのせていません"}</small></div>{!x.ok && <button onClick={() => go({ do: "judge", id: x.id, ok: true })}>のせる</button>}<button onClick={() => confirm(`「${x.name}」を外しますか？`) && go({ do: "judge", id: x.id, ok: false })}>外す</button></li>)}</ul></section>;
}
const MSG = { 401: "鍵がちがいます。", 429: "しばらくしてから試してください。" };

function Days({ days }) {
  const [at, setAt] = useState(null), W = innerWidth < 720 ? 350 : 1000, H = 200, L = 36, B = 24, max = Math.max(4, ...days.map((d) => d.n.view || 0)), step = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1e3, 2e3, 5e3, 1e4, 1e5].find((x) => max / x <= 4) || max, top = Math.ceil(max / step) * step, y = (v) => 10 + (H - B - 10) * (1 - v / top), w = (W - L) / days.length, bar = Math.min(24, Math.max(2, w - 2)), d = at === null ? null : days[at];
  return <figure className="days"><figcaption><h2>日ごとの訪問</h2><p aria-live="polite">{d ? <><b>{d.day.slice(5).replace("-", "/")}</b>　訪問 {num(d.n.view || 0)}　最後まで {num(d.n.end || 0)}　声 {num(d.n.lit || 0)}　ノート {num(d.n.note || 0)}</> : "棒に触れると、その日の数が出ます。"}</p></figcaption>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`日ごとの訪問数。最大 ${Math.max(0, ...days.map((x) => x.n.view || 0))}`} onPointerLeave={() => setAt(null)}>
      {Array.from({ length: Math.round(top / step) + 1 }, (_, i) => <g key={i}><line x1={L} x2={W} y1={y(i * step)} y2={y(i * step)} /><text x={L - 7} y={y(i * step) + 4} textAnchor="end">{num(i * step)}</text></g>)}
      {days.map((x, i) => { const v = x.n.view || 0, h = H - B - y(v), cx = L + w * i + w / 2, r = Math.min(4, h, bar / 2); return <g key={x.day} onPointerEnter={() => setAt(i)} onPointerDown={() => setAt(i)}><rect className="hit" x={L + w * i} y="0" width={w} height={H} />{v > 0 && <path className={at === i ? "on" : ""} d={`M${cx - bar / 2},${H - B}v${-(h - r)}q0,${-r} ${r},${-r}h${bar - 2 * r}q${r},0 ${r},${r}v${h - r}z`} />}{(days.length - 1 - i) % Math.ceil(days.length / (W < 500 ? 5 : 8)) === 0 && <text x={cx} y={H - 6} textAnchor="middle">{x.day.slice(5).replace("-", "/")}</text>}</g>; })}
    </svg></figure>;
}
function Split({ title, dim, names, n, note }) {
  const keys = [...new Set(Object.keys(n).filter((k) => k.startsWith(dim + "=") && k.endsWith("|view")).map((k) => k.slice(dim.length + 1, -5)))].map((k) => [k, (x) => n[`${dim}=${k}|${x}`] || 0]).sort((a, b) => b[1]("view") - a[1]("view"));
  return <section><h2>{title}</h2>{note && <p className="sub">{note}</p>}{keys.length ? <div className="scroll"><table><thead><tr><th scope="col"></th><th scope="col">訪問</th>{GOALS.map((g) => <th scope="col" key={g[0]}>{g[1]}</th>)}</tr></thead><tbody>{keys.map(([k, v]) => <tr key={k}><th scope="row">{names[k] || k}</th><td>{num(v("view"))}</td>{GOALS.map((g) => <td key={g[0]}>{pct(v(g[0]), v("view"))}</td>)}</tr>)}</tbody></table></div> : <p>まだありません。</p>}</section>;
}
function Stats({ all, game, errs, span, setSpan }) {
  const [own, setOwn] = useState(() => { try { return !!localStorage.getItem("singlo-owner"); } catch { return false; } }), days = all.slice(-span), play = game.slice(-span), g = sum(play), before = all.slice(-span * 2, -span), n = sum(days), p = sum(before), v = (k) => n[k] || 0, full = before.length === span && (p.view || 0) > 0;
  const mine = () => { try { own ? localStorage.removeItem("singlo-owner") : localStorage.setItem("singlo-owner", "1"); setOwn(!own); } catch { /* 残せない端末 */ } };
  const csv = (days, name) => { const keys = [...new Set(days.flatMap((d) => Object.keys(d.n)))].sort(), a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + ["日付," + keys.join(","), ...days.map((d) => d.day + "," + keys.map((k) => d.n[k] || 0).join(","))].join("\n")], { type: "text/csv" })); a.download = `${name}-${days.at(-1).day}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e3); };
  return <>
    <div className="tools"><div role="group" aria-label="期間">{[[1, "今日"], [7, "7日"], [30, "30日"], [90, "90日"]].map(([d, t]) => <button key={d} aria-pressed={span === d} onClick={() => setSpan(d)}>{t}</button>)}</div><nav className="jump" aria-label="ページの中"><a href="#game">ゲーム</a><a href="#site">サイト</a></nav></div>
    <Flow site={v("view")} g={g} />
    <Troubles e={sum(errs.slice(-span))} />
    <Game g={g} />
    <h2 className="part" id="site">サイト（第0話）</h2>
    <div className="heads"><div><span>訪問</span><b>{num(v("view"))}</b><small>{full ? `前の${span}日は ${num(p.view)}` : `うち、はじめて ${num(v("seen=first|view"))}`}</small></div>{GOALS.map(([k, t]) => <div key={k}><span>{t}</span><b>{pct(v(k), v("view"))}</b><small>{num(v(k))}回{full && `・前は ${pct(p[k] || 0, p.view)}`}</small></div>)}</div>
    {!v("view") && <p className="empty">この期間の訪問は、まだありません。</p>}
    {span > 1 && <Days days={days} />}
    <div className="two">
      <Bars title="どこまで進んだか" note="割合は、開いた回数に対するものです。" of={v("view")} rows={STEPS.map(([k, t]) => [t, v(k), pct(v(k), v("view"))])} />
      <Bars title="調べられた物" rows={Object.entries(ITEM).map(([k, t]) => [t, v("item:" + k), pct(v("item:" + k), v("view"))]).sort((a, b) => b[1] - a[1])} />
      <Split title="どこから来たか" dim="src" names={SRC} n={n} note="リンクの最後に ?from=好きな名前 を付けると、その名前で分かれます（半角英数字）。" />
      <Split title="言葉" dim="lang" names={LANG} n={n} />
      <Split title="端末" dim="dev" names={DEV} n={n} />
      <Split title="はじめてか、2回目以降か" dim="seen" names={SEEN} n={n} />
      <Bars title="見ていた時間" note="開いてから、最初に画面を離れるまで。" rows={STAY.map(([k, t]) => [t, v(k), ""])} />
      <Bars title="そのほか" rows={[["声・ハミングで届けた", v("lit:mic"), ""], ["長押しで届けた", v("lit:hold"), ""], ["1タップで届けた", v("lit:tap"), ""], ["感想を書いた", v("note:say"), ""], ["質問した", v("note:ask"), ""], ["赤ペンを送った", v("note:words"), ""], ["言葉を変えた", v("tune"), ""], ["音を消した", v("mute"), ""], ["スキップした", v("skip"), ""]]} />
    </div>
    <section className="about"><h2>この数字について</h2><p>サイトは「開いた回数」です。同じ人が2回開けば2回です。ゲームの場面は、1台の端末につき1回だけ数えます。日付は日本時間です。</p><p>名前・IPアドレス・訪問者の番号は保存しません。追跡しない設定のブラウザ、検索ロボットは数えません。サイトでスキップや目次で飛んだ場面は「進んだ」に入れません。</p><div className="saves"><button onClick={() => csv(play, "sabi-game")}>ゲームをCSVで保存</button><button onClick={() => csv(days, "sabi-zero")}>サイトをCSVで保存</button></div><button aria-pressed={own} onClick={mine}>{own ? "この端末は数えていません（数えるに戻す）" : "この端末を数えないようにする"}</button></section>
  </>;
}
const post = (body) => fetch("/api/office", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), OUT = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), IN = (t) => Uint8Array.from(atob(t.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const device = () => (/iPhone/.test(navigator.userAgent) ? "iPhone" : /iPad/.test(navigator.userAgent) ? "iPad" : /Android/.test(navigator.userAgent) ? "Android" : /Mac/.test(navigator.userAgent) ? "Mac" : /Windows/.test(navigator.userAgent) ? "Windows" : "端末"), when = (t) => new Date(t).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
// 入口の管理: 登録した端末、追加の受付、最近入った記録
function Doors({ onOut }) {
  const [d, setD] = useState(null), [msg, setMsg] = useState(""), ask = async (b) => { const r = await post(b).catch(() => null); if (r?.ok) { setD(await r.json()); setMsg(""); } else setMsg("操作できませんでした。もう一度入り直してください。"); };
  useEffect(() => { ask({ do: "devices" }); }, []);
  return <div className="doors">{msg && <p className="error" role="alert">{msg}</p>}{d && <><section><h2>入れる端末</h2><ul className="mails">{d.devices.map((x) => <li key={x.id}><div><b>{x.name}</b>{x.me && <em>この端末</em>}<br /><small>最後に入った {when(x.last || x.at)}</small></div>{!x.me && <button onClick={() => confirm(`${x.name} を外しますか？　すぐに入れなくなります。`) && ask({ do: "remove", id: x.id })}>外す</button>}</li>)}</ul>
      {d.until ? <p role="status"><b>受付中</b>（{when(d.until)} まで）。追加する端末でこのページを開き、鍵を入れて登録してください。1台登録すると閉まります。</p> : <><p className="sub">ふだんは、鍵を知っていても新しい端末は登録できません。</p><button onClick={() => ask({ do: "allow" })}>端末を追加できるようにする（10分だけ）</button></>}</section>
    <section><h2>最近入った記録</h2><p className="sub">身に覚えのない記録があったら、その端末を外し、Vercel の FEEDBACK_KEY を変えてください。登録はすべて消えます。</p><ul>{d.log.map((x, i) => <li key={i}>{when(x.at)}　{x.name}</li>)}</ul></section></>}<button onClick={async () => { await post({ do: "leave" }).catch(() => 0); onOut(); }}>出る</button></div>;
}
export function Office({ start }) {
  const [tab, setTab] = useState(start), [key, setKey] = useState(""), [open, setOpen] = useState(false), [ready, setReady] = useState(null), [first, setFirst] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), [days, setDays] = useState([]), [game, setGame] = useState([]), [box, setBox] = useState({ items: [], words: [], polls: [] }), [span, setSpan] = useState(7), [errs, setErrs] = useState([]);
  const load = async () => { setMsg(""); try { const h = { headers: { "x-office": "1" } }, [a, b, c, e] = await Promise.all([fetch("/api/stats?days=180", h), fetch("/api/feedback", h), fetch("/api/stats?days=180&of=game", h), fetch("/api/stats?days=180&of=err", h)]), bad = [a, b, c, e].find((r) => !r.ok); if (bad) { if (bad.status === 401) setOpen(false); return setMsg(bad.status === 401 ? "時間がたったので、もう一度入ってください。" : MSG[bad.status] || "読めませんでした。"); } setDays((await a.json()).days); setGame((await c.json()).days); setErrs((await e.json()).days); setBox(await b.json()); setOpen(true); } catch { setMsg("つながりませんでした。"); } };
  useEffect(() => { (async () => { try { const r = await post({ do: "state" }); if (!r.ok) return setReady("off"); const s = await r.json(); setReady(true); setFirst(!s.ready); if (s.open) load(); } catch { setMsg("つながりませんでした。"); } })(); }, []);
  const go = (t) => { setTab(t); if (t !== "doors") history.replaceState(null, "", "#" + t); };
  const pass = async (adding) => { setMsg(""); setBusy(true); try {
    const q = await post({ do: "challenge", ...(adding && { key }) }); if (q.status === 403) return setMsg("いまは端末を追加できません。登録済みの端末で「入口」を開き、追加の受付を始めてください。"); if (!q.ok) return setMsg(MSG[q.status] || "いまは入れません。"); const { c, rp, ids } = await q.json(), challenge = IN(c); let r;
    if (adding) { const k = await navigator.credentials.create({ publicKey: { challenge, rp: { id: rp, name: "サビどろぼう 運営の部屋" }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: "運営", displayName: "運営" }, pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }], authenticatorSelection: { residentKey: "required", userVerification: "required" }, timeout: 120000 } }); r = await post({ do: "add", key, name: device(), id: OUT(k.rawId), pk: OUT(k.response.getPublicKey()), client: OUT(k.response.clientDataJSON) }); }
    else { const k = await navigator.credentials.get({ publicKey: { challenge, rpId: rp, allowCredentials: ids.map((id) => ({ type: "public-key", id: IN(id) })), userVerification: "required", timeout: 120000 } }); r = await post({ do: "enter", id: OUT(k.rawId), client: OUT(k.response.clientDataJSON), auth: OUT(k.response.authenticatorData), sig: OUT(k.response.signature) }); if (r.status === 401) return setMsg("この端末は登録されていません。"); }
    if (!r.ok) return setMsg(MSG[r.status] || "登録できませんでした。もう一度試してください。"); setKey(""); setFirst(false); await load();
  } catch (e) { setMsg(e?.name === "NotAllowedError" ? "取り消されたか、時間切れです。もう一度試してください。" : "このブラウザでは使えません。Safari か Chrome の新しい版で開いてください。"); } finally { setBusy(false); } };
  const TABS = [["stats", "集計"], ["feedback", `届いた声 ${box.items.length + box.words.length + box.polls.length}`], ["cheers", "応援"], ["doors", "入口"]];
  return <div className="office"><header><h1>運営の部屋</h1>{open && <button onClick={load}>更新</button>}</header>
    {!open ? <main className="gate"><form onSubmit={(e) => { e.preventDefault(); pass(true); }}>{msg && <p className="error" role="alert">{msg}</p>}
      {ready === "off" ? <p>まだ使えません。Vercel に FEEDBACK_KEY（16文字以上）と、保存先の Redis を設定してください。</p> : ready && <>{!first && <button type="button" className="go" disabled={busy} onClick={() => pass(false)}>Face ID・指紋で入る</button>}
        <details open={first}><summary>{first ? "最初の端末を登録する" : "この端末をはじめて使う"}</summary><p className="sub">鍵を入れると、この端末の Face ID・指紋・暗証番号で入れるようになります。{first && "最初に登録した端末が、この部屋の持ち主になります。"}</p><label>運営の鍵<input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} /></label><button className={first ? "go" : ""} disabled={!key || busy}>この端末を登録する</button></details></>}</form></main> :
      <main><nav aria-label="表示">{TABS.map(([k, t]) => <button key={k} aria-current={tab === k ? "page" : undefined} onClick={() => go(k)}>{t}</button>)}</nav>{msg && <p className="error" role="alert">{msg}</p>}{tab === "stats" ? <Stats all={days} game={game} errs={errs} span={span} setSpan={setSpan} /> : tab === "doors" ? <Doors onOut={() => { setOpen(false); go("stats"); }} /> : tab === "cheers" ? <Cheers /> : <Inbox box={box} />}</main>}
  </div>;
}
