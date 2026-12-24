// 戦いのあいだのせりふ: 歌った曲と、マイクで測れたことだけを手がかりにえらぶ。点数や勝ち負けは変えない
// 敵の言葉は、その人の一日から切り取られたかけら。歌が届くまではカタカナ（ノイズ）、届くと、ひらがな（人の声）に戻る
// open = 歌いはじめ、match = 気持ちに合う歌だったとき、again = 前にも歌った曲、kept / broke = のみこまれた伴奏を、声でつないだ / とぎれた、half = 半分ほどけた
const FOE = {
  b1: { open: "キョウモ　オキナイ", match: "その歌。……おきて、しまいそう", again: "……その歌、まえにも、きいた", kept: "……やまない。もう、いっかい？", broke: "シズカナ　アサ", half: "かいだんが、なった？" },
  b2: { open: "マダ　イッテナイ", match: "それ、かえりみちの、歌だ", again: "また、その歌。……まってたよ", kept: "「じゃ」のあとも、きこえる", broke: "ジャ　……ソレダケ", half: "まどに、あかり。……よかった" },
  b3: { open: "マタ　カケル　マタ　カケル", match: "……もしもし？　だれか、出た？", again: "その声、のこって、いたんだ", kept: "きれない。まだ、つながってる", broke: "ツー　ツー　ツー", half: "おさないで。おわって、しまう" },
  boss: { open: "ツギ　ドウゾ　ツギ　ドウゾ", again: "その曲。……まいしゅう、きいてた", kept: "それ、いれたの。……わたしです", broke: "スミマセン　マチガエマシタ" },
  e2b1: { open: "イマジャ　ナイ", match: "足が、うごく。……まだ、はやい", again: "その歌なら、しってる。……はいれる？", kept: "なわが、まだ、まわってる", broke: "ツギノ　ヒト　ドウゾ", half: "いち、に。……ずっと、かぞえてた" },
  e2b2: { open: "ダレモ　キヅカナイ", again: "……また、きてくれた？", kept: "……いまの、きいた？", broke: "ホラ　ダレモ　キヅカナイ" },
  e2boss: { open: "ダレモ　ハイッテ　コナイ", again: "その歌、まえも、とちゅうまで", kept: "はいって、くるな。……はいって、こい", broke: "ナナ　……ナナ　……ナナ" },
  e3b1: { open: "シッテル　シッテル", match: "……その歌は、ほんとに、しってる", again: "それ、もう、おぼえた。……ほんとだよ", kept: "そのうた、おしえて、くれる？", broke: "クチダケ　クチダケデ　イイ", half: "ほんとは、しらない" },
  e3b2: { open: "ハンブン　ダケ　アゲタ", match: "……もう半分、あげても、いい？", again: "まえにも、うたってた。みてたよ", kept: "はんぶん、みえた？", broke: "ツギノ　ヒト　ドウゾ", half: "うえを、みて。……ここ" },
  e3boss: { open: "クチダケ　ウゴカシテ", again: "……その歌を、もう、いちど？", kept: "ふるえて、いますよ。……へいき？", broke: "キレイナ　レツ　デス" },
  free: { open: "ソノ　ウタ　ヨコセ", match: "……その歌、すきだった", again: "……また、それを、うたうのか", kept: "……のみこめない", broke: "モウ　ヒトクチ", half: "……だれかの、声がする" },
};
// 味方の言葉。steady = 声がまっすぐ、long = 長くのばせた、yure = ビブラート、land = 語尾まで置けた、just = 音程が合った（バーのある歌だけ）、peril = 倒れそう、stand = 立ち上がった、alone = 伴奏なしでつないだ
const MATE = {
  lolo: {
    name: "ロロ", face: "lolo",
    steady: ["まっすぐな声。ぼく、それが好き", "いまの、線みたいに、のびたよ"], long: ["息、長いね。……波みたいだ", "いまの、どこまでも行きそう"], yure: ["ゆれた。……ろうそくみたいに", "いまの、いいゆれだったね"],
    land: ["終わりまで、置いてくれた", "語尾が、やさしいんだね"], just: ["ぴったり。……ぼくまで、鳴った", "合ってる。そのまま、そのまま"], peril: ["小さい声でも、ちゃんと届くよ", "大きくなくて、いいんだよ"], stand: ["きこえたよ。……いまの、きみの声", "うん。まだ、歌える"], alone: ["伴奏、いらなかったね", "消えなかった。歌は、消えなかったよ"],
  },
  riku: {
    name: "陸", face: "riku",
    steady: ["ぶれねえな。……叩きやすい", "いいな。背骨がある"], long: ["息、長えな。小節、またいだぞ", "そこ、のばすか。……いいじゃん"], yure: ["揺らしたな。拍は、ずれてねえ"],
    land: ["最後まで、離さねえんだな"], just: ["はまってる。そのまま、いけ"], peril: ["でかい声は、いらねえ。拍だけ離すな"], stand: ["立て。……まだ、七つだ"], alone: ["太鼓、いらなかったな。……ちぇっ"],
  },
  ai: {
    name: "藍", face: "ai",
    steady: ["あの、いまの、すごく、まっすぐでした"], long: ["あの、息、まだ、つづいてます"], yure: ["ふるえて、ます。……きれいです"],
    land: ["終わりが、泡みたいに、やさしい"], just: ["あの、ぴったりです。口の形も"], peril: ["あの、小さくて、いいです。ふるえても"], stand: ["……きこえました。となりに、います"], alone: ["伴奏、なくても。……歌でした"],
  },
};
// となりにいる人。ここにない戦いは、ロロ
const BY = { e2b2: "riku", e2boss: "riku", e3b1: "ai", e3b2: "ai" };
export const said = (id) => (Object.hasOwn(FOE, id) ? FOE[id] : null); // その敵の、もとのせりふ
export const mateOf = (id) => MATE[BY[id]] || MATE.lolo;
const last = {}; // 同じ言い方を、続けて使わない
const one = (key, list, rnd) => { const l = list.length > 1 ? list.filter((x) => x !== last[key]) : list; return (last[key] = l[Math.floor(rnd() * l.length)]); };
const SPAN = { say: 2700, gap: 2600, stale: 6500, read: 1300 };
// 一戦のあいだに話すこと。hear() で起きたことを伝え、next() が「いま話してよいか」を聞いて、1つだけ返す
export class Talk {
  constructor({ id = "free", again = false, match = false, boss = false, rnd = Math.random }) { Object.assign(this, { foe: FOE[id] || FOE.free, mate: mateOf(id), rnd, left: boss ? 6 : 4, queue: [], used: {}, free: 0, praise: boss ? 2 : 1, now: null, count: 0 }); this.hear(match && this.foe.match ? "match" : again && this.foe.again ? "again" : "open", 0, 1e9); }
  hear(kind, now = 0, keep = SPAN.stale) {
    const foe = this.foe[kind], pal = !foe && this.mate[kind];
    if (this.used[kind] || (!foe && !pal)) return false;
    if (["steady", "long", "yure", "land", "just"].includes(kind) && this.praise-- <= 0) return false; // ほめ言葉は、しつこくしない
    this.used[kind] = true;
    this.queue.push({ kind, who: foe ? null : this.mate.name, text: foe || one(this.mate.name + kind, pal, this.rnd), till: now + keep, rank: ["stand", "peril"].includes(kind) ? 0 : foe ? 1 : 2 });
    return true;
  }
  // AIが、この歌のために考えたせりふ（aitalk.js）。まだ言っていない分だけ、入れかえる
  learn(x) {
    if (!x) return;
    this.ai = new Set(Object.values(x)); this.foe = { ...this.foe, ...x };
    this.queue.forEach((q) => { const t = !q.who && x[q.kind === "match" ? "open" : q.kind]; if (t) q.text = t; });
  }
  // 測れた1フレーズから、ほめるところをひとつ
  praiseFor(p, now) { const list = [p.techs?.includes("vibrato") && "yure", p.long && "long", p.steady && "steady", p.just && "just", p.land && "land"].filter((k) => k && !this.used[k]); return list.length ? this.hear(list[Math.floor(this.rnd() * list.length)], now) : false; }
  next(now, idle) {
    this.queue = this.queue.filter((x) => x.till > now);
    if (!idle || now < this.free || this.left <= 0 || !this.queue.length) return null;
    this.queue.sort((a, b) => a.rank - b.rank);
    const x = this.queue.shift(); this.left--; this.free = now + SPAN.say + SPAN.gap; return { ...x, ai: !!this.ai?.has(x.text), ms: SPAN.say };
  }
  // 画面に出すもの。ほかの大事な文に場所をゆずり、読めないうちに消えたせりふは、あとで一度だけ言いなおす
  view(now, idle) {
    const s = this.now;
    if (s && idle && now < s.at + s.ms) return s;
    if (s && !s.redo && now < s.at + SPAN.read) { this.queue.push({ ...s, redo: true, till: now + SPAN.stale }); this.left++; this.free = now; }
    const x = this.next(now, idle);
    return (this.now = x && { ...x, id: ++this.count, at: now });
  }
}
// 町の人が、いちばん新しく歌った曲に触れるひとこと。同じ人は、同じ歌に一度だけ
const TOWN = {
  noboru: { fire: "さっきの「{song}」、灯台まで聞こえた。……胸の、奥のほうに来るな。", wind: "さっきの「{song}」。……足が、勝手に拍を取ってた。久しぶりだ。", water: "さっきの「{song}」、最後まで聴いたよ。……夜が、少し短くなった。" },
  ai: { fire: "あの、さっきの「{song}」……わたしも、口が、動いてました。", wind: "あの、「{song}」……お風呂で、まねしても、いいですか。", water: "あの、さっきの「{song}」。……ふるえる所が、いちばん好きでした。" },
  hibiki: { fire: "「{song}」、熱かったぜ！　……二秒、だまっちまった。オレが。", wind: "さっきの「{song}」！　カメラ、回しっぱなしで踊ってたわ！", water: "「{song}」な。……いや、なんでもない。風が、目に入っただけ！" },
  kanade: { fire: "「{song}」、最後まで録ってあります。……消しません。", wind: "「{song}」のあいだ、兄が、しずかでした。……すごいことです。", water: "「{song}」の、音が消えるところ。……三回、聴きました。" },
  riku: { from: 10, fire: "「{song}」か。……あのサビ、太鼓を入れたくなる。", wind: "さっきの「{song}」、八つ目で止まらなかったな。……いい歌だ。", water: "「{song}」。……ゆっくりな歌は、数えるのを忘れる。" },
};
const told = new Set();
export function townWord(who, song, hue, n = 0, line = null) {
  const w = TOWN[who], key = who + "|" + song?.title;
  if (!w || !song?.title || n < (w.from || 0) || told.has(key)) return null;
  told.add(key);
  return line || (w[hue] || w.water).replace("{song}", song.title);
}
const AXIS = { settle: ["前より、落ち着いて聴こえた", "落ち着いた声だった"], smooth: ["前より、ずっとなめらかだった", "なめらかな声だった"], mood: ["前より、気持ちが見えた", "気持ちの見える声だった"], land: ["前より、終わりがやさしい", "終わりの、やさしい歌だった"] };
const POLITE = { "ロロ": (n, x) => `${n}回目だね。${x}よ。`, "陸": (n, x) => `${n}回目か。${x.replace("だった", "だったな").replace(/やさしい$/, "やさしいな").replace(/えた$/, "えたな")}。`, "藍": (n, x) => `あの、${n}回目、ですね。${x.replace(/だった$/, "でした").replace(/えた$/, "えました").replace(/やさしい$/, "やさしいです")}。` };
// 歌い終わりのひとこと。前に歌った同じ歌と、同じ物差し（feel.js の4つ）でくらべて、よくなった所だけを言う
export function afterword({ id, count = 1, axes, was, acc, wasAcc, kept = [0, 0] }) {
  const mate = mateOf(id), who = mate.name, face = mate.face;
  if (count > 1 && acc != null && wasAcc != null && acc - wasAcc >= 0.04) return { who, face, fact: "pitch", text: { "ロロ": `${count}回目だね。前より、音がぴったりだったよ。`, "陸": `${count}回目か。前より、はまってたな。`, "藍": `あの、${count}回目、ですね。前より、音が合ってました。` }[who] };
  if (axes && was && count > 1) {
    const [k, d] = Object.keys(AXIS).map((x) => [x, (axes[x] ?? 0) - (was[x] ?? 0)]).sort((a, b) => b[1] - a[1])[0];
    if (d >= 0.06) return { who, face, fact: k, text: POLITE[who](count, AXIS[k][0]) };
  }
  if (kept[1] > 0 && kept[0] === kept[1]) return { who, face, fact: "kept", text: mate.alone[count % mate.alone.length] + "。" };
  if (count > 1) return { who, face, fact: "more", text: { "ロロ": `${count}回目だね。ぼく、もう覚えちゃった。`, "陸": `${count}回目か。……好きなんだな、それ。`, "藍": `あの、${count}回目、ですね。わたしも、覚えました。` }[who] };
  if (!axes) return null;
  const best = Object.keys(AXIS).sort((a, b) => axes[b] - axes[a])[0], x = AXIS[best][1];
  return { who, face, fact: "first", text: { "ロロ": `はじめて聴いた。${x}ね。`, "陸": `へえ。${x}な。`, "藍": `あの、${x.replace(/だった$/, "でした")}。` }[who] };
}
