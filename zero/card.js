// URLを送ったときのカード（題名・説明・画像）を、言葉ごとに書きこむ。画像を取りに来るのは各サービスのサーバーなので、見る人の国では変えられない。住所を分けて出し分ける
import { TEXT } from "./content.js";
const SITE = "https://sabidorobou.vercel.app", OG = { ja: "ja_JP", en: "en_US", zh: "zh_CN", tl: "tl_PH", th: "th_TH", ms: "ms_MY" }, HTML = { zh: "zh-Hans" }, url = (l) => SITE + (l === "ja" ? "/" : `/${l}/`), q = (s) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
export const LANGS = Object.keys(TEXT);
// at = カードに書く住所。/ja/ は / と同じ中身で、LINEなどが古いカードを控えているときに、日本語で送るための新しい住所
export function card(html, l, at = url(l)) {
  const { meta, name } = TEXT[l], og = (k, v) => `<meta property="og:${k}" content="${q(v)}" />`;
  return html.replace('<html lang="ja">', `<html lang="${HTML[l] || l}">`).replace("<p>第0話</p>", `<p>${q(TEXT[l].ep0)}</p>`).replace("<!--card-->", [`<title>${q(meta.title)}</title>`, `<meta name="description" content="${q(meta.desc)}" />`, og("type", "website") + og("site_name", name) + og("title", meta.title) + og("description", meta.desc) + og("url", at) + og("image", `${SITE}/og/${l}.jpg`) + og("image:width", "1200") + og("image:height", "630") + og("image:alt", name) + og("locale", OG[l]), `<meta name="twitter:card" content="summary_large_image" />`, `<link rel="canonical" href="${at}" />` + LANGS.map((x) => `<link rel="alternate" hreflang="${HTML[x] || x}" href="${url(x)}" />`).join("")].join("\n"));
}
// ビルドのとき、/ と /en/ などのページを作る
export const cards = () => { let out = true; return { name: "sabi-cards", configResolved(c) { out = c.command === "build"; }, transformIndexHtml: { order: "post", handler: (html, c) => (out ? html : card(html, "ja")) }, enforce: "post", generateBundle: { order: "post", handler(_, b) { const f = b["index.html"]; if (!f) return; const base = String(f.source); f.source = card(base, "ja"); for (const l of LANGS) this.emitFile({ type: "asset", fileName: `${l}/index.html`, source: card(base, l, `${SITE}/${l}/`) }); } } }; };
// 挑戦状の住所（/duel/?to=相手）。中身はアプリ本体と同じで、LINEやXに出るカードだけを替える。どの相手でも、カードは1枚
const DARE = { title: "挑戦状が、届いています", desc: "この敵に、あなたなら何を歌う？　声で戦うカラオケRPG「サビどろぼう」" };
export function duelCard(html) {
  const put = (h, re, to) => { if (!re.test(h)) throw Error("カードの場所がない: " + re); return h.replace(re, to); };
  let h = put(html, /<title>[^<]*<\/title>/, `<title>${DARE.title}｜サビどろぼう</title>`);
  h = put(h, /(<meta name="description" content=")[^"]*/, "$1" + DARE.desc);
  for (const [k, v] of [["title", DARE.title], ["description", DARE.desc], ["url", SITE + "/duel/"], ["image", SITE + "/og/duel.jpg"]]) h = put(h, new RegExp(`(<meta property="og:${k}" content=")[^"]*`), "$1" + v);
  return put(h, /<meta property="og:type"/, '<meta name="robots" content="noindex" /><meta property="og:type"');
}
export const duelPage = () => ({ name: "sabi-duel", enforce: "post", generateBundle: { order: "post", handler(_, b) { const f = b["app/index.html"]; if (f) this.emitFile({ type: "asset", fileName: "duel/index.html", source: duelCard(String(f.source)) }); } } });
