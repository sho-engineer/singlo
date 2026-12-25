// 設定（この端末の中だけ）。air = 雨や波の音、bgm = 曲、se = 効果音（0〜1.6）、text = 文字の速さ（0 = 一度に出す）、fx = 演出の強さ（0 = ひかえめ、1 = ふつう）、ai = AIのせりふ（0 = 使わない）
const BASE = { air: 1, bgm: 1, se: 1, text: 1, fx: 1, ai: 1 };
let now = null;
export function conf() { if (!now) try { now = { ...BASE, ...JSON.parse(globalThis.localStorage?.rpgConf || "{}") }; } catch { now = { ...BASE }; } return now; }
export function setConf(patch) { now = { ...conf(), ...patch }; try { localStorage.rpgConf = JSON.stringify(now); } catch { /* しまえない端末でも、この場では効く */ } dress(); globalThis.dispatchEvent?.(new Event("rpgconf")); return now; }
// 動きをひかえるか（この画面の設定か、端末の設定）
export const still = () => !(conf().fx > 0) || matchMedia("(prefers-reduced-motion: reduce)").matches;
export const dress = () => globalThis.document?.documentElement.classList.toggle("fx-calm", !(conf().fx > 0));
