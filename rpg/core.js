// サビどろぼうの戦いと道場の判定。入力はすべてマイクで測った音程で、乱数や固定の点は使わない
import { detect } from "../technique.js";
import { power } from "./hero.js";

// ── 戦い ───────────────────────────────
export const SPECIAL = { shakuri: "昇り潮", kobushi: "返し波", fall: "流れ星", vibrato: "さざなみ" };
// 1フレーズの攻撃。acc = 合っていた割合（null は声が測れなかった）、techs = 出したテクニック、
// stars = 道場で取った星（技ごと0〜3）、charge = Aメロで溜めた力（0〜1）
// 威力は hero.js の「戦う力」（歌40・育成30・改善20・装備と仲間10）で決まる。声が合っていないほど、育成の分も届かない
export function strike({ acc, grade, techs = [], stars = {}, charge = 0, hero = {}, boost = 1 }) {
  if (acc == null || !grade) return { damage: 0, special: null, measured: false };
  const base = 150 * power({ acc, level: 1, ...hero }).total * Math.min(1, acc / 0.4),
    extra = techs.reduce((sum, t) => sum + 8 + 4 * (stars[t] || 0), 0),
    special = techs.length ? techs.reduce((a, b) => ((stars[b] || 0) > (stars[a] || 0) ? b : a)) : null;
  return { damage: Math.round((base + Math.min(60, extra)) * (1 + charge * 0.5) * boost), special, measured: true };
}
// 終わったあとの一言。測った音のずれから決める
// 音のずれを、暮らしの言葉で（100¢＝半音ひとつ）
export const semi = (c) => { const n = Math.abs(c); return n < 95 ? `半音の${Math.max(1, Math.round(n / 10))}割` : n < 105 ? "半音ひとつ" : `半音${(n / 100).toFixed(1)}個`; };
export function battleAdvice(phrases, errors) {
  const heard = phrases.filter((p) => p.acc != null);
  if (!heard.length) return "声を測れませんでした。マイクの許可と、口元との距離を確認してください。";
  const m = errors.length ? errors.reduce((a, x) => a + x, 0) / errors.length : 0;
  if (heard.length < phrases.length) return "声が届かないフレーズがありました。小さくても、最後まで声を出すと攻撃になります。";
  if (m < -35) return `全体に、${semi(m)}ほど低めです。明るい声で、少し上をねらって歌ってみましょう。`;
  if (m > 35) return `全体に、${semi(m)}ほど高めです。力を抜いて、息を多めに使ってみましょう。`;
  const worst = phrases.reduce((a, b) => ((b.acc ?? 1) < (a.acc ?? 1) ? b : a));
  return worst.acc < 0.6 ? `「${worst.text}」がいちばん外れました。お手本をもう一度聴くと合わせやすくなります。` : "音程は安定しています。道場の技を入れると、さらに強くなります。";
}

// コンボ: 続けて合わせた音の数。節目でだけ効果が出る（表示も節目だけ）
export const COMBO = { 5: ["追撃", 12], 10: ["クリティカル", 0], 20: ["必殺の構え", 0], 30: ["追撃", 24], 50: ["追撃", 36], 100: ["追撃", 60] };
// 1つの音が合っていたか: 測れた声のうち、半分以上が幅の中（測れなければ外れ）
export const noteHit = (list) => !!list?.length && list.filter((x) => x.hit).length * 2 >= list.length;

// ── 道場 ───────────────────────────────
export const LESSONS = [
  { id: "one", course: "pitch", name: "一音を合わせる", aim: "お手本と同じ高さで、声をまっすぐ当てる", notes: [[0, 2.5, 0]] },
  { id: "step", course: "pitch", name: "音の階段", aim: "ドレミファソを、のぼって下りる", notes: [0, 2, 4, 5, 7, 5, 4, 2, 0].map((p, i) => [i * 0.6, 0.6, p]) },
  { id: "jump", course: "pitch", name: "音の跳躍", aim: "離れた音へ、すべらずに飛び移る", notes: [0, 4, 0, 7, 0].map((p, i) => [i * 0.9, 0.9, p]) },
  { id: "long", course: "pitch", name: "のばす", aim: "同じ高さで、息が続くかぎりのばす", hold: [3, 5, 8] },
  { id: "shakuri", course: "tech", name: "しゃくり", aim: "少し低い音から、なめらかに持ち上げる", need: [1, 2, 3], unit: "回" },
  { id: "kobushi", course: "tech", name: "こぶし", aim: "のばす途中で、一瞬だけ音を上げて戻す", need: [1, 2, 3], unit: "回" },
  { id: "fall", course: "tech", name: "フォール", aim: "語尾で音を下げながら、声を切る", need: [1, 2, 3], unit: "回" },
  { id: "vibrato", course: "tech", name: "ビブラート", aim: "のばす音を、一定の速さで揺らす", need: [0.6, 1.5, 3], unit: "秒" },
];
export const TOLERANCE = [80, 50, 35];
const RATIO = [0.6, 0.7, 0.75], NEAR = ["判定ゆるめ", "判定ふつう", "判定きびしめ"];
export const lessonOf = (id) => LESSONS.find((l) => l.id === id);
export const listenSec = (l, level) => (l.notes ? l.notes.at(-1)[0] + l.notes.at(-1)[1] : l.hold ? l.hold[level] + 4 : 7 + level * 2);
export const goalText = (l, level) => l.notes ? [NEAR[level], `${RATIO[level] * 100}%以上`] : l.hold ? [NEAR[level], `${l.hold[level]}秒`] : [`${l.need[level]}${l.unit}`]; // 言葉の切れ目で分けて返す

