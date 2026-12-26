// 歌う長さ: sabi = サビだけ、one = 1番まるごと、all = 1曲まるごと。えらんだ長さは、この端末で覚えて、次の戦いもそこから始める
import { conf, setConf } from "./config.js";
export const SIZES = ["sabi", "one", "all"];
const ok = (x) => (SIZES.includes(x) ? x : null);
// 物語の戦い: はじめて勝つまでは、サビだけ。話のさいごの戦いは、1番まるごとから。好きな曲の戦い: 1曲まるごと（はじめから）
export const sizeOf = (step, won = {}) => (!step ? (conf().sizeFree === "sabi" ? "sabi" : "all") : !Object.values(won).some(Boolean) && !step.boss ? "sabi" : step.boss ? (conf().size === "all" ? "all" : "one") : ok(conf().size) || "sabi");
export const keepSize = (step, x) => setConf({ [step ? "size" : "sizeFree"]: x });
