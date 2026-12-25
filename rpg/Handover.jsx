// 引き継ぎ: ログインすると、ほかの端末でも続きから遊べる。しなくても、全部遊べる
import React, { useEffect, useRef, useState } from "react";
import { Cloud, CloudOff, LogIn, LogOut, Smartphone, Trash2, UserPlus } from "lucide-react";
import { Room } from "./Places";
import { amb } from "./amb";
import { cloud, about, snapshot } from "./cloud";
import { useCloud } from "./useCloud";
import { art } from "./ui";

let gsi; // Googleのボタンは、この画面を開いて、使えるときだけ読み込む
const google = () => (gsi ??= new Promise((ok, no) => { const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true; s.onload = () => ok(window.google); s.onerror = no; document.head.appendChild(s); }));
const when = (t) => new Date(t).toLocaleString("ja-JP", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

function Pick({ title, icon, d, at, onPick }) {
  const a = about(d); if (!a) return null;
  return <button className="contin" onClick={onPick}><img src={art(a.hero)} alt="" /><span><small>{icon}{title}</small><b>{a.where}</b><em>{a.name && a.name + "　"}Lv.{a.lv}　歌本 {a.songs}曲</em>{at && <em>{when(at)} に保存</em>}</span></button>;
}
function Enter({ first }) {
  const [mode, setMode] = useState(first ? "signup" : "login"), [name, setName] = useState(""), [pass, setPass] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false), [gid, setGid] = useState(null), box = useRef(), alive = useRef(true);
  const go = async (path, body) => { setBusy(true); setErr(""); const e = await cloud.enter(path, body); if (alive.current) { setBusy(false); if (e) setErr(e); } };
  useEffect(() => { alive.current = true; fetch("/api/auth/config").then((r) => r.json()).then((c) => alive.current && setGid(c.google || null)).catch(() => {}); return () => { alive.current = false; }; }, []);
  useEffect(() => {
    if (!gid || !box.current) return;
    let id;
    google().then((g) => {
      if (!alive.current || !box.current) return;
      g.accounts.id.initialize({ client_id: gid, callback: (r) => go("google", { credential: r.credential }), ux_mode: "popup", auto_select: false, itp_support: true });
      g.accounts.id.renderButton(box.current, { theme: "filled_black", shape: "pill", text: "signin_with", locale: "ja", width: 300 });
      id = setTimeout(() => alive.current && (box.current?.querySelector("iframe")?.offsetHeight || 0) < 20 && setGid(null), 4000); // この住所でまだ使えないときは、出さない
    }).catch(() => alive.current && setGid(null));
    return () => clearTimeout(id);
  }, [gid]);
  const fresh = mode === "signup";
  return <>
    <div className="levels" role="group" aria-label="ログインのしかた">{[["login", "ログイン"], ["signup", "はじめて使う"]].map(([k, t]) => <button key={k} aria-pressed={mode === k} onClick={() => { setMode(k); setErr(""); }}>{t}</button>)}</div>
    <form className="enter" onSubmit={(e) => { e.preventDefault(); go(mode, { name: name.trim(), password: pass }); }}>
      <label>ユーザー名<input value={name} minLength={3} maxLength={20} autoComplete="username" autoCapitalize="none" spellCheck="false" required onChange={(e) => setName(e.target.value)} />{fresh && <small>3〜20文字。本名は、使わないで。</small>}</label>
      <label>パスワード<input type="password" value={pass} minLength={fresh ? 8 : undefined} maxLength={128} autoComplete={fresh ? "new-password" : "current-password"} required onChange={(e) => setPass(e.target.value)} />{fresh && <small>8文字以上。メールアドレスを集めないので、<span className="nb">忘れると、もどせません。</span></small>}</label>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="go" disabled={busy}>{fresh ? <UserPlus size={20} /> : <LogIn size={20} />}{busy ? "つないでいます" : fresh ? "はじめる" : "ログイン"}</button>
    </form>
    {gid && <div className="gsi"><small>または</small><div ref={box} /><p className="fine">Googleからは、本人かどうかだけを受けとります。名前・メールアドレス・顔写真は、保存しません。</p></div>}
  </>;
}
// first = 「つづきを残す」から来た（はじめて使う人のほうを、先に開く）
export function Handover({ onBack, backLabel, rain, first }) {
  const c = useCloud(), [out, setOut] = useState(null), [err, setErr] = useState("");
  useEffect(() => { amb.scene("room", rain); return () => amb.leave(); }, []);
  return (
    <Room bg="room" title="引き継ぎ" onBack={onBack} backLabel={backLabel}>
      {c.state === "clash" ? <section className="clashpick"><h2>どちらの続きで、遊びますか</h2><p>えらばなかったほうは、消えます。</p>
        <Pick title="アカウントの続き" icon={<Cloud size={16} />} d={c.theirs.d} at={c.theirs.at} onPick={() => c.choose(false)} />
        <Pick title="この端末の続き" icon={<Smartphone size={16} />} d={snapshot()} onPick={() => c.choose(true)} />
      </section> : c.state === "on" ? <>
        <div className="signed"><span aria-hidden="true">{c.offline ? <CloudOff size={30} /> : <Cloud size={30} />}</span><div><b>{c.user.name}</b><p role="status">{c.offline ? "通信できません。つながったら、保存します。" : c.saved ? when(c.saved) + " に保存しました" : "続きを、自動で保存しています"}</p></div></div>
        <p>ほかの端末でも、同じユーザー名でログインすると、続きから遊べます。</p>
        {out !== "bye" ? <button className="plain" onClick={() => setOut("bye")}><LogOut size={18} />ログアウト</button>
          : <section className="sure"><h2>この端末の続きを、どうしますか</h2><div className="acts"><button className="go" onClick={() => { setOut(null); c.leave(false); }}>残して、ログアウト</button><button onClick={() => { setOut(null); c.leave(true); }}>消して、ログアウト<small>ほかの人も使う端末なら、こちら</small></button><button className="quietbtn" onClick={() => setOut(null)}>やめる</button></div></section>}
        {out !== "erase" ? <button className="quietbtn" onClick={() => setOut("erase")}><Trash2 size={16} />アカウントを消す</button>
          : <section className="sure"><h2>アカウントを、消しますか</h2><p>預けた続きも、すべて消えます。<span className="nb">元には、もどせません。</span><span className="nb">この端末の続きは残ります。</span></p><div className="acts"><button onClick={async () => { setErr(""); if (await c.erase()) setOut(null); else setErr("消せませんでした。通信を確かめてください。"); }}>消す</button><button className="quietbtn" onClick={() => setOut(null)}>やめる</button></div></section>}
        {err && <p className="error" role="alert">{err}</p>}
      </> : c.state === "out" ? <>
        <p>{first ? <>ユーザー名を決めると、<span className="nb">続きを預けておけます。</span><span className="nb">ほかの端末でも遊べます。</span></> : "ログインすると、ほかの端末でも、続きから遊べます。"}<span className="nb">しなくても、全部遊べます。</span></p>
        <Enter first={first} />
        <p className="fine">預けるのは、物語の進み・歌本・マイクで測った数字です。<span className="nb">歌声の録音は、</span><span className="nb">この端末から出ません。</span></p>
      </> : <p>いまは、引き継ぎを使えません。続きは、この端末に残っています。</p>}
    </Room>
  );
}
