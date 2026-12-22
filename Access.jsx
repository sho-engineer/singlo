// 権限の表示とログインへの案内。判定の本体はサーバー（server/access.js）で、ここはその結果を画面に写すだけ。
// サーバーの API がない配信先（Vercel の静的配信＋関数）では、初期設定（accessdefs.js）とログイン状態で判断する。
import React, { createContext, useContext, useEffect, useState } from "react";
import { get, set, del, keys } from "idb-keyval";
import { Lock as LockIcon, LogIn, UserPlus, MicVocal } from "lucide-react";
import { api, ApiError } from "./api";
import { FEATURES, GUEST_FEATURES, GUEST_DEFAULTS, NORMAL, guestMaySing, needText } from "./accessdefs.js";
import { TERMS, PRIVACY } from "./Legal";

export { NORMAL, needText };
const Ctx = createContext(null);
export const AccessProvider = Ctx.Provider;
export const useGate = () => useContext(Ctx);

// config: サーバー設定 / me: /me の結果 / account: ログイン欄の状態
export function useAccess(config, me, account) {
  const [remote, setRemote] = useState(null);
  const online = config?.online;
  const reload = () =>
    api("/access", { retries: 1 })
      .then(setRemote)
      .catch(() => {});
  useEffect(() => {
    if (online && me !== undefined) reload();
  }, [online, me === undefined, me?.name, me?.guest, me?.plan]);
  // ログイン機能そのものがない配信先では制限しない（ログインのしようがないため）
  const noAuth = online === false && account.user === undefined && !account.loading;
  const member = online ? !!me && !me.guest : !!account.user;
  const ready = online ? me !== undefined && !!remote : online === false && !account.loading;
  const need = (feature) => {
    if (GUEST_FEATURES.includes(feature) || noAuth) return null;
    if (!member) return "login";
    if (!online) return null; // プランの仕組みがない配信先では、ログインだけを確認する
    return remote?.who === "member" ? (remote.features[feature] ?? null) : null;
  };
  const guest = (online && remote?.guest) || GUEST_DEFAULTS;
  const songNeed = (song, mode = NORMAL) => {
    if (!song || noAuth) return null;
    const id = song.id;
    if (typeof id === "string" && /^h[\w-]+:/.test(id)) return need("harmony");
    if (typeof id === "string") return need("import");
    if (!member) return guestMaySing(guest, "s:" + id, mode) ? null : "login";
    return (online && remote?.who === "member" && remote.songs["s:" + id]) || null;
  };
  const termNeed = (term) => (member || noAuth || guestMaySing(guest, "h:" + term) ? null : "login");
  return { ready, member, guestMode: !member && !noAuth, plan: remote?.plan, guest, need, songNeed, termNeed, reload };
}
// 端末内で動く有料機能を始める前に、サーバーで権限を確かめる
export async function startFeature(feature, online) {
  if (online) await api("/features/" + feature + "/use", { method: "POST", body: {} });
}

// 譜面（旋律・和音）を受け取る。ログイン中に一度受け取った曲は端末に残し、通信できないときだけ使う
export async function loadChart(song, { mode = NORMAL, preview = false, online, member } = {}) {
  if (song.notes) return song;
  const m = /^h([\w-]+):(\d+)$/.exec(String(song.id));
  const id = m ? m[2] : song.id;
  const q = new URLSearchParams({ mode, ...(preview && { preview: "1" }), ...(m && { harmony: m[1] }) });
  const cache = "chart:" + song.id;
  try {
    let chart;
    if (online) chart = await api(`/songs/${id}/chart?${q}`, { retries: 1 });
    else {
      const r = await fetch(`/api/songs?id=${id}&${q}`).catch(() => {
        throw new ApiError(0, "通信できません。接続を確認してください");
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j?.notes) throw new ApiError(r.ok ? 0 : r.status, j?.error || "曲を読み込めません", j?.need);
      chart = j;
    }
    if (member && !preview) set(cache, chart).catch(() => {});
    return { ...song, ...chart, id: song.id, title: song.title };
  } catch (e) {
    if (e.status === 0 && member && !preview) {
      const saved = await get(cache).catch(() => null);
      if (saved) return { ...song, ...saved, id: song.id, title: song.title };
    }
    throw e;
  }
}
export async function clearCharts() {
  for (const k of await keys().catch(() => [])) if (String(k).startsWith("chart:")) await del(k);
}

// 「ログインすると利用可能」「Plusプランで利用可能」の表示。押すとログインかプランの画面へ
export function Lock({ need, pending, children }) {
  const g = useGate();
  if (!need) return null;
  return (
    <button className="lock" onClick={() => (need === "login" ? g.openLogin(pending) : g.openPlans())}>
      <LockIcon size={15} />
      {children && <span>{children}</span>}
      <b>{needText(need)}</b>
    </button>
  );
}
// 画面やタブを丸ごと隠すときの案内
export function LockPanel({ feature, title, text }) {
  const g = useGate();
  const need = g.need(feature);
  const label = title || FEATURES.find((f) => f.key === feature)?.label;
  return (
    <section className="lock-panel">
      <LockIcon size={26} />
      <h3>{label}</h3>
      {text && <p>{text}</p>}
      <Lock need={need} />
    </section>
  );
}
export function Gate({ feature, title, text, children }) {
  return useGate().need(feature) ? <LockPanel {...{ feature, title, text }} /> : children;
}

// 初回起動: ログイン / 新規登録 / 登録せずに試す
export function Welcome({ onLogin, onSignup, onTry, busy }) {
  const [doc, setDoc] = useState(null);
  return (
    <div className="welcome" role="dialog" aria-label="SINGLO を始める">
      <div className="welcome-card">
        <img src="/live/11.webp" alt="" />
        <strong>SINGLO</strong>
        <h1>歌って、伸ばして、つながろう</h1>
        <div className="stack">
          <button className="primary" onClick={onLogin}>
            <LogIn size={19} /> ログイン
          </button>
          <button className="soft" onClick={onSignup}>
            <UserPlus size={19} /> 新規登録
          </button>
          <button disabled={busy} onClick={onTry}>
            <MicVocal size={19} /> 登録せずに試す
          </button>
        </div>
        <small>登録なしでも、カテゴリとゲームモードごとに指定の3曲まで何度でも歌えます。</small>
        <small>
          続けると <button className="link" onClick={() => setDoc(doc === TERMS ? null : TERMS)}>利用規約</button>と
          <button className="link" onClick={() => setDoc(doc === PRIVACY ? null : PRIVACY)}>プライバシーポリシー</button>に同意したことになります。
        </small>
        {doc && (
          <dl className="legal">
            {doc.map(([h, b]) => (
              <React.Fragment key={h}>
                <dt>{h}</dt>
                <dd>{b}</dd>
              </React.Fragment>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
