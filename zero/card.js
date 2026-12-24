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
