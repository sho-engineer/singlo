// 画面に入れている部品と書体のライセンスを、1つの文にまとめる（ビルドのときに dist/licenses.txt へ）
import { readFileSync, readdirSync, existsSync } from "node:fs";
const USED = ["react", "react-dom", "scheduler", "lucide-react", "idb-keyval", "qrcode.react", "@fontsource/dela-gothic-one", "@fontsource/shippori-mincho-b1", "@fontsource/yuji-boku", "@fontsource-variable/noto-sans-jp", "@fontsource/ma-shan-zheng", "@fontsource/noto-serif-sc", "@fontsource/charm", "@fontsource/noto-serif-thai"];
export function text(root = new URL("../node_modules/", import.meta.url)) {
  const out = ["サビどろぼう で使っている部品と書体 / Third-party notices", "ロロの声: VOICEVOX:満別花丸  https://voicevox.hiroshiba.jp/", "書体の一部は、使っている字だけを抜き出しています。"];
  for (const n of USED) { const d = new URL(n + "/", root); if (!existsSync(d)) throw Error("ライセンスが見つからない: " + n); const p = JSON.parse(readFileSync(new URL("package.json", d))), f = readdirSync(d).find((x) => /^licen[sc]e/i.test(x)); if (!f) throw Error("ライセンスの文がない: " + n); out.push("=".repeat(72) + `\n${n} ${p.version}（${p.license}）\n\n` + readFileSync(new URL(f, d), "utf8").trim()); }
  return out.join("\n\n") + "\n";
}
export const licenses = () => ({ name: "licenses", generateBundle() { this.emitFile({ type: "asset", fileName: "licenses.txt", source: text() }); } });
