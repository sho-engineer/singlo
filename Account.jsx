// ログイン・新規登録と、端末のデータ（履歴・お気に入り・予約・設定）のサーバー同期
import React, { useEffect, useRef, useState } from "react";
import { LogIn, LogOut, UserPlus, Cloud, CloudOff, Trash2 } from "lucide-react";

import { api as v1, getConfig } from "./api";
import { clearCharts } from "./Access";
const SYNC = "singloSync"; // 最後にサーバーと一致した内容
const synced = (k) =>
  /^(fav|queue|history|lang|dark|liveLayout|nickname|hide|range|singloVideos|ytBest|songsV|key\d+)$/.test(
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
  JSON.stringify(
    Object.keys(d)
      .sort()
      .map((k) => [k, d[k]]),
  );
function apply(d) {
  for (const k of Object.keys(snapshot())) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(d || {})) localStorage.setItem(k, v);
  localStorage.setItem(SYNC, text(snapshot()));
}
// Googleのログインボタン用スクリプトは、Googleログインが有効なサーバーでだけ読み込む
let gsi;
function loadGoogle() {
  gsi ??= new Promise((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = "https://accounts.google.com/gsi/client";
    tag.async = true;
    tag.onload = () => resolve(window.google);
    tag.onerror = reject;
    document.head.appendChild(tag);
  });
  return gsi;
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
    [online, setOnline] = useState(true),
    [loading, setLoading] = useState(true);
  useEffect(() => {
    let timer, stop;
    (async () => {
      try {
        const me = await (await fetch("/api/auth/me")).json();
        setUser(me.user);
        setLoading(false);
        if (!me.user) return;
        const { data } = await (await fetch("/api/auth/data")).json();
        const local = text(snapshot());
        // 端末側に未保存の変更がなく、サーバー側が新しければ取り込む
        if (
          data &&
          local === localStorage.getItem(SYNC) &&
          text(data) !== local
        ) {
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
        setLoading(false);
      }
    })();
    return () => {
      clearInterval(timer);
      stop?.();
    };
  }, []);
  return { user, online, loading };
}

// ゲスト中の採点結果（この画面を閉じると消える一時的な記録）
export const guestResults = () => {
  try {
    return JSON.parse(sessionStorage.guestHistory || "[]");
  } catch {
    return [];
  }
};
// ログインの直前に、引き継ぎの合言葉と本人の選択を控える（ログイン後に main.jsx が処理する）
async function prepareClaim(consent) {
  let ticket = null;
  if ((await getConfig()).online)
    ticket = await v1("/guest/ticket", { method: "POST", body: {} })
      .then((r) => r.ticket)
      .catch(() => null);
  sessionStorage.guestClaim = JSON.stringify({ ticket, consent });
}
export function Account({ user, online, first = "login" }) {
  const results = useRef(guestResults()).current;
  const [carry, setCarry] = useState(false);
  const latest = useRef();
  latest.current = (p, b) => enter(p, b);
  const [mode, setMode] = useState(first),
    [name, setName] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [googleId, setGoogleId] = useState(null),
    googleBox = useRef();
  useEffect(() => {
    if (user !== null) return;
    fetch("/api/auth/config")
      .then((r) => r.json())
      .then((c) => setGoogleId(c.google || null))
      .catch(() => {});
  }, [user]);
  useEffect(() => {
    if (!googleId || !googleBox.current) return;
    loadGoogle()
      .then((g) => {
        g.accounts.id.initialize({
          client_id: googleId,
          callback: (r) => latest.current("google", { credential: r.credential }),
          ux_mode: "popup",
          auto_select: false,
          itp_support: true,
        });
        g.accounts.id.renderButton(googleBox.current, {
          theme: "filled_black",
          shape: "pill",
          text: "signin_with",
          locale: "ja",
          width: Math.min(360, googleBox.current.clientWidth || 300),
        });
      })
      .catch(() => setError("Googleログインを読み込めませんでした"));
  }, [googleId]);
  if (user === undefined) return null;

  async function submit(e) {
    e.preventDefault();
    enter(mode, { name: name.trim(), password });
  }
  async function enter(path, body) {
    setBusy(true);
    setError("");
    try {
      await prepareClaim(carry);
      const r = await api(path, body);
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
      setError(
        err.message === "Failed to fetch" ? "オフラインです" : err.message,
      );
      setBusy(false);
    }
  }
  async function logout() {
    setBusy(true);
    await push().catch(() => {});
    await api("logout").catch(() => {});
    // 共有端末でも他の人に見えないよう、この端末の同期データを消す
    await clearCharts().catch(() => {});
    localStorage.removeItem("profile");
    apply({});
    localStorage.removeItem(SYNC);
    location.reload();
  }

  async function removeAccount() {
    if (
      !confirm(
        "アカウントと、サーバーに保存した履歴・設定をすべて削除します。元に戻せません。よろしいですか？",
      )
    )
      return;
    setBusy(true);
    const r = await fetch("/api/auth/account", { method: "DELETE" }).catch(
      () => null,
    );
    if (!r?.ok) {
      setBusy(false);
      return alert("削除できませんでした。通信を確認してください。");
    }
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
          <small>
            {online
              ? "　履歴・設定を保存しています"
              : "　オフライン（再接続後に保存）"}
          </small>
        </p>
        <button className="soft" disabled={busy} onClick={logout}>
          <LogOut size={18} /> ログアウト
        </button>
        <button className="danger-link" disabled={busy} onClick={removeAccount}>
          <Trash2 size={16} /> アカウントを削除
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
      {results.length > 0 && (
        <label className="carry">
          <input type="checkbox" checked={carry} onChange={(e) => setCarry(e.target.checked)} />
          <span>
            お試し中の採点結果 {results.length} 件をアカウントに引き継ぐ
            <small>選ばない場合は、ログイン時に消します。</small>
          </span>
        </label>
      )}
      {googleId && (
        <>
          <div className="google-box" ref={googleBox} />
          <p className="account-note">
            Googleの確認画面には名前・メールの共有と表示されますが、SINGLOはログインの確認だけに使い、メールアドレス・名前・顔写真は保存しません。
          </p>
          <div className="or">または</div>
        </>
      )}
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
        placeholder={
          mode === "signup" ? "パスワード（8文字以上）" : "パスワード"
        }
        type="password"
        autoComplete={mode === "signup" ? "new-password" : "current-password"}
        value={password}
        maxLength={128}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      {error && (
        <p className="account-error" role="alert">
          {error}
        </p>
      )}
      <button className="primary" disabled={busy}>
        {mode === "login" ? <LogIn size={18} /> : <UserPlus size={18} />}
        {mode === "login" ? "ログイン" : "登録してログイン"}
      </button>
      <p className="account-note">初めての方は、続けると利用規約とプライバシーポリシー（設定から読めます）に同意したことになります。</p>
    </form>
  );
}
