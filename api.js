// /api/v1 の呼び出し。通信エラーは数回まで待って再送し、二重送信は採点 ID などでサーバー側がまとめる。
import { useEffect, useState } from "react";
export class ApiError extends Error {
  constructor(status, message, need) {
    super(message);
    this.need = need; // "login" か必要なプラン名（権限が足りないとき）
    this.status = status;
  }
}
export async function api(path, { method = "GET", body, headers = {}, retries = method === "GET" ? 2 : 1 } = {}) {
  const raw = body instanceof Blob || body instanceof ArrayBuffer;
  for (let attempt = 0; ; attempt++) {
    let r;
    try {
      r = await fetch("/api/v1" + path, {
        method,
        credentials: "same-origin",
        headers: body !== undefined && !raw ? { "Content-Type": "application/json", ...headers } : headers,
        body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
      });
    } catch (e) {
      if (attempt < retries) {
        await new Promise((res) => setTimeout(res, 400 * 2 ** attempt));
        continue;
      }
      throw new ApiError(0, "通信できません。接続を確認してください");
    }
    if (r.status >= 500 && r.status !== 503 && attempt < retries) {
      await new Promise((res) => setTimeout(res, 400 * 2 ** attempt));
      continue;
    }
    let j = null;
    try {
      j = await r.json();
    } catch {}
    if (!r.ok) throw new ApiError(r.status, j?.error || "エラー " + r.status, j?.need);
    return j;
  }
}
// サーバーの状態（未接続なら online=false）
let configCache;
export function getConfig() {
  configCache ||= api("/config", { retries: 0 })
    .then((c) => ({ online: true, ...c }))
    .catch(() => ({ online: false }));
  return configCache;
}
export function useConfig() {
  const [c, set] = useState(null);
  useEffect(() => {
    getConfig().then(set);
  }, []);
  return c;
}
// ログイン中の利用者（オンライン API 側）。refresh で取り直す
export function useMe(online) {
  const [me, set] = useState(undefined);
  const refresh = () =>
    api("/me", { retries: 0 })
      .then((j) => set(j.me))
      .catch(() => set(null));
  useEffect(() => {
    if (online) refresh();
    else if (online === false) set(null);
  }, [online]);
  return [me, refresh];
}

// 採点の送信: 歌い始めに走行トークン、歌い終わりに結果。送れなかったものは端末に残して次回再送する
const PENDING = "pendingScores";
export async function beginRun(songKey, algo, mode) {
  try {
    return (await api("/runs", { method: "POST", body: { song_key: songKey, algo, mode }, retries: 0 })).run;
  } catch {
    return null;
  }
}
export async function submitScore(body) {
  try {
    return await api("/scores", { method: "POST", body, retries: 2 });
  } catch (e) {
    if (e.status === 0 || e.status >= 500) {
      const list = JSON.parse(localStorage[PENDING] || "[]").filter((x) => x.id !== body.id);
      localStorage[PENDING] = JSON.stringify([...list, body].slice(-20));
    }
    throw e;
  }
}
export async function flushScores() {
  const list = JSON.parse(localStorage[PENDING] || "[]");
  const left = [];
  for (const b of list) {
    try {
      await api("/scores", { method: "POST", body: b, retries: 0 });
    } catch (e) {
      if (e.status === 0 || e.status >= 500) left.push(b);
    }
  }
  localStorage[PENDING] = JSON.stringify(left);
  return list.length - left.length;
}
