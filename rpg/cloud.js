// 続きの引き継ぎ: ログインしたときだけ、進み具合をアカウントに預ける。ログインしなくても、全部遊べる
// 預けるもの: 物語の進み・自分で残したセーブ・歌本・歌ごとのキー・マイクで測った数字・応援コード。歌声の録音は預けない（この端末から出さない）
import { STEPS, EPISODES } from "./story.js";
import { levelOf } from "./hero.js";
export const KEYS = ["rpg", "rpgSongs", "rpgKeys", "rpgSlots", "rpgShop"];
const NOTE = "rpgCloud"; // { rev: 最後に合わせた保存の番号, sum: そのときの中身 }
const read = (k, or) => { try { return JSON.parse(localStorage[k]); } catch { return or; } };
export const snapshot = () => Object.fromEntries(KEYS.filter((k) => localStorage[k] != null).map((k) => [k, localStorage[k]]));
// 立っている場所のような、遊べばすぐ変わるだけの値では、保存しなおさない
export const sumOf = (d) => { const { x, ...s } = (() => { try { return JSON.parse(d.rpg || "{}"); } catch { return {}; } })(), t = JSON.stringify([s, d.rpgSongs || "", d.rpgKeys || "", ...(d.rpgSlots ? [d.rpgSlots] : []), ...(codeOf(d.rpgShop) ? ["shop:" + codeOf(d.rpgShop)] : [])]); let h = 5381; for (let i = 0; i < t.length; i++) h = (h * 33 + t.charCodeAt(i)) | 0; return h + ":" + t.length; };
// 応援コード: 買ったものを失わないよう、中身の多いほうを残す（同じなら、アカウントのほう）
export const richer = (a, b) => { const lv = (x) => { try { return JSON.parse(x)?.level || 0; } catch { return 0; } }; return lv(b) > lv(a) ? b : a; };
const codeOf = (x) => { try { return JSON.parse(x)?.code || ""; } catch { return ""; } };
export const blank = (d) => { try { const s = JSON.parse(d?.rpg || "{}"), l = JSON.parse(d?.rpgSongs || "[]"); return !s.best && !s.at && !s.xp && !s.open?.length && !l.length; } catch { return true; } };
// えらぶときに見せる、続きの中身
export function about(d) {
  let s; try { s = JSON.parse(d.rpg); } catch { return null; }
  const over = s.best >= STEPS.length, step = STEPS[Math.min(s.at || 0, STEPS.length - 1)];
  return { name: s.name || "", hero: s.hero || "hero_m", where: over ? `第${EPISODES.length && step.ep}話まで完了` : `第${step.ep}話　${step.name || ""}`, lv: levelOf(s.xp || 0).level, songs: (() => { try { return JSON.parse(d.rpgSongs || "[]").length; } catch { return 0; } })() };
}
const api = (path, body, method = "POST") => fetch("/api/auth/" + path, { method, headers: body === undefined ? {} : { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body), keepalive: method === "PUT" && JSON.stringify(body).length < 6e4 });
class Cloud {
  // state: off（ログインの仕組みがない）/ out（ログインしていない）/ on / clash（どちらを使うか、えらんでもらう）
  constructor() { this.state = "off"; this.user = null; this.saved = null; this.theirs = null; this.offline = false; this.ears = new Set(); this.taken = () => {}; }
  tell() { this.ears.forEach((f) => f()); }
  on(f) { this.ears.add(f); return () => this.ears.delete(f); }
  // taken = アカウントのデータに置きかわったとき（画面を作りなおす）
  async start(taken) {
    this.taken = taken;
    try { const r = await fetch("/api/auth/me"); if (!r.ok) return; const { user } = await r.json(); this.user = user; this.state = user ? "on" : "out"; this.tell(); if (user) await this.meet(); } catch { /* 通信できないときは、この端末だけで遊ぶ */ }
  }
  watch() { clearInterval(this.timer); this.timer = setInterval(() => this.push(), 5000); this.hide ??= () => document.visibilityState === "hidden" && this.push(); document.addEventListener("visibilitychange", this.hide); }
  rest() { clearInterval(this.timer); if (this.hide) document.removeEventListener("visibilitychange", this.hide); }
  note(rev, d) { localStorage[NOTE] = JSON.stringify({ rev, sum: sumOf(d) }); }
  // アカウントのデータと、この端末の続きを合わせる
  async meet() {
    const r = await fetch("/api/auth/game"); if (!r.ok) return;
    const { game } = await r.json(), mine = snapshot(), note = read(NOTE, null);
    if (!game) { localStorage.removeItem(NOTE); this.watch(); return blank(mine) ? null : this.push(); }
    if (sumOf(game.d) === sumOf(mine)) { this.note(game.rev, mine); this.saved = game.at; this.watch(); return this.tell(); }
    if (blank(mine) || (note && note.sum === sumOf(mine))) return this.take(game); // この端末に、まだ預けていない続きはない
    if (note && note.rev === game.rev) { this.watch(); return this.push(); } // 進んだのは、この端末だけ
    this.ask(game);
  }
  ask(game) { this.rest(); this.theirs = game; this.state = "clash"; this.tell(); }
  take(game) { const shop = richer(game.d.rpgShop, localStorage.rpgShop); for (const k of KEYS) if (game.d[k] != null) localStorage[k] = game.d[k]; else if (k !== "rpgSlots") localStorage.removeItem(k); /* 前の版が預けた記録には、自分で残したセーブがない。その分は、この端末のものを残す */ if (shop) localStorage.rpgShop = shop; this.note(game.rev, { ...snapshot(), rpgShop: game.d.rpgShop }); /* この端末にだけあった応援コードは、このあとアカウントにも預ける */ this.saved = game.at; this.theirs = null; this.state = "on"; this.watch(); this.tell(); this.taken(); }
  // えらんだ結果。mine = この端末の続きを使う
  async choose(mine) { const g = this.theirs; if (!g) return; if (!mine) return this.take(g); { const shop = richer(g.d.rpgShop, localStorage.rpgShop); if (shop) localStorage.rpgShop = shop; } this.theirs = null; this.state = "on"; this.watch(); await this.push(true); }
  async push(force = false) {
    if (this.state !== "on" || this.busy) return;
    const d = snapshot(), note = read(NOTE, null), sum = sumOf(d);
    if (d.rpg == null || (note?.sum === sum && !force)) return;
    this.busy = true;
    try {
      const r = await api("game", { d, rev: note?.rev || 0, ...(force ? { force: true } : {}) }, "PUT");
      if (r.ok) { const x = await r.json(); this.note(x.rev, d); this.saved = x.at; this.offline = false; }
      else if (r.status === 409) this.ask((await r.json()).game);
      else if (r.status === 401) { this.rest(); this.user = null; this.state = "out"; }
      else this.offline = true;
    } catch { this.offline = true; } finally { this.busy = false; this.tell(); }
  }
  // path = login / signup / google。だめなときは、わけを返す
  async enter(path, body) {
    let r, j; try { r = await api(path, body); j = await r.json().catch(() => ({})); } catch { return "通信できませんでした。電波のよい場所で、もう一度お試しください。"; }
    if (!r.ok) return j.error || "エラーが発生しました。しばらくしてから、もう一度お試しください。";
    this.user = j.user; this.state = "on"; /* 続きを合わせ終えてから、画面に知らせる */ await this.meet().catch(() => (this.offline = true)); this.tell(); return null;
  }
  // clean = この端末から、続きを消す
  async leave(clean) { await this.push().catch(() => {}); this.rest(); await api("logout", {}).catch(() => {}); this.gone(clean); }
  async erase() { const r = await fetch("/api/auth/account", { method: "DELETE" }).catch(() => null); if (!r?.ok) return false; this.rest(); this.gone(false); return true; }
  gone(clean) { localStorage.removeItem(NOTE); if (clean) KEYS.forEach((k) => localStorage.removeItem(k)); this.user = null; this.saved = null; this.theirs = null; this.state = "out"; this.tell(); if (clean) this.taken(); }
}
export const cloud = new Cloud();
