// 言葉の途中で折れないこと: node rpg/breaks.test.js（SHOW=1 で、台本の切れ目を全部見る）
import assert from "node:assert/strict"; import { mark, spots } from "./breaks.js"; import { STEPS } from "./story.js";
const Z = "\u200b", show = (s) => mark([s])[0].replaceAll(Z, "｜");
assert(!/がし｜た|歌っ｜た|堤｜防|じゃねえん｜だ/.test(["ほどけたテープから、台所の音がした。豆腐屋の、朝の三時。", "「ぼく、いま、だれの声で歌った？」", "テープの中で、波が鳴っている。堤防に、ランドセルがふたつ。", "「笑われてるの、俺たちじゃねえんだ」"].map(show).join()));
// 打ち出しの途中でも、折る所は動かない
const line = "ほどけたテープから、やさしい声。藍が二年間、くり返してきた、あの一言。"; for (let i = 0; i <= line.length; i++) assert.equal(mark([line.slice(0, i), line.slice(i)]).join(""), mark([line])[0]);
assert.equal(mark(mark([line]))[0], mark([line])[0]); assert.equal(mark(["短い文"])[0], "短い文"); assert.equal(mark(["Hello world"])[0], "Hello world");
// 台本の全部の文: 字は減らない。1文字だけの切れはしを作らない
let n = 0; for (const s of STEPS) for (const [, raw] of s.lines || []) { const m = mark([raw])[0]; assert.equal(m.replaceAll(Z, ""), raw); for (const p of m.split(Z).slice(0, -1)) assert(!/^[ぁ-ん]$/.test(p), raw + " → " + show(raw)); if (process.env.SHOW) console.log(show(raw)); n++; }
console.log("breaks: ok", n, "文"); void spots;
