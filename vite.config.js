import { cards } from "./zero/card.js";
// サイト＝第0話の体験型予告（/）、アプリ本体（/app/）、映画風の紹介（/sabi/）、運営の部屋（/office/）の4ページを作る
export default { plugins: [cards()], build: { rollupOptions: { input: { site: "index.html", app: "app/index.html", sabi: "sabi/index.html", office: "office/index.html" } } } };
