// 物語をどの行まで読んだか。途中で画面が読み直されたり、いちどメニューへ戻ったりしても、その行から続けられる
// 半日より前の続きは、場面の頭から読み直す（何の話だったか、わからなくなるため）
const LONG = 12 * 3600e3;
export function lineOf(step, now = Date.now()) { try { const k = JSON.parse(localStorage.rpgLine || "null"); return k?.s === step.id && now - k.t < LONG && Number.isInteger(k.i) && k.i > 0 && k.i < step.lines.length ? k.i : 0; } catch { return 0; } }
export function keepLine(step, i, now = Date.now()) { try { localStorage.rpgLine = JSON.stringify({ s: step.id, i, t: now }); } catch { /* 保存できない端末では、場面の頭から */ } }
export function dropLine() { try { localStorage.removeItem("rpgLine"); } catch { /* 同上 */ } }
