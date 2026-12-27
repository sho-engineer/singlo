// 見た目の試験で使う、共通の確かめ
// 人の速さで押す。前の押しから0.4秒たつまで待つ（新しく出た画面の、同じ場所をすぐ押すと、二度押しとして止まる。rpg/back.js の once）
const human = (page) => { const L = Object.getPrototypeOf(page.locator("body")), { click } = L; if (L.human) return; L.human = true; let last = 0; L.click = async function (o) { const w = 400 - (Date.now() - last); if (w > 0) await page.waitForTimeout(w).catch(() => {}); await click.call(this, o); last = Date.now(); }; };
// 画面の文字を、見えない改行の印（breaks.js の U+200B）を外して読む。はじめに一度だけ呼ぶ
// 町に出る前の「次のミッション」の札を、出たら閉じる。札そのものは rpg.ui.test.js で見る
export const depart = async (page) => { await page.addLocatorHandler(page.locator(".slip.mission"), async () => { await page.locator(".slip.mission .go").click(); }); await page.addLocatorHandler(page.locator(".rpg.bossask"), async () => { await page.getByRole("button", { name: "セーブせずに進む" }).click(); }); };
export const plain = (page, card = false) => { human(page); if (!card) depart(page).catch(() => {}); page.addInitScript(() => { try { sessionStorage.rpgMaker = 1; localStorage.rpgCold = "1"; } catch { /* 空のページ */ } }).catch(() => {}); /* 作り手のロゴは start.ui.test.js、冒頭の戦いは cold.ui.test.js で見る */ const kind = Object.getPrototypeOf(page.locator("body")), bare = (x) => (Array.isArray(x) ? x.map(bare) : typeof x === "string" ? x.replace(/\u200b/g, "") : x); if (kind.bare) return; kind.bare = true; for (const k of ["innerText", "textContent", "allInnerTexts", "allTextContents"]) { const f = kind[k]; kind[k] = async function (...a) { return bare(await f.apply(this, a)); }; } };
// 表紙の「はじめる」→ えらぶ画面。enter は、name をえらんで、下の大きなボタンで入る
export const menu = async (page) => { const t = page.locator(".rpg.title"), m = page.locator(".rpg.menu"); await t.or(m).first().waitFor(); if (await t.count()) await page.getByRole("button", { name: "はじめる", exact: true }).click(); await m.waitFor(); };
export const enter = async (page, name = "ストーリー") => { await menu(page); if (!(await page.locator(".menu label.on", { hasText: name }).count())) await page.locator(".menu label", { hasText: name }).click(); await page.locator(".menu form .go").click(); };
// 歌う前と歌い終わりの板: ボタンは中身に重ならず、いつも画面の中にある。帯の文に、数字を重ねない
export const clear = (page) => page.evaluate(() => {
  const at = (e) => e.getBoundingClientRect(), bad = [];
  for (const s of document.querySelectorAll(".slip.split")) { const a = at(s.querySelector(".acts")), go = s.querySelector(".acts > .go") || s.querySelector(".acts > button"); if (at(s.querySelector(".in") || s.querySelector(".acts").previousElementSibling).bottom > a.top + 1) bad.push("ボタンが中身に重なる"); if (go && (at(go).bottom > innerHeight + 1 || at(go).top < 0)) bad.push("ボタンが画面の外"); }
  const inn = document.querySelector(".in-ready .slip.split > .in"), adj = inn?.querySelector(".sabiat:not([open]) > summary"); if (adj && !inn.scrollTop && at(adj).bottom > at(inn).bottom - 6) bad.push("「調整」の行が、ボタンの上で切れる");
  if (inn && !inn.querySelector("details[open], .finder") && inn.scrollHeight - inn.clientHeight > 4) bad.push("歌う直前の板に、隠れた行がある " + (inn.scrollHeight - inn.clientHeight));
  const band = document.querySelector(".keepon b"), hit = document.querySelector(".strike:not(.big)"), text = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  if (band && hit?.offsetWidth && getComputedStyle(hit).visibility !== "hidden") { const b = text(band), h = text(hit); /* 札はななめに置くので、箱でなく字の範囲でくらべる */ if (h.left < b.right && h.right > b.left && h.top < b.bottom && h.bottom > b.top) bad.push("数字が文に重なる"); }
  return bad.join("、");
});
// 歌っている間ずっと、舞台の上の文字どうしが重なっていないかを見張る。page.addInitScript(lapWatch) → 終わりに await laps(page)
export const lapWatch = () => {
  const NAMES = [".strike", ".chain", ".telop", ".keepon", ".cutin", ".sabicut b", ".until", ".foe", ".hp", ".pause", ".finish", ".vital", ".close"];
  // 文字は、1行ずつの箱でくらべる
  const box = (e) => { if (e.matches(".close, .hp")) { const q = e.getBoundingClientRect(); return [{ l: q.left + 3, t: q.top + 3, r: q.right - 3, b: q.bottom - 3 }]; } const o = [], w = document.createTreeWalker(e, 4); while (w.nextNode()) { if (!w.currentNode.data.replace(/\u200b/g, "").trim()) continue; const g = document.createRange(); g.selectNodeContents(w.currentNode); for (const q of g.getClientRects()) if (q.width > 2) o.push({ l: q.left, t: q.top, r: q.right, b: q.bottom }); } return o; };
  // 消し忘れの「0」や NaN が、画面に出ていないか
  setInterval(() => { const w = document.createTreeWalker(document.body, 4); while (w.nextNode()) { const e = w.currentNode.parentElement, t = w.currentNode.data.trim(); if (!/^(NaN|undefined|null|false|\[object Object\])$/.test(t) && !(t === "0" && e.matches("div, section, main, ul, header, footer"))) continue; const all = JSON.parse(sessionStorage.laps || "{}"), x = (all["消し忘れ " + t] ||= { n: 0 }); x.n++; x.eg = `${e.tagName}.${e.className}`; sessionStorage.laps = JSON.stringify(all); } }, 700);
  const seen = (e) => { let o = 1; for (let p = e; p; p = p.parentElement) o *= +getComputedStyle(p).opacity; return o > 0.35 && e.checkVisibility({ visibilityProperty: true }); };
  setInterval(() => {
    if (!document.querySelector(".battle .enemy, .echoing")) return;
    const l = NAMES.flatMap((k) => [...document.querySelectorAll(k)].filter(seen).map((e) => ({ k, e, b: box(e), s: e.textContent.slice(0, 16) }))).filter((x) => x.b.length), all = JSON.parse(sessionStorage.laps || "{}"); let any = false;
    for (const [i, p] of l.entries()) for (const q of l.slice(i + 1)) {
      if (p.k === q.k || p.e.contains(q.e) || q.e.contains(p.e)) continue; let m = 0, big = 0;
      for (const c of p.b) for (const d of q.b) { const w = Math.min(c.r, d.r) - Math.max(c.l, d.l), h = Math.min(c.b, d.b) - Math.max(c.t, d.t); if (w > m && h > 3) [m, big] = [w, h]; } if (m < 4) continue;
      const x = (all[p.k + "×" + q.k] ||= { n: 0 }); x.n++; x.eg = p.s + " / " + q.s + " " + Math.round(m) + "x" + Math.round(big) + " " + [p, q].map((o) => Math.round(o.b[0].t) + "〜" + Math.round(o.b.at(-1).b)).join("／") + " " + document.querySelector(".rpg").className + " " + [...p.e.parentElement.children].map((o) => o.className).join(","); any = true;
    }
    if (any) sessionStorage.laps = JSON.stringify(all);
  }, 100);
};
export const laps = (page) => page.evaluate(() => Object.entries(JSON.parse(sessionStorage.laps || "{}")).filter(([, x]) => x.n > 1).map(([k, x]) => `${k} ${x.n}回 ${x.eg}`).join("、"));
// にせのマイク。声は、アプリの音と同じ時計で鳴らす（別の時計で鳴らすと、端末が重いときに声だけが1秒近く遅れ、点が下がって見える）
// window.sing = [[開始秒, 長さ, 音の高さ, 大きさ], ...]（マイクがつながった時刻から）、withBand = 伴奏の鳴りだしから、room = 部屋の音の大きさ、lateBy = わざと遅らせる秒
export const fakeMic = () => {
  const CS = AudioContext.prototype.createMediaStreamSource, CA = AudioContext.prototype.createAnalyser, born = new WeakMap();
  const tone = (ctx, from) => {
    const o = ctx.createOscillator(), g = ctx.createGain(), room = window.room || 0, t0 = from + (window.lateBy || 0), at = (t) => Math.max(ctx.currentTime, t);
    o.type = "triangle"; g.gain.value = room; o.connect(g); o.start();
    for (const [a, len, p, v = 0.4] of window.sing || []) { if (t0 + a + len <= ctx.currentTime) continue; o.frequency.setValueAtTime(440 * 2 ** ((p - 69) / 12), at(t0 + a)); g.gain.setValueAtTime(v, at(t0 + a)); g.gain.setValueAtTime(room, at(t0 + a + len)); }
    return g;
  };
  navigator.mediaDevices.getUserMedia = async () => {
    const c = new AudioContext(), dest = c.createMediaStreamDestination(); await c.resume();
    const v = tone(c, c.currentTime); v.connect(dest); (window.voices ||= []).push([c, dest, v]); // 録音のほうは、こちらの声を使う
    born.set(dest.stream, window.withBand ? 0 : performance.now()); return dest.stream;
  };
  AudioContext.prototype.createAnalyser = function () { window.bandAt = [this, this.currentTime]; return CA.call(this); }; // 耳は、伴奏の鳴りだしの直前に作られる
  AudioContext.prototype.createMediaStreamSource = function (stream) {
    const b = born.get(stream); if (b == null) return CS.call(this, stream);
    const band = window.bandAt?.[0] === this ? window.bandAt[1] : this.currentTime; window.bandAt = null; if (b === 0) window.withBand = false;
    return tone(this, b === 0 ? band : this.currentTime - (performance.now() - b) / 1000);
  };
};
// 「歌う」を押す。はじめて歌うときだけ、イヤホンを使うかを聞かれるので、答えてから進む。二度目からは聞かれない
export const goSing = async (page, seen) => {
  const first = await page.evaluate(() => localStorage.rpgPhones == null); await page.getByRole("button", { name: "歌う", exact: true }).click(); const ask = page.locator(".askphones");
  if (first) { await ask.waitFor(); await seen?.(); await ask.getByRole("button", { name: /^使わない/ }).click(); if ((await page.evaluate(() => localStorage.rpgPhones)) !== "0") throw new Error("イヤホンの答えが残っていない"); } else if (await ask.count()) throw new Error("イヤホンのことを、二度聞いている");
};
// 書類の見出しが、一行で、「戻る」に重ならず、紙の中に収まっているか。だめなら、その言葉を返す
export const headOff = (page) => page.evaluate(() => [...document.querySelectorAll(".sheet > .back + h1:not(.lolosay)")].filter((h) => h.checkVisibility()).map((h) => { const g = document.createRange(); g.selectNodeContents(h); const l = [...g.getClientRects()].filter((r) => r.width > 1), a = g.getBoundingClientRect(), b = h.previousElementSibling.getBoundingClientRect(), s = h.parentElement.getBoundingClientRect(); return new Set(l.map((r) => Math.round(r.top / 12))).size > 1 || a.right > s.right - 8 || (a.left < b.right && a.top < b.bottom - 4) ? h.textContent : ""; }).join(""));
// 端末の「文字の大きさ」がそのまま効く画面（AndroidのLINEの中など）の再現: BIG=1.3 なら、CSSの字の大きさを全部1.3倍にする
export const big = async (ctx, k = +process.env.BIG) => { if (k > 1) await ctx.route("**/*.css", async (r) => { try { const x = await r.fetch(), t = await x.text(); await r.fulfill({ response: x, body: t.replace(/font-size:([^;}!]+)/g, (m, v) => (/em$|%$|inherit|^0$|^0px$/.test(v.trim()) ? m : `font-size:calc((${v.trim()})*${k})`)).replace(/([{;]font:)([^;}!]+)/g, (m, p, v) => p + v.replace(/(^|\s)((?:clamp|min|max|calc|var)\((?:[^()]|\([^()]*\))*\)|[\d.]+px)/, (q, sp, z) => `${sp}calc((${z})*${k})`)) }); } catch { /* 閉じた */ } }); };
