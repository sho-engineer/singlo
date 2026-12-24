// 利用のきまりとプライバシーへの同意（この端末の中だけに残る）。大事な変更をしたら日付を変えると、もう一度聞く
export const RULES = "2026-12-25", PAGE = "/privacy/";
let here = null; // 残せない端末でも、開いているあいだは覚えておく
export const agreed = () => { if (here === RULES) return true; try { return localStorage.rpgAgreed === RULES; } catch { return false; } };
export function agree() { here = RULES; try { localStorage.rpgAgreed = RULES; } catch { /* 次に開いたときに、また聞く */ } }
