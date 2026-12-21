// ログイン・新規登録と、端末のデータ（履歴・お気に入り・予約・設定）のサーバー同期
import React, { useEffect, useState } from "react";
import { LogIn, LogOut, UserPlus, Cloud, CloudOff } from "lucide-react";

const SYNC = "singloSync"; // 最後にサーバーと一致した内容
const synced = (k) =>
  /^(fav|queue|history|lang|dark|liveLayout|nickname|hide|range|singloVideos|ytBest|key\d+)$/.test(
    k,
  );
function snapshot() {
  const d = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (synced(k)) d[k] = localStorage.getItem(k);
  }
  return d;
}
const text = (d) =>
  JSON.stringify(Object.keys(d).sort().map((k) => [k, d[k]]));
function apply(d) {
  for (const k of Object.keys(snapshot())) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(d || {})) localStorage.setItem(k, v);
  localStorage.setItem(SYNC, text(snapshot()));
}
const api = (path, body, method = "POST") =>
  fetch("/api/auth/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    keepalive: method === "PUT",
  });

async function push() {
  const d = snapshot(),
    t = text(d);
  if (t === localStorage.getItem(SYNC)) return true;
  const r = await api("data", d, "PUT");
  if (r.ok) localStorage.setItem(SYNC, t);
  return r.ok;
}

// ログイン状態を確認し、ログイン中は数秒ごとに変更を保存する
export function useAccount() {
  const [user, setUser] = useState(undefined),
    [online, setOnline] = useState(true);
  useEffect(() => {
    let timer, stop;
    (async () => {
      try {
        const me = await (await fetch("/api/auth/me")).json();
        setUser(me.user);
        if (!me.user) return;
        const { data } = await (await fetch("/api/auth/data")).json();
        const local = text(snapshot());
        // 端末側に未保存の変更がなく、サーバー側が新しければ取り込む
        if (data && local === localStorage.getItem(SYNC) && text(data) !== local) {
          apply(data);
          return location.reload();
        }
        if (!data) localStorage.removeItem(SYNC);
        const tick = () =>
          push()
            .then(setOnline)
            .catch(() => setOnline(false));
        tick();
        timer = setInterval(tick, 3000);
        const hide = () => document.visibilityState === "hidden" && tick();
        document.addEventListener("visibilitychange", hide);
        stop = () => document.removeEventListener("visibilitychange", hide);
      } catch {
        // ログイン用サーバーがない配信先（静的ホスティング）では欄ごと隠す
        setUser(undefined);
        setOnline(false);
      }
    })();
    return () => {
      clearInterval(timer);
      stop?.();
    };
  }, []);
  return { user, online };
}

export function Account({ user, online }) {
  const [mode, setMode] = useState("login"),
    [name, setName] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  if (user === undefined) return null;

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const r = await api(mode, { name: name.trim(), password });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || "通信に失敗しました");
      if (j.data) {
        // 既存アカウント: サーバーの内容をこの端末に読み込む
        apply(j.data);
      } else {
        // 初回: この端末の内容をアカウントに保存
        if (!localStorage.nickname || localStorage.nickname === '"ゲスト"')
          localStorage.nickname = JSON.stringify(j.user.name);
        localStorage.removeItem(SYNC);
        await push();
      }
      location.reload();
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "オフラインです" : err.message);
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    await push().catch(() => {});
    await api("logout").catch(() => {});
    // 共有端末でも他の人に見えないよう、この端末の同期データを消す
    apply({});
    localStorage.removeItem(SYNC);
    location.reload();
  }

  if (user)
    return (
      <div className="account">
        <p className="row">
          {online ? <Cloud size={18} /> : <CloudOff size={18} />}
          <b>{user.name}</b>&nbsp;でログイン中
          <small>{online ? "　履歴・設定を保存しています" : "　オフライン（再接続後に保存）"}</small>
        </p>
        <button className="soft" disabled={busy} onClick={logout}>
          <LogOut size={18} /> ログアウト
        </button>
      </div>
    );
  return (
    <form className="account" onSubmit={submit}>
      <div className="account-tabs" role="tablist">
        {[
          ["login", "ログイン"],
          ["signup", "新規登録"],
        ].map(([k, v]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={mode === k}
            className={mode === k ? "active" : ""}
            onClick={() => {
              setMode(k);
              setError("");
            }}
          >
            {v}
          </button>
        ))}
      </div>
      <p className="account-note">
        ログインすると履歴・お気に入り・予約・設定を保存し、他の端末でも使えます（録音は端末内のみ）。
      </p>
      <input
        aria-label="ユーザー名"
        placeholder="ユーザー名"
        autoComplete="username"
        value={name}
        maxLength={20}
        onChange={(e) => setName(e.target.value)}
        required
      />
      <input
        aria-label="パスワード"
        placeholder={mode === "signup" ? "パスワード（8文字以上）" : "パスワード"}
        type="password"
        autoComplete={mode === "signup" ? "new-password" : "current-password"}
        value={password}
        maxLength={128}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      {error && <p className="account-error" role="alert">{error}</p>}
      <button className="primary" disabled={busy}>
        {mode === "login" ? <LogIn size={18} /> : <UserPlus size={18} />}
        {mode === "login" ? "ログイン" : "登録してログイン"}
      </button>
    </form>
  );
}
