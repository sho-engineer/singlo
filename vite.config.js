import { cards, duelPage } from "./zero/card.js";
import { licenses } from "./tool/licenses.mjs";
import { serviceWorker } from "./tool/sw.mjs";
// サイト＝第0話の体験型予告（/）、アプリ本体（/app/）、映画風の紹介（/sabi/）、運営の部屋（/office/）、プライバシーポリシー・利用規約（/privacy/）の5ページを作る。挑戦状（/duel/）は、アプリ本体と同じ中身で、送ったときのカードだけがちがう
export default { plugins: [cards(), duelPage(), licenses(), serviceWorker()], build: { assetsInlineLimit: (f) => (/\.woff2?$/.test(f) ? false : undefined), rollupOptions: { input: { site: "index.html", app: "app/index.html", sabi: "sabi/index.html", office: "office/index.html", privacy: "privacy/index.html" } } } };
