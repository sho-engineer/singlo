// 引き継ぎ: ログインすると、ほかの端末でも続きから遊べる。ログインしなくても、ゲームはすべて遊べる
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
  return <button className="contin" onClick={onPick}><img src={art(a.hero)} alt="" /><span><small>{icon}{title}</small><b>{a.where}</b><em>{a.name && <><span className="nb">{a.name}　</span><wbr /></>}<span className="nb">Lv.{a.lv}　</span><wbr /><span className="nb">歌本 {a.songs}曲</span></em>{at && <em>{when(at)} に保存</em>}</span></button>;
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
    <div className="levels" role="group" aria-label="ログイン方法">{[["login", "ログイン"], ["signup", "新規登録"]].map(([k, t]) => <button key={k} aria-pressed={mode === k} onClick={() => { setMode(k); setErr(""); }}>{t}</button>)}</div>
    <form className="enter" onSubmit={(e) => { e.preventDefault(); go(mode, { name: name.trim(), password: pass }); }}>
      <label>ユーザー名<input value={name} minLength={3} maxLength={20} autoComplete="username" autoCapitalize="none" spellCheck="false" required onChange={(e) => setName(e.target.value)} />{fresh && <small>3〜20文字。本名は使わないでください。</small>}</label>
      <label>パスワード<input type="password" value={pass} minLength={fresh ? 8 : undefined} maxLength={128} autoComplete={fresh ? "new-password" : "current-password"} required onChange={(e) => setPass(e.target.value)} />{fresh && <small>8文字以上。<span className="nb">忘れると再設定できません。</span></small>}</label>
      {err && <p className="error" role="alert">{err}</p>}
      <button className="go" disabled={busy}>{fresh ? <UserPlus size={20} /> : <LogIn size={20} />}{busy ? "接続しています" : fresh ? "登録する" : "ログイン"}</button>
    </form>
    {gid && <div className="gsi"><small>または</small><div ref={box} /><p className="fine">Googleアカウントを識別する番号だけを使います。名前・メールアドレス・顔写真は保存しません。</p></div>}
  </>;
}
// first = 続きを預けるために来た（はじめて使う人のほうを、先に開く）
export function Handover({ onBack, backLabel, rain, first }) {
  const c = useCloud(), [out, setOut] = useState(null), [err, setErr] = useState("");
  useEffect(() => { amb.scene("room", rain); return () => amb.leave(); }, []);
  return (
    <Room bg="room" title="ログイン" onBack={onBack} backLabel={backLabel}>
      {c.state === "clash" ? <section className="clashpick"><h2>どちらのデータで続けますか？</h2><p>選ばなかったほうのデータは削除されます。</p>
        <Pick title="アカウントのデータ" icon={<Cloud size={16} />} d={c.theirs.d} at={c.theirs.at} onPick={() => c.choose(false)} />
        <Pick title="この端末のデータ" icon={<Smartphone size={16} />} d={snapshot()} onPick={() => c.choose(true)} />
      </section> : c.state === "on" ? <>
        <div className="signed"><span aria-hidden="true">{c.offline ? <CloudOff size={30} /> : <Cloud size={30} />}</span><div><b>{c.user.name}</b><p role="status">{c.offline ? "通信できません。接続が戻りしだい保存します。" : c.saved ? when(c.saved) + " に保存しました" : "続きを自動で保存しています"}</p></div></div>
        <p>ほかの端末でも、同じユーザー名でログインすると続きから遊べます。</p>
        {out !== "bye" ? <button className="plain" onClick={() => setOut("bye")}><LogOut size={18} />ログアウト</button>
          : <section className="sure"><h2>この端末のデータをどうしますか？</h2><div className="acts"><button className="go" onClick={() => { setOut(null); c.leave(false); }}>データを残してログアウト</button><button onClick={() => { setOut(null); c.leave(true); }}>データを削除してログアウト<small>ほかの人も使う端末の場合はこちら</small></button><button className="quietbtn" onClick={() => setOut(null)}>やめる</button></div></section>}
        {out !== "erase" ? <button className="quietbtn" onClick={() => setOut("erase")}><Trash2 size={16} />アカウントを削除</button>
          : <section className="sure"><h2>アカウントを削除しますか？</h2><p>アカウントに保存したデータもすべて削除されます。<span className="nb">元に戻すことはできません。</span><span className="nb">この端末のデータは残ります。</span></p><div className="acts"><button onClick={async () => { setErr(""); if (await c.erase()) setOut(null); else setErr("削除できませんでした。通信状況を確認してください。"); }}>削除する</button><button className="quietbtn" onClick={() => setOut(null)}>やめる</button></div></section>}
        {err && <p className="error" role="alert">{err}</p>}
      </> : c.state === "out" ? <>
        <p>{first ? <>ユーザー名を登録すると、<span className="nb">進行状況が保存され、</span><span className="nb">ほかの端末でも続きから遊べます。</span></> : <>ログインすると、<span className="nb">ほかの端末でも続きから遊べます。</span></>}<span className="nb">ログインしなくても、<wbr />ゲームはすべて遊べます。</span></p>
        <Enter first={first} />
        <p className="fine">保存するのは、主人公の名前、物語の進行状況、歌本、歌の測定結果です。<span className="nb">歌声の録音は送信しません。</span></p>
      </> : <p>現在、ログインを利用できません。続きはこの端末に残っています。</p>}
    </Room>
  );
}
