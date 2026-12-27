// 開いたままのタブ: 何日もたってから戻ると、前の版が動きつづける。戻ったときに新しい版が出ていたら、表紙かえらぶ画面で読み直す
// 話・町・戦いの途中や、板を開いているとき、文字を書いているときは、読み直さない（次に表紙へ戻ったとき）
const KEY = "rpgFresh", AWAY = 60e3;
export const names = (html) => [...new Set(html.match(/\/assets\/[\w.-]+\.(?:js|css)/g) || [])];
// もらったページの部品が、いまの画面に全部そろっていれば、同じ版
export const same = (list, has) => !list.length || list.every(has);
const has = (n) => !!document.querySelector(`script[src$="${n}"], link[href$="${n}"]`);
const quiet = (all) => !!document.querySelector(all ? ".rpg.title, .rpg.menu" : ".rpg.title") && !document.querySelector('[role="dialog"]') && !document.activeElement?.matches("textarea, select, input:not([type=radio], [type=checkbox])");
export function start() {
  if (!has(".js") && !document.querySelector('script[type="module"][src*="/assets/"]')) return; // 開発中
  let left = 0, wait = 0, busy = false;
  const turn = (id) => { clearInterval(wait); try { if (sessionStorage[KEY] === id) return; sessionStorage[KEY] = id; } catch { return; } location.reload(); }; // 同じ版のために読み直すのは1回だけ
  const look = async () => {
    if (busy || wait) return; busy = true;
    try {
      const r = await fetch("/app/", { cache: "no-store" }), list = r.ok ? names(await r.text()) : [];
      if (!same(list, has)) { const id = list.join(); if (quiet(true)) turn(id); else wait = setInterval(() => document.visibilityState === "visible" && quiet() && turn(id), 1500); }
    } catch { /* 電波がないときは、いまの版のまま */ } finally { busy = false; }
  };
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") left = Date.now(); else if (left && Date.now() - left > AWAY) look(); });
  addEventListener("pageshow", (e) => e.persisted && look()); // 「戻る」で、とってあった画面が出たとき
}
