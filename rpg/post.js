import { letterUrl, nameIn } from "./letter.js";
// みんなに知らせる1枚の絵と、文と、行き先。絵はこの端末の中でつくる。投稿するのは、いつも本人（こちらから勝手に送ることはない）
export const W = 1200, H = 630, SITE = "https://sabidorobou.vercel.app/";
const BRUSH = '"Yuji First", "Yuji Boku", serif', SERIF = '"Shippori First", "Shippori Mincho B1", serif', NO = "〇一二三四五六七八九十";
// kind = level（5レベルごと）/ boss（話のさいごの敵に勝った）/ ep（話を終えた）/ duel（挑戦状。foe = 相手の番号）
export const headOf = (kind, { lv, ep }) => (kind === "level" ? `レベル ${lv}` : kind === "duel" ? "あなたなら、何を歌う？" : kind === "boss" ? "サビを、取り戻した。" : `第${NO[ep] || ep}話、歌いきった。`);
// 端末のことばに合わせて、文と、リンク先の紹介サイトを替える（ゲームの中は日本語だけ）
const SAY = {
  ja: { duel: "「{foe}」に、勝った。あなたなら、何を歌う？{song}", level: "レベル{lv}になった。{song}", boss: "町のサビを、ひとつ取り戻した。{song}", ep: "第{ep}話を、歌いきった。{song}", song: "歌ったのは「{t}」。", tag: "#サビどろぼう" },
  en: { level: "I reached Lv.{lv}. {song}", boss: "I won back a stolen chorus. {song}", ep: "I sang my way through episode {ep}. {song}", song: "My song: “{t}”", tag: "#Sabidorobou" },
  tl: { level: "Umabot ako sa Lv.{lv}! {song}", boss: "Nabawi ko ang isang ninakaw na chorus! {song}", ep: "Natapos ko ang Episode {ep} sa pagkanta! {song}", song: "Kinanta ko: “{t}”", tag: "#Sabidorobou" },
  zh: { level: "我升到了{lv}级。{song}", boss: "我夺回了一段被偷走的副歌。{song}", ep: "我唱完了第{ep}话。{song}", song: "我唱的是《{t}》。", tag: "#Sabidorobou" },
  th: { level: "ฉันถึงเลเวล {lv} แล้ว {song}", boss: "ฉันทวงท่อนฮุกที่ถูกขโมยคืนมาได้แล้ว {song}", ep: "ฉันร้องจนจบตอนที่ {ep} แล้ว {song}", song: "เพลงที่ร้อง: “{t}”", tag: "#Sabidorobou" },
  ms: { level: "Saya dah capai Lv.{lv}! {song}", boss: "Saya dapat balik satu korus yang dicuri! {song}", ep: "Saya berjaya menyanyi sampai tamat Episod {ep}! {song}", song: "Lagu saya: “{t}”", tag: "#Sabidorobou" },
};
export function tongue(list = globalThis.navigator?.languages || []) {
  for (const x of list) { const l = String(x).toLowerCase().split("-")[0], k = l === "fil" ? "tl" : l === "id" ? "ms" : l; if (SAY[k]) return k; }
  return "ja";
}
// 名前は、文には入れない（絵にのせるかどうかを、本人がえらぶ）
// 挑戦状は、開いた先の画面が日本語だけなので、日本語の端末でだけ出す
export const canDare = (lang = tongue()) => lang === "ja";
export function wordsOf(kind, { lv, ep, song, foe }, lang = kind === "duel" ? "ja" : tongue()) {
  const s = SAY[lang], t = String(song || "").slice(0, 40);
  return { text: (s[kind].replace("{lv}", lv).replace("{ep}", ep).replace("{foe}", () => (foe ? nameIn(foe) : "")).replace("{song}", () => (t ? s.song.replace("{t}", () => t) : "")).trim() + "\n" + s.tag).trim(), url: kind === "duel" ? letterUrl(foe, SITE) : SITE + (lang === "ja" ? "" : lang + "/") };
}
export const linksOf = ({ text, url }) => ({ x: "https://x.com/intent/post?" + new URLSearchParams({ text, url }), fb: "https://www.facebook.com/sharer/sharer.php?" + new URLSearchParams({ u: url }), line: "https://line.me/R/share?text=" + encodeURIComponent(text + "\n" + url) }); // LINE: 送る相手をえらぶ画面が開く
// 5レベルごとの節目を、いまの歌で越えたか。越えたら、その節目のレベル
export const milestone = (from, to) => (Math.floor(to / 5) > Math.floor(from / 5) ? Math.floor(to / 5) * 5 : 0);

