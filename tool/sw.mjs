// サービスワーカーを、出すたびに作り直す（名前に、中身から作った番号を入れるので、古い控えは残らない）
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const PICS = ["stage-dawn", "bg-dawn", "hero_m", "hero_f", "lolo", "shihan", "mio", "mute"].map((n) => `/rpg/${n}.webp`), VOICE = ["/rpg/call.mp3?1"], ICONS = ["/icon-192.png", "/icon-512.png", "/favicon-32.png", "/manifest.webmanifest"];
export const serviceWorker = () => ({
  name: "service-worker", apply: "build",
  generateBundle(_, bundle) {
    const entry = Object.values(bundle).find((c) => c.type === "chunk" && c.isEntry && c.name === "app"), files = new Set(), walk = (c, deep) => { if (!c || files.has("/" + c.fileName)) return; files.add("/" + c.fileName); c.viteMetadata?.importedCss.forEach((f) => files.add("/" + f)); for (const f of [...c.imports, ...(deep ? c.dynamicImports.filter((f) => bundle[f]?.name === "pages") : [])]) walk(bundle[f], deep); };
    walk(entry, true);
    Object.keys(bundle).filter((f) => /assets\/(yuji|mincho600|mincho800|noto)-[^.]+\.woff2$/.test(f) && bundle[f].originalFileNames?.some((n) => n.startsWith("rpg/font/"))).forEach((f) => files.add("/" + f));
    const list = [...files].filter((f) => !f.endsWith(".map")), key = "sabi-" + createHash("sha256").update(list.join()).digest("hex").slice(0, 10);
    this.emitFile({ type: "asset", fileName: "sw.js", source: readFileSync(new URL("./sw.js", import.meta.url), "utf8").replace("__KEY__", key).replace("[/*__LIST__*/]", JSON.stringify(["/app/", ...list, ...PICS, ...VOICE, ...ICONS])) });
  },
});
