// マイクを使えないときの、わけと直し方。アプリの中の画面（LINE など）では、外のブラウザーで開く道も出す
const ua = () => globalThis.navigator?.userAgent || "";
const APPS = [["LINE", /\bLine\//i], ["Instagram", /Instagram/], ["X", /Twitter/], ["TikTok", /BytedanceWebview|musical_ly|TikTok/i], ["Facebook", /FBAN|FBAV/], ["アプリ", /; wv\)/]];
export const inApp = (u = ua()) => APPS.find(([, r]) => r.test(u))?.[0] || (/iPhone|iPad/.test(u) && /AppleWebKit/.test(u) && !/Safari\//.test(u) ? "アプリ" : null);
const ios = (u) => /iPhone|iPad/.test(u), droid = (u) => /Android/.test(u);
// iPhone・iPad と Mac の Safari は、しばらく開かないページの記録を消すことがある（ホーム画面に置いた場合をのぞく）
export const forgets = (u = ua(), home = !!globalThis.navigator?.standalone) => !home && /AppleWebKit/.test(u) && !/Chrome|Chromium|Android/.test(u);
// 押すだけで外へ出られるリンク。出せない端末では null（手順を文で出す）
export function outside(href, u = ua()) {
  const app = inApp(u); if (!app) return null; const url = new URL(href);
  if (app === "LINE") { url.searchParams.set("openExternalBrowser", "1"); return url.href; }
  return droid(u) ? `intent://${url.host}${url.pathname}${url.search}#Intent;scheme=${url.protocol.slice(0, -1)};end` : null;
}
export const byHand = (u = ua()) => `画面のすみの「…」から、「${ios(u) ? "Safari" : "ブラウザ"}で開く」を選んでください。`;
export function micWhy(e, u = ua()) {
  const app = inApp(u), name = e?.name || "";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "マイクが見つかりません。マイクかイヤホンを接続して、もう一度押してください。";
  if (name === "NotReadableError" || name === "AbortError") return "ほかのアプリがマイクを使っているようです。通話や録音を終了して、もう一度押してください。";
  if (app) return `${app === "アプリ" ? "アプリ" : app}の中では、マイクを使えないことがあります。${byHand(u)}`;
  if (name === "NotAllowedError" || name === "SecurityError") return `マイクの使用が許可されていません。アドレスの左にあるアイコンを押して、${ios(u) ? "「Webサイトの設定」で、" : droid(u) ? "「権限」で、" : ""}マイクを「許可」にしてください。`;
  return "マイクを使えません。ブラウザのマイク許可を確認してください。";
}
