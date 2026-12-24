// 最初の場面で見える字だけの、小さな書体（zero/font/*-1.woff2 と zero/first.css）を作る。fonts.sh の最後に呼ばれる: node zero/first.mjs（pyftsubset が要る）
// ここにない字は、これまでどおり大きな書体から読まれるので、文を変えても字が欠けることはない
import { execFileSync } from "node:child_process"; import { mkdtempSync, writeFileSync, statSync } from "node:fs"; import { tmpdir } from "node:os"; import { join, dirname } from "node:path"; import { fileURLToPath } from "node:url";
import ja from "./lang/ja.js"; import zh from "./lang/zh.js";
const here = dirname(fileURLToPath(import.meta.url)), F = join(here, "../node_modules/@fontsource"), tmp = mkdtempSync(join(tmpdir(), "first-")), ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join("");
const scene = (t) => [t.name, t.ep0, t.dial.label, t.dial.help, ...t.caps.slice(0, 2), t.cue.start, t.cue.walk, t.ui.skip, ...Object.values(t.hero)].join("").replace(/\n/g, ""), J = scene(ja) + "僕ら私たち日本語中文サビどろぼう第話↓↑", Z = scene(zh) + "日本語中文";
const ranges = (s) => { const out = []; for (const c of [...new Set([...s].map((x) => x.codePointAt(0)))].sort((a, b) => a - b)) out.at(-1)?.[1] === c - 1 ? (out.at(-1)[1] = c) : out.push([c, c]); return out.map(([a, b]) => "U+" + a.toString(16) + (a === b ? "" : "-" + b.toString(16))).join(", "); };
const css = ["/* zero/first.mjs が作る。手で直さない（どれも OFL の書体の一部の字） */"];
for (const [name, family, file, text, weight] of [["yuji", "Yuji Zero", "yuji-boku/files/yuji-boku-japanese-400-normal", J, 400], ["shippori", "Shippori Zero", "shippori-mincho-b1/files/shippori-mincho-b1-japanese-500-normal", J + ascii, 500], ["mashan", "Mashan Zero", "ma-shan-zheng/files/ma-shan-zheng-chinese-simplified-400-normal", Z, 400], ["song", "Song Zero", "noto-serif-sc/files/noto-serif-sc-chinese-simplified-500-normal", Z + ascii, 500]]) {
  const list = join(tmp, name), out = join(here, `font/${name}-1.woff2`); writeFileSync(list, text); execFileSync("pyftsubset", [join(F, file + ".woff2"), "--text-file=" + list, "--flavor=woff2", "--output-file=" + out]);
  css.push(`@font-face { font-family: "${family}"; src: url("./font/${name}-1.woff2") format("woff2"); font-display: swap; font-weight: ${weight}; unicode-range: ${ranges(text)}; }`); console.log(name, statSync(out).size);
}
writeFileSync(join(here, "first.css"), css.join("\n") + "\n");
