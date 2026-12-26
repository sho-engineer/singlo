// 運営の部屋の、数字の見せ方（サイトとゲームで共通）
import React from "react";
export const DEV = { phone: "スマホ", tablet: "タブレット", pc: "PC" };
export const SRC = { direct: "直接・不明", x: "X", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", line: "LINE", facebook: "Facebook", google: "Google検索", yahoo: "Yahoo!検索", bing: "Bing", site: "サイト内", duel: "挑戦状", vercel: "Vercel（開発）", other: "その他のサイト" };
export const pct = (a, b) => (b ? (a / b < .0995 && a ? (a / b * 100).toFixed(1) : Math.round(a / b * 100)) + "%" : "―"), num = (n) => n.toLocaleString("ja-JP"), sum = (days) => { const o = {}; for (const d of days) for (const k in d.n) o[k] = (o[k] || 0) + d.n[k]; return o; };
export const Bars = ({ title, note, rows, of }) => { const max = of || Math.max(1, ...rows.map((r) => r[1])); return <section><h2>{title}</h2>{note && <p className="sub">{note}</p>}<ul className="bars">{rows.map(([n, v, right]) => <li key={n}><span>{n}</span><i>{v > 0 && <b style={{ width: Math.min(100, v / max * 100) + "%" }} />}</i><em>{num(v)}<small>{right}</small></em></li>)}</ul></section>; };
