import { draw, PICS } from "./film.js";
const pic = {}, c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
window.ready = Promise.all(PICS.map(async (n) => (pic[n] = await createImageBitmap(await (await fetch(`/rpg/${n}.webp`)).blob())))).then(() => true);
window.shot = (w, h, t, q = 0.94) => { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } draw(g, w, h, t, pic); return c.toDataURL("image/jpeg", q).slice(23); };
window.wav = async () => {
  const { sound } = await import("./sound.js"), a = await sound(), L = a.getChannelData(0), R = a.getChannelData(1); let p = 0; for (let i = 0; i < L.length; i++) p = Math.max(p, Math.abs(L[i]), Math.abs(R[i]));
  const d = new Int16Array(L.length * 2), k = (0.92 / p) * 32767; for (let i = 0; i < L.length; i++) { d[i * 2] = L[i] * k; d[i * 2 + 1] = R[i] * k; }
  const f = new FileReader(); return new Promise((ok) => { f.onload = () => ok({ rate: a.sampleRate, peak: p, pcm: f.result.split(",")[1] }); f.readAsDataURL(new Blob([d])); });
};
