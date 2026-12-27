// /app/ の入口。サビどろぼうの表紙を先に出す。前からある歌唱アプリ（#singlo）とスマホのリモコン（#remote=）は、そのときだけ読む
import "./migrate";
import React, { Suspense, lazy } from "react";
import { createRoot } from "react-dom/client";
import { Rpg } from "./rpg/Rpg";
import { Safe } from "./rpg/Safe";
import { watch } from "./rpg/watch";
import { steady } from "./rpg/tz";
import { typing } from "./rpg/typing";
import { lenient } from "./rpg/lenient";
import { calm } from "./rpg/later";
import { start as fresh } from "./rpg/fresh";
import "./style.css";
const Singlo = lazy(() => import("./main"));
watch();
steady(); typing(); lenient(); fresh();
import("./rpg/breaks").then((m) => { m.start(); return import("./rpg/apart"); }).then((m) => m.start()).catch(() => {}); // 言葉の途中で折れないように（Chrome の auto-phrase は「な／ぜか」のように折ることがあるので、どのブラウザーでも同じ折り方にする）
createRoot(document.getElementById("root")).render(<Safe>{/^#(singlo|remote=)/.test(location.hash) ? <Suspense fallback={null}><Singlo /></Suspense> : <main style={{ display: "contents" }}><Rpg /></main>}</Safe>);
setTimeout(() => { try { sessionStorage.removeItem("rpgReload"); } catch { /* 数えられない端末 */ } }, 8000); // 無事に始まったら、読み直した回数を忘れる（app/index.html）
if ("serviceWorker" in navigator) calm(() => {
  const sw = navigator.serviceWorker;
  // はじめて開いたとき: 控えの係が動きだす前に読んだものも、もう一度通して控えに入れる
  if (!sw.controller) sw.addEventListener("controllerchange", () => { for (const { name } of performance.getEntriesByType("resource")) { const u = new URL(name); if (u.origin === location.origin && /^\/(assets|rpg|live)\//.test(u.pathname)) fetch(name).catch(() => {}); } }, { once: true });
  sw.register("/sw.js").catch(() => {});
});
