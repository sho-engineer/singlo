// 15秒の予告編。自分の歌声で、町に色がもどっていく。絵も音も、この端末の中で組み立てる（どこにも送らない）
import { SONGS } from "./songs.js";
import { file } from "./queue.js";
import { band } from "./band.js";
import { playMine, stopMine } from "./myvoice.js";
export const SEC = 15, W = 720, H = 1280, VOICE = 2; // VOICE = 歌声が入る時刻
const FULL = 10.2, LOGO = 12.4; // 色がもどりきる時刻、題字の時刻
const BRUSH = '"Yuji First", "Yuji Boku", serif', SERIF = '"Shippori First", "Shippori Mincho B1", serif';
const PLACE = { 1: ["stage-shop", "stage-shop-dry"], 2: ["stage-under", "stage-under"], 3: ["stage-deep", "stage-deep"] };
export const TYPES = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
export const typeOf = (R = globalThis.MediaRecorder) => (R?.isTypeSupported ? TYPES.find((t) => R.isTypeSupported(t)) || null : null);
export const canShoot = () => !!typeOf() && !!globalThis.HTMLCanvasElement?.prototype.captureStream;
const ease = (x) => { const v = Math.min(1, Math.max(0, x)); return v * v * (3 - 2 * v); }, span = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
// いまの声の大きさ（0〜1）。歌声がないときは、曲の拍に合わせてゆれるだけ
export function loudAt(t, m) {
  if (!m) return t < VOICE ? 0 : 0.45 + 0.3 * Math.abs(Math.sin(t * Math.PI * 1.1));
  const u = ((t - VOICE) / m.sec) * m.wave.length, i = Math.floor(u); if (u < 0 || i >= m.wave.length) return 0;
  const a = m.wave[i], b = m.wave[i + 1] ?? a; return a + (b - a) * (u - i);
}
// 色がもどった割合（0〜1）。声の出ている間だけ進む
export function colorAt(t, m) {
  if (t <= VOICE) return 0; if (t >= FULL) return 1;
  let now = 0, all = 0; for (let x = VOICE; x < FULL; x += 0.1) { const v = 0.12 + loudAt(x, m); all += v; if (x < t) now += v * Math.min(1, (t - x) / 0.1); }
  return Math.min(1, now / all);
}
const load = (n) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(Error("絵が読めない: " + n)); i.src = file(n); });
// 使う絵と書体をそろえる。色のない町は、先に1枚作っておく
export async function stock({ ep = 1, hero = "hero_m", foe = "noise", words = "" }) {
  const s = hero.slice(-1), [wet, dry] = PLACE[ep] || PLACE[1], names = { wet, dry, dawn: "stage-dawn", sing: "sing_" + s, joy: "joy_" + s, foe, spark: "spark", lolo: "lolo" }, keys = Object.keys(names), pics = await Promise.all(keys.map((k) => load(names[k]))), art = Object.fromEntries(keys.map((k, i) => [k, pics[i]]));
  await Promise.all([["400 90px " + BRUSH, "サビどろぼう町から、が盗まれた。うまく歌うな届くように歌え朝を取り返せ"], ["800 30px " + SERIF, "声で戦う、カラオケRPGうた" + words]].map(([f, t]) => document.fonts?.load(f, t).catch(() => {})));
  const h = Math.round((W * art.wet.height) / art.wet.width), c = Object.assign(document.createElement("canvas"), { width: W, height: h }), g = c.getContext("2d");
  g.drawImage(art.wet, 0, 0, W, h); g.globalCompositeOperation = "saturation"; g.fillStyle = "#777"; g.fillRect(0, 0, W, h); g.globalCompositeOperation = "multiply"; g.fillStyle = "#6d7796"; g.fillRect(0, 0, W, h);
  return { ...art, grey: c };
}
function cover(g, img, zoom, y = 0.5) { const h = (W * img.height) / img.width, k = Math.max(1, H / h) * zoom; g.drawImage(img, (W - W * k) / 2, (H - h * k) * y, W * k, h * k); }
// 縦書き。、。は右上へ寄せる
function column(g, text, x, y, px, show) {
  g.font = `400 ${px}px ${BRUSH}`; g.textAlign = "center"; g.textBaseline = "middle";
  [...text].forEach((c, i) => { const k = ease(show * (text.length + 3) - i); if (k <= 0) return; const dot = "、。".includes(c); g.globalAlpha = k * g.base; g.fillText(c, x + (dot ? px * 0.55 : 0), y + i * px * 1.06 + (dot ? -px * 0.55 : 0) - (1 - k) * 14); });
  g.globalAlpha = 1;
}
function words(g, lines, x, y, px, show, out = 0) { g.base = 1 - out; g.fillStyle = "#fff6e0"; g.shadowColor = "#050a1c"; g.shadowBlur = 26; lines.forEach((l, i) => column(g, l, x - i * px * 1.35, y + i * px * 0.9, px, ease(show * 1.5 - i * 0.5))); g.shadowBlur = 0; g.base = 1; }
// 時刻 t の1枚。同じ t なら、いつも同じ絵になる
export function draw(g, t, { a, m, name, title }) {
  const p = colorAt(t, m), v = loudAt(t, m), mic = [286, 742], zoom = 1.02 + t * 0.006;
  g.globalAlpha = 1; g.globalCompositeOperation = "source-over"; g.fillStyle = "#050a1c"; g.fillRect(0, 0, W, H);
  if (t < LOGO) {
    cover(g, a.grey, zoom, 0.45);
    // 雨
    g.strokeStyle = "#cfe0ff"; g.lineWidth = 1.4; g.globalAlpha = 0.34 * (1 - p); g.beginPath(); for (let i = 0; i < 90; i++) { const x = (i * 197.3) % (W + 80), y = ((i * 331.7 + t * (1500 + (i % 5) * 180)) % (H + 120)) - 60; g.moveTo(x, y); g.lineTo(x - 7, y + 46); } g.stroke(); g.globalAlpha = 1;
    // 声のところから、色が広がる
    if (p > 0) {
      const r = 30 + p ** 1.35 * 1420 + v * 26;
      g.save(); g.beginPath(); for (let i = 0; i <= 72; i++) { const an = (i / 72) * Math.PI * 2, q = r * (1 + 0.035 * Math.sin(an * 5 + t * 1.7) + 0.02 * Math.sin(an * 11 - t * 2.3)); g.lineTo(mic[0] + Math.cos(an) * q, mic[1] + Math.sin(an) * q); } g.closePath(); g.clip();
      cover(g, a.dry, zoom, 0.45); const warm = g.createRadialGradient(...mic, 0, ...mic, r); warm.addColorStop(0, `rgba(255,196,110,${0.2 + v * 0.18})`); warm.addColorStop(0.8, "rgba(255,170,90,.05)"); warm.addColorStop(1, "rgba(255,214,140,.5)"); g.fillStyle = warm; g.fillRect(0, 0, W, H); g.restore();
      // 舞いあがる灯り
      for (let i = 0; i < 26; i++) { const u = (t * (0.07 + (i % 4) * 0.02) + i * 0.618) % 1, x = ((i * 137.5) % W) + Math.sin(t + i) * 12, y = H * (1.02 - u * 0.95); if (Math.hypot(x - mic[0], y - mic[1]) > r) continue; const s = 5 + (i % 4) * 4, l = g.createRadialGradient(x, y, 0, x, y, s * 3); l.addColorStop(0, `rgba(255,226,160,${0.85 * Math.sin(Math.PI * u)})`); l.addColorStop(1, "rgba(255,190,90,0)"); g.fillStyle = l; g.fillRect(x - s * 3, y - s * 3, s * 6, s * 6); }
    }
    // 敵。色がとどくと、ほどけていく
    const inn = span(t, 2.4, 3.1), gone = ease(span(t, 8.8, FULL + 0.5));
    if (inn > 0 && gone < 1) { const fh = 330 * Math.sqrt(0.92 * (a.foe.height / a.foe.width)), fw = (fh * a.foe.width) / a.foe.height, n = 40, cx = 540, cy = 500 + Math.sin(t * 1.6) * 9; for (let k = 0; k < n; k++) { const sway = Math.sin(t * 2.1 + (k / n) * 5) * 6 + Math.sin(t * 31 + k * 2.4) * v * 15; g.globalAlpha = ease(inn) * Math.max(0, 1 - gone * (1 + (k % 4) * 0.3)); g.drawImage(a.foe, 0, (k * a.foe.height) / n, a.foe.width, a.foe.height / n, cx - fw / 2 + sway + gone * Math.sin(k * 7.7) * fw * 0.9, cy - fh / 2 + (k * fh) / n - gone * (0.2 + (k % 6) * 0.1) * fh, fw, fh / n + 0.8); } g.globalAlpha = 1; }
    // 声の波
    if (t > VOICE && gone < 0.9) { for (const [w, c] of [[16, "rgba(255,190,90,.25)"], [6, "rgba(255,224,150,.75)"], [2.4, "#fff8e2"]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); for (let i = 0; i <= 60; i++) { const u = i / 60, amp = Math.sin(Math.PI * u) * (10 + v * 74); g.lineTo(mic[0] + 40 + u * 200, mic[1] - 30 - u * 190 + Math.sin(u * 26 - t * 19) * amp * 0.5); } g.globalAlpha = Math.min(1, v * 2.2) * (1 - gone); g.stroke(); } g.globalAlpha = 1; }
    // 主人公
    const up = ease(span(t, 1.8, 2.4)); if (up > 0) { const iw = 470, ih = (iw * a.sing.height) / a.sing.width; g.save(); g.globalAlpha = up; g.translate(-(1 - up) * 60, H + 26); g.scale(1 + v * 0.012, 1 + v * 0.018 + Math.sin(t * 2) * 0.004); g.drawImage(a.sing, 0, -ih, iw, ih); g.restore(); }
    const fl = span(t, FULL - 0.05, FULL + 0.7); if (fl > 0 && fl < 1) { g.globalCompositeOperation = "lighter"; g.fillStyle = `rgba(255,206,128,${0.8 * (1 - fl)})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
    // ことば
    if (t < 2.4) words(g, ["町から、サビが", "盗まれた。"], 372, 150, 84, span(t, 0.2, 1.2), span(t, 1.9, 2.4));
    if (t > 3.2 && t < 6.3) { g.globalAlpha = ease(span(t, 3.2, 3.7)) * (1 - span(t, 5.8, 6.3)); g.textAlign = "left"; g.textBaseline = "alphabetic"; g.fillStyle = "#fff6e0"; g.shadowColor = "#050a1c"; g.shadowBlur = 18; g.font = `800 27px ${SERIF}`; g.fillText(m ? "うた　" + name : "ゲームの曲", 54, 160); if (m && title) { let px = 50; do { g.font = `400 ${px}px ${BRUSH}`; px -= 2; } while (px > 20 && g.measureText(title).width > W - 110); g.fillText(title, 54, 226); } g.shadowBlur = 0; g.globalAlpha = 1; }
    if (t > 6.4 && t < 10) words(g, ["うまく歌うな。"], 345, 96, 56, span(t, 6.4, 7.3), span(t, 9.4, 9.9));
    if (t > 7.7 && t < 10) words(g, ["届くように歌え。"], 264, 128, 56, span(t, 7.7, 8.6), span(t, 9.4, 9.9));
    if (t > 10.5) words(g, ["歌で、朝を", "取り返せ。"], 392, 110, 80, span(t, 10.5, 11.4));
    const sh = g.createLinearGradient(0, 0, 0, H); sh.addColorStop(0, "rgba(5,10,28,.55)"); sh.addColorStop(0.2, "rgba(5,10,28,0)"); sh.addColorStop(0.86, "rgba(5,10,28,0)"); sh.addColorStop(1, "rgba(5,10,28,.6)"); g.fillStyle = sh; g.fillRect(0, 0, W, H);
    g.fillStyle = `rgba(5,10,28,${span(t, 0.5, 0) + span(t, LOGO - 0.35, LOGO)})`; g.fillRect(0, 0, W, H);
  } else {
    const k = t - LOGO, show = ease(k / 0.5); cover(g, a.dawn, 1.05 + k * 0.012, 0.35);
    const jw = 640, jh = (jw * a.joy.height) / a.joy.width; g.drawImage(a.joy, -10, H - jh * 0.8 + (1 - show) * 30, jw, jh); const lh = 210, lw = (lh * a.lolo.width) / a.lolo.height; g.drawImage(a.lolo, W - lw - 34, 640 + Math.sin(k * 2.6) * 8, lw, lh);
    const top = g.createLinearGradient(0, 0, 0, H); top.addColorStop(0, "rgba(12,21,48,.62)"); top.addColorStop(0.4, "rgba(12,21,48,.12)"); top.addColorStop(0.72, "rgba(12,21,48,0)"); top.addColorStop(0.9, "rgba(8,14,34,.9)"); g.fillStyle = top; g.fillRect(0, 0, W, H);
    g.textAlign = "center"; g.textBaseline = "alphabetic"; g.fillStyle = "#fff6e0"; g.shadowColor = "#2a0c06"; g.shadowBlur = 30; g.globalAlpha = show; g.save(); g.translate(W / 2, 300); g.scale(1.12 - 0.12 * show, 1.12 - 0.12 * show); g.font = `400 112px ${BRUSH}`; g.fillText("サビどろぼう", 0, 0); g.restore(); g.shadowBlur = 14; g.font = `800 31px ${SERIF}`; g.fillText("声で戦う、カラオケRPG", W / 2, 368);
    g.globalAlpha = ease((k - 0.4) / 0.5); g.font = `800 34px ${SERIF}`; g.fillText("sabidorobou.vercel.app", W / 2, H - 92); if (m) { g.font = `600 23px ${SERIF}`; g.fillText("うた　" + name, W / 2, H - 48); } g.shadowBlur = 0; g.globalAlpha = 1;
    if (k < 0.5) { g.globalCompositeOperation = "lighter"; g.fillStyle = `rgba(255,222,160,${0.85 * (1 - k / 0.5)})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = "source-over"; }
  }
  g.fillStyle = "#000"; g.fillRect(0, 0, W, 34); g.fillRect(0, H - 34, W, 34);
}
// 15秒を、流しながら録る。speaker = 聞こえるほう（消音のときは null）。戻り値 { done: 動画の Blob, stop }
export function shoot({ canvas, ac, speaker, fx, look, onTick }) {
  const g = canvas.getContext("2d"), tape = ac.createMediaStreamDestination(), bus = ac.createGain(), type = typeOf(); bus.connect(tape); if (speaker) bus.connect(speaker);
  const stream = canvas.captureStream(30); for (const t of tape.stream.getAudioTracks()) stream.addTrack(t);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5_000_000, audioBitsPerSecond: 160_000 }), parts = [], from = ac.currentTime + 0.15; let raf = 0, tune = null, over = false, bell = false;
  const end = () => { cancelAnimationFrame(raf); clearTimeout(late); stopMine(); tune?.stop(); stream.getTracks().forEach((t) => t.stop()); setTimeout(() => { try { bus.disconnect(); } catch { /* もう外れている */ } }, 600); };
  const done = new Promise((ok, no) => { rec.ondataavailable = (e) => e.data.size && parts.push(e.data); rec.onerror = (e) => { end(); no(e.error || Error("録れない")); }; rec.onstop = () => { end(); over ? ok(new Blob(parts, { type: type.split(";")[0] })) : no(Object.assign(Error("やめた"), { quit: true })); }; });
  const finish = () => { over = true; if (rec.state !== "inactive") rec.stop(); }, late = setTimeout(() => rec.state !== "inactive" && rec.stop(), (SEC + 12) * 1000); // 画面が隠れて止まったまま、いつまでも待たせない
  rain(ac, bus, from);
  if (!look.m) tune = band(ac, SONGS.yoake, { back: 0.5, guide: 0.4, to: bus });
  let sung = !look.m, drawn = -1; rec.start(500);
  const loop = () => { const t = Math.max(0, ac.currentTime - from); if (!sung && t >= VOICE - 0.05) { sung = true; playMine(ac, bus, look.m); } if (!bell && t >= FULL) { bell = true; fx?.(bus, ac); } if (t >= SEC || t - drawn >= 0.031) { drawn = t; draw(g, Math.min(SEC, t), look); onTick?.(Math.min(1, t / SEC)); } if (t >= SEC) return finish(); raf = requestAnimationFrame(loop); };
  loop();
  return { done, stop: () => rec.state !== "inactive" && rec.stop() };
}
// 録れた動画に、ほんとうに絵が入っているか。機種によっては、音だけ・空のまま「録れた」ことになる。はっきり分かったときだけ false（読みこみが遅いだけの端末は、通す）
export async function filmed(blob, doc = document) {
  if (blob.size < (160_000 / 8) * SEC * 1.5) return false; // 音だけの大きさ
  const v = doc.createElement("video"), url = URL.createObjectURL(blob); v.muted = v.playsInline = true; v.preload = "auto";
  try {
    const got = await new Promise((ok) => { v.onloadeddata = () => ok("ok"); v.onerror = () => ok("ng"); setTimeout(ok, 4000, "slow"); v.src = url; v.load(); });
    return got === "slow" ? !v.error && (v.readyState < 1 || v.videoWidth > 0) : got === "ok" && v.videoWidth > 0;
  } finally { v.removeAttribute("src"); v.load(); URL.revokeObjectURL(url); }
}
// 雨の音。色がもどるにつれて、やんでいく
function rain(ac, bus, from) {
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let p = 0; for (let i = 0; i < d.length; i++) d[i] = p = p * 0.6 + (Math.random() * 2 - 1) * 0.4;
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; f.type = "lowpass"; f.frequency.value = 3800; g.gain.setValueAtTime(0, from); g.gain.linearRampToValueAtTime(0.11, from + 0.5); g.gain.setValueAtTime(0.11, from + VOICE); g.gain.linearRampToValueAtTime(0.02, from + 5); g.gain.linearRampToValueAtTime(0, from + FULL); s.connect(f).connect(g).connect(bus); s.start(from); s.stop(from + FULL + 0.1);
}
// 色がもどりきったときの、鐘の音
export function chime(bus, ac) { const t = ac.currentTime; for (const [k, hz] of [440, 554.37, 659.26, 880].entries()) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t + k * 0.05); g.gain.linearRampToValueAtTime(0.09, t + k * 0.05 + 0.015); g.gain.exponentialRampToValueAtTime(0.0005, t + 2.4); o.connect(g).connect(bus); o.start(t + k * 0.05); o.stop(t + 2.5); } }