// お手本の音の動き（基準の音からの半音。声を出さない所は NaN）。同じ形を画面にも音にも使う
export function modelAt(l, t, level = 0) {
  if (l.notes) return l.notes.find(([a, len]) => t >= a && t < a + len - 0.04)?.[2] ?? NaN;
  if (l.hold) return t < Math.min(4, l.hold[level]) ? 0 : NaN;
  const u = t % 2, on = t < 4;
  if (!on) return NaN;
  if (l.id === "shakuri") return u > 1.6 ? NaN : u < 0.05 ? -2 : u < 0.26 ? -2 + 2 * Math.sin(((u - 0.05) / 0.21) * (Math.PI / 2)) : 0;
  if (l.id === "kobushi") return u > 1.6 ? NaN : u > 0.72 && u < 0.92 ? 1.4 * Math.sin(((u - 0.72) / 0.2) * Math.PI) : 0;
  if (l.id === "fall") return u > 1.3 ? NaN : u > 1.04 ? -3.4 * ((u - 1.04) / 0.26) : 0;
  return t > 3 ? NaN : t < 0.4 ? 0 : 0.55 * Math.sin((t - 0.4) * 2 * Math.PI * 5.6);
}
export const modelSec = (l, level = 0) => (l.notes ? listenSec(l) : l.hold ? Math.min(4, l.hold[level]) : l.id === "vibrato" ? 3 : 4);

const fold = (cents) => cents - 1200 * Math.round(cents / 1200); // 男女の声の高さの差（オクターブ）は区別しない
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const none = { measured: false, passed: false, advice: "声を測れませんでした。マイクの許可と、口元との距離を確認してください。" };

// samples: 時刻順の { t: 秒, p: 音の高さ（半音。無声は NaN）}
export function judge(l, level, samples, base) {
  const voiced = samples.filter((s) => Number.isFinite(s.p));
  if (voiced.length < 8) return none;
  const tol = TOLERANCE[level];
  if (l.notes) {
    let hit = 0, all = 0;
    const off = [];
    for (const [a, len, p] of l.notes)
      for (const s of samples) {
        if (s.t < a + Math.min(0.2, len * 0.25) || s.t >= a + len) continue; // 出だしの息と反応の遅れは数えない
        all++;
        if (!Number.isFinite(s.p)) continue;
        const c = fold((s.p - base - p) * 100);
        off.push(c);
        if (Math.abs(c) <= tol) hit++;
      }
    if (off.length < 5) return none;
    const ratio = hit / (all || 1), m = mean(off);
    return { measured: true, passed: ratio >= RATIO[level], value: Math.round(ratio * 100), unit: "%", label: "合っていた時間",
      advice: off.length < all * 0.7 ? "声が途切れています。1音ずつ、次の音まで息を流し続けましょう。" : Math.abs(m) > 25 ? `${semi(m)}ほど${m < 0 ? "低め" : "高め"}です。${m < 0 ? "ほおを上げて、少し上をねらいましょう。" : "あごの力を抜いて、少し下をねらいましょう。"}` : l.notes.length > 1 ? "ずれは小さめです。次は、音の変わり目を素早く移りましょう。" : "まっすぐ当たっています。いまの高さを覚えておきましょう。" };
  }
  if (l.hold) {
    let best = 0, from = null, last = null;
    for (const s of samples) {
      const ok = Number.isFinite(s.p) && Math.abs(fold((s.p - base) * 100)) <= tol;
      if (ok) { from ??= s.t; last = s.t; best = Math.max(best, s.t - from); }
      else if (last != null && s.t - last > 0.15) from = null; // 一瞬の測りもれでは切らない
    }
    const c = voiced.map((s) => fold((s.p - base) * 100)), m = mean(c);
    return { measured: true, passed: best >= l.hold[level], value: +best.toFixed(1), unit: "秒", label: "いちばん長く保てた時間",
      advice: Math.abs(m) > tol ? `お手本より、${semi(m)}ほど${m < 0 ? "低い" : "高い"}です。お手本をもう一度聴いて、高さを合わせましょう。` : "最初に息を使いすぎないよう、細く長くのばしましょう。" };
  }
  const events = detect(samples).filter((e) => e.type === l.id),
    value = l.id === "vibrato" ? events.reduce((s, e) => s + e.dur, 0) : events.length;
  return { measured: true, passed: value >= l.need[level], value: l.id === "vibrato" ? +value.toFixed(1) : value, unit: l.unit, label: l.name, events, advice: hint(l.id, voiced, events) };
}
// 技が出なかったとき・出たときの助言。実際の声の動いた幅から決める
function hint(id, voiced, events) {
  if (id === "vibrato" && events.length) {
    const e = events.reduce((a, b) => (b.dur > a.dur ? b : a));
    return `速さは毎秒 ${e.rate.toFixed(1)} 回、幅は${semi(e.depth)}。${e.rate < 5 ? "もう少し速くてもきれいです。" : e.depth < 60 ? "もう少し大きく揺らすと届きます。" : "きれいな揺れです。長く続けましょう。"}`;
  }
  if (events.length) return "形になっています。同じ動きを、間を空けてくり返しましょう。";
  const p = voiced.map((s) => s.p).sort((a, b) => a - b),
    span = Math.round((p[Math.floor(p.length * 0.95)] - p[Math.floor(p.length * 0.05)]) * 100);
  const seen = span < 5 ? "声の高さは、ほとんど動いていません。" : `声は、${semi(span)}ぶん動きました。`;
  if (id === "vibrato") return seen + (span < 30 ? "まっすぐです。おなかを小刻みに押すつもりで揺らしましょう。" : "揺れがそろっていません。1秒に5〜6回、一定の速さで揺らしましょう。");
  if (id === "shakuri") return seen + (span < 50 ? "ほとんど動いていません。1音下から歌いはじめてみましょう。" : "持ち上げたあと、その高さで少し止まると決まります。");
  if (id === "kobushi") return seen + (span < 60 ? "もっと思いきって、一瞬だけ音を上げましょう。" : "上げたらすぐ、元の高さへ戻しましょう。");
  return seen + (span < 100 ? "もっと下まで落として大丈夫です。" : "下げきる前に声を止めず、下げながら消しましょう。");
}

