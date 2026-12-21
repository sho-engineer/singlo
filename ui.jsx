// 新しい画面で共通に使う小さな部品
import React, { useEffect, useState, useCallback } from "react";
export function useLoad(fn, deps = []) {
  const [state, set] = useState({ data: undefined, error: null, loading: true });
  const reload = useCallback(() => {
    set((s) => ({ ...s, loading: true }));
    return Promise.resolve()
      .then(fn)
      .then((data) => set({ data, error: null, loading: false }))
      .catch((e) => set({ data: undefined, error: e.message || String(e), loading: false }));
  }, deps);
  useEffect(() => {
    reload();
  }, [reload]);
  return [state.data, state.error, reload, state.loading];
}
export function Tabs({ items, value, onChange }) {
  return (
    <div className="chips tabs-line" role="tablist">
      {items.map(([k, label]) => (
        <button key={k} role="tab" aria-selected={value === k} className={value === k ? "soft" : ""} onClick={() => onChange(k)}>
          {label}
        </button>
      ))}
    </div>
  );
}
// 状態表示: ok=動作中, off=未接続（外部契約・設定待ち）, warn=注意
export function Badge({ kind = "ok", children }) {
  return <span className={"badge " + kind}>{children}</span>;
}
export function Err({ e }) {
  return e ? (
    <p className="error" role="alert">
      {e}
    </p>
  ) : null;
}
// 非同期の操作ボタン（二重押し防止・エラー表示つき）
export function Action({ run, children, className = "", disabled, onError, confirm: ask }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  return (
    <>
      <button
        className={className}
        disabled={busy || disabled}
        onClick={async () => {
          if (ask && !window.confirm(ask)) return;
          setBusy(true);
          setErr("");
          try {
            await run();
          } catch (e) {
            setErr(e.message || String(e));
            onError?.(e);
          }
          setBusy(false);
        }}
      >
        {busy ? "…" : children}
      </button>
      {err && <span className="error inline">{err}</span>}
    </>
  );
}
export const COUNTRIES = ["JP", "US", "KR", "TW", "CN", "GB", "FR", "DE", "ES", "IT", "BR", "MX", "CA", "AU", "IN", "ID", "MY", "PH", "TH", "VN", "SG"];
export const flag = (c) => (c && /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map((x) => 0x1f1a5 + x.charCodeAt(0))) : "🌐");
