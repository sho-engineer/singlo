// 第0話の、言葉いがいのデータ。言葉は lang/ の中（日本語が元）。物語の答え（物語の真相、ミュートの正体）は、どこにも書かない
import ja from "./lang/ja.js"; import en from "./lang/en.js"; import zh from "./lang/zh.js"; import tl from "./lang/tl.js"; import th from "./lang/th.js"; import ms from "./lang/ms.js";
export const TEXT = { ja, en, zh, tl, th, ms }, STATIONS = [["ja", "日本語", "ja"], ["en", "English", "en"], ["zh", "中文", "zh-Hans"], ["tl", "Tagalog", "tl"], ["th", "ไทย", "th"], ["ms", "Melayu", "ms"]];
export let T = ja, LANG = "ja"; export const setLang = (l) => { LANG = Object.hasOwn(TEXT, l) ? l : "ja"; T = TEXT[LANG]; };
export const fit = (l) => { const c = String(l || "").toLowerCase().split("-")[0]; return c === "fil" ? "tl" : Object.hasOwn(TEXT, c) ? c : null; };
export const fill = (s, o) => s.replace(/\{(\w)\}/g, (_, k) => o[k]);
// 主人公が女の子のときの言い回し（元の文は男の子）。英語などは、同じ文で通じる
export const SELF = { ja: { f: [["僕ら", "私たち"]] } }, wording = (s, hero) => (SELF[LANG]?.[hero] || []).reduce((a, [x, y]) => a.replaceAll(x, y), s), heroName = (hero) => T.hero[hero === "m" ? "nameM" : "nameF"];
export const CAPTIONS = [[0.35, 1.75, "say dusk"], [2.55, 3.55, "say"], [3.95, 5.05, "place"], [6.35, 7.35, "say"], [9.3, 10.25, "say plate"], [12.35, 13.05, "talk"], [13.1, 13.95, "talk"], [14.75, 16.0, "mute"]]; // [出はじめ, 消えおわり, 種類]
export const ITEMS = ["tag", "clock", "deck", "tv", "photo", "window", "remote", "dojo", "note"], CLOCK = [0.42, 0.58, 0.76, 0.92];
// [id, 絵, テープの色]
export const TAPES = [["hero", "hero_m,hero_f", "#d2a021"], ["lolo", "lolo", "#c65f24"], ["shihan", "shihan", "#7a2f33"], ["riku", "riku", "#b8482c"], ["ai", "ai", "#5f93b8"], ["twins", "hibiki,kanade", "#3f58a5"], ["noboru", "noboru", "#a8433f"], ["mio", "mio", "#7d9a84"], ["mute", "mute", "#4b3b62"], ["blank", "", "#e9e4d8"]];
export const SKILLS = [(t) => Math.min(1, t * 8) * 0, (t) => (t < .35 ? -1 + t / .35 : 0), (t) => (Math.abs(t - .5) < .11 ? Math.sin((t - .39) / .22 * Math.PI * 2) * .9 : 0), (t) => (t > .4 ? Math.sin((t - .4) * 46) * .42 : 0)];
