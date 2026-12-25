import { cards } from "./zero/card.js";
import { licenses } from "./tool/licenses.mjs";
import { serviceWorker } from "./tool/sw.mjs";
// サイト＝第0話の体験型予告（/）、アプリ本体（/app/）、映画風の紹介（/sabi/）、運営の部屋（/office/）、プライバシーと利用のきまり（/privacy/）の5ページを作る
export default { plugins: [cards(), licenses(), serviceWorker()], build: { assetsInlineLimit: (f) => (/\.woff2?$/.test(f) ? false : undefined), rollupOptions: { input: { site: "index.html", app: "app/index.html", sabi: "sabi/index.html", office: "office/index.html", privacy: "privacy/index.html" } } } };
