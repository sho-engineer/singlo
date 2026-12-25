// node zero/lang.test.js: どの言語も、日本語とまったく同じ形・同じ差しこみ記号を持つか
import assert from "node:assert/strict";
import { TEXT } from "./content.js";
const flat = (o, k = "", out = {}) => { if (typeof o === "string") out[k] = o; else for (const i in o) flat(o[i], k + "." + i, out); return out; }, base = flat(TEXT.ja);
for (const l in TEXT) { const t = flat(TEXT[l]); assert.deepEqual(Object.keys(t).sort(), Object.keys(base).sort(), l); for (const k in t) { assert.equal(!t[k], !base[k], `${l}${k} が空`); assert.deepEqual((t[k].match(/\{\w\}/g) || []).sort(), (base[k].match(/\{\w\}/g) || []).sort(), l + k); if (l !== "ja" && l !== "zh") assert(!/[ぁ-んァ-ヴ一-龥]/.test(t[k]), `${l}${k} に日本語が残っている`); if (l === "zh") assert(!/[ぁ-んァ-ヴ]/.test(t[k]), `${l}${k} にかなが残っている`); } }
// 見えている言葉は、読み上げと声での操作の名前にも入れる（かっこの中は、無いものとして扱われる）
for (const l in TEXT) { const u = TEXT[l].ui; assert(u.look.startsWith("{y}"), l + " look"); assert(u.skipAria.toLowerCase().includes(u.skip.toLowerCase()), l + " skip"); }
console.log(`lang: ok (${Object.keys(TEXT).join(" ")}, ${Object.keys(base).length}項目)`);
