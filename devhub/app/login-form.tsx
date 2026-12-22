"use client";
import { useState } from "react";
import { call } from "./client";
export function Login({ code, ready }: { code: boolean; ready: boolean }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <main className="login">
      <form
        className="card"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          try {
            await call("/api/login", Object.fromEntries(new FormData(e.currentTarget)));
            location.href = "/";
          } catch (x) {
            setError((x as Error).message);
            setBusy(false);
          }
        }}
      >
        <h1>開発管理</h1>
        {!ready && <p className="warn">管理者のログイン情報が未設定です。DEVHUB_ADMIN_USER、DEVHUB_PASSWORD（12文字以上）、DEVHUB_SECRET（32文字以上）を確認してください。</p>}
        <label>
          ユーザー名
          <input name="user" autoComplete="username" autoCapitalize="none" required />
        </label>
        <label>
          パスワード
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {code && (
          <label>
            認証アプリの6桁
            <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required />
          </label>
        )}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary" disabled={busy}>
          ログイン
        </button>
      </form>
    </main>
  );
}