// ── 声の錠 ─────────────────────────────
// 3つの音の高さの並びだけを見る（高さそのものは自由）。order は低い順の番号（例: 低・高・中 = [0, 2, 1]）
export function voiceLock(takes, order, gap = 1.5) {
  const mids = takes.map((list) => { const v = list.filter(Number.isFinite).sort((a, b) => a - b); return v.length >= 5 ? v[v.length >> 1] : null; });
  if (mids.some((m) => m == null)) return { measured: false, open: false, mids };
  const want = order.map((_, rank) => order.indexOf(rank)); // 低い順に並べた、音の番号
  return { measured: true, open: want.every((n, k) => !k || mids[n] - mids[want[k - 1]] >= gap), mids };
}
export const sameWord = (text, answers) => { const n = (x) => x.normalize("NFKC").replace(/[\s、。・!?！？「」]/g, "").replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)); return answers.some((a) => n(a) === n(text)); };

// 帯: 道場で取った星の合計で決まる（8稽古 × 3段 = 24）
export const BELTS = [["白帯", 0, "#f4f1ea"], ["黄帯", 3, "#f3c63f"], ["緑帯", 8, "#3fae74"], ["茶帯", 15, "#8a5a3a"], ["黒帯", 24, "#17151c"]];
export const beltOf = (stars) => { const n = Object.values(stars).reduce((a, b) => a + b, 0); return { n, i: BELTS.findLastIndex((b) => n >= b[1]) }; };
// 審査: 段数がたまると、次の帯の審査を受けられる。一度に上がるのは、帯ひとつ。黄・緑・茶は昇級、黒は昇段
export const canExam = (s) => s.belt < BELTS.length - 1 && beltOf(s.stars).i > s.belt;
export const examName = (to) => (to === BELTS.length - 1 ? "昇段審査" : "昇級審査");
// 出す稽古は、覚えたものの中から。段は、合格したことのある段まで（黄は一段、緑と茶は二段、黒は三段）。turn = 何回目か（受け直すと、顔ぶれが変わる）
export function examOf({ belt, stars }, turn = Math.floor(Math.random() * 12)) {
  const to = belt + 1, black = to === BELTS.length - 1, top = [0, 0, 1, 1, 2][to], have = (c) => LESSONS.filter((l) => l.course === c && stars[l.id] > 0), at = (list, k) => list[(turn + k) % list.length],
    set = (l, level = Math.min(top, stars[l.id] - 1)) => ({ l, level }), pitch = have("pitch"), tech = have("tech");
  if (black) { const p = pitch.filter((l) => l.notes); return [set(at(p, 0)), set(lessonOf("long")), set(at(tech, 0))]; }
  if (pitch.length && tech.length) return [set(at(pitch, 0)), set(at(tech, 0))];
  const all = [...pitch, ...tech]; return all.length > 1 ? [set(at(all, 0)), set(at(all, 1))] : [set(all[0], 0), set(all[0], 1)]; // 1つだけを三段まで修めた人は、その一段と二段
}