const load = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error("絵が読めない: " + n)); i.src = `/rpg/${n}.webp`; });
export async function stock({ ep = 1, hero = "hero_m", words = "", foe = null }) {
  const [bg, joy, lolo, it] = await Promise.all([ep === 2 ? "bg-under" : ep === 3 ? "bg-deep" : "bg-dawn", "joy_" + hero.slice(-1), "lolo", ...(foe ? [foe] : [])].map(load));
  await Promise.all([["400 90px " + BRUSH, "サビどろぼう" + words], ["800 30px " + SERIF, "声で戦う、カラオケRPGうた「」Lv." + words]].map(([f, t]) => document.fonts?.load(f, t).catch(() => {})));
  return { bg, joy, lolo, foe: it };
}
// 入る大きさまで、文字を小さくする。それでも入らなければ、終わりを「…」にする
function fit(g, text, max, px, low, font) { let t = text; do g.font = font(px); while (g.measureText(t).width > max && --px >= low); while (g.measureText(t).width > max && t.length > 2) t = t.slice(0, -2) + "…"; return t; }
// sub = 題の上の小さな文（挑戦状の、相手の名前）
export function draw(g, { a, head, name, lv, song, sub }) {
  const k = Math.max(W / a.bg.width, H / a.bg.height), bw = a.bg.width * k, bh = a.bg.height * k;
  g.globalAlpha = 1; g.shadowBlur = 0; g.drawImage(a.bg, (W - bw) / 2, (H - bh) * 0.45, bw, bh);
  let sh = g.createLinearGradient(0, 0, W, 0); sh.addColorStop(0, "rgba(8,14,36,.94)"); sh.addColorStop(0.52, "rgba(8,14,36,.72)"); sh.addColorStop(0.8, "rgba(8,14,36,.05)"); g.fillStyle = sh; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(930, 300, 20, 930, 300, 430); glow.addColorStop(0, "rgba(255,206,128,.5)"); glow.addColorStop(1, "rgba(255,190,100,0)"); g.fillStyle = glow; g.fillRect(0, 0, W, H);
  if (a.foe) { const fh = 330 * Math.sqrt(a.foe.height / a.foe.width), fw = (fh * a.foe.width) / a.foe.height; g.globalAlpha = 0.62; g.drawImage(a.foe, 745 - fw / 2, 250 - fh / 2, fw, fh); g.globalAlpha = 1; }
  const jh = 760, jw = (jh * a.joy.width) / a.joy.height; g.drawImage(a.joy, 960 - jw / 2, 24, jw, jh);
  const lh = 176, lw = (lh * a.lolo.width) / a.lolo.height; g.drawImage(a.lolo, W - lw - 18, H - lh - 22, lw, lh);
  sh = g.createLinearGradient(0, H - 150, 0, H); sh.addColorStop(0, "rgba(8,14,36,0)"); sh.addColorStop(1, "rgba(8,14,36,.8)"); g.fillStyle = sh; g.fillRect(0, H - 150, W, 150);
  g.textAlign = "left"; g.textBaseline = "alphabetic"; g.shadowColor = "#050a1c"; g.shadowBlur = 16;
  g.fillStyle = "#f3cf86"; g.font = `400 52px ${BRUSH}`; g.fillText("サビどろぼう", 64, 104); g.font = `800 23px ${SERIF}`; g.fillStyle = "#e6e9f5"; g.fillText("声で戦う、カラオケRPG", 68, 146);
  if (sub) { g.fillStyle = "#f3cf86"; const u = fit(g, sub, 600, 36, 24, (p) => `800 ${p}px ${SERIF}`); g.fillText(u, 66, 222); }
  g.fillStyle = "#fff6e0"; const t = fit(g, head, 640, 92, 48, (p) => `400 ${p}px ${BRUSH}`); g.fillText(t, 62, 300);
  g.fillStyle = "#f3cf86"; g.fillRect(66, 334, 560, 2);
  if (song) { g.fillStyle = "#cdd6f2"; g.font = `800 25px ${SERIF}`; g.fillText("うた", 66, 392); g.fillStyle = "#fff"; const s = fit(g, "「" + song + "」", 560, 46, 26, (p) => `800 ${p}px ${SERIF}`); g.fillText(s, 124, 396); }
  g.fillStyle = "#aef9e4"; const who = fit(g, [name, lv && "Lv." + lv].filter(Boolean).join("　"), 560, 36, 24, (p) => `800 ${p}px ${SERIF}`); g.fillText(who, 66, 470);
  g.fillStyle = "#e6e9f5"; g.font = `800 25px ${SERIF}`; g.fillText("sabidorobou.vercel.app", 66, H - 52); g.shadowBlur = 0;
}
