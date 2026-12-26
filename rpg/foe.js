// 敵も動く: 先制・攻撃・回避・カウンター・急所・怒り・大技。運は、敵の動きと戦いの威力だけに使う。歌の点数には、けっして入れない
// 敵の強さ（1〜3）ごと: first = 先制してくる割合、gap = つぎの攻撃までに歌う秒（短い歌のとき）、warn = 予告の秒、dodge = 歌をかわす割合、counter = 弱い歌に切り返す割合、crit = 急所の割合、heavy = 重い技の割合
const RANK = {
  1: { first: 0.24, gap: [3, 5], warn: 2.1, dodge: 0.12, counter: 0.55, crit: 0.07, heavy: 0.15 },
  2: { first: 0.34, gap: [2.8, 4.6], warn: 2, dodge: 0.14, counter: 0.62, crit: 0.09, heavy: 0.22 },
  3: { first: 0.44, gap: [2.6, 4.2], warn: 1.9, dodge: 0.16, counter: 0.7, crit: 0.11, heavy: 0.28 },
};
// 強さの加減: hit = まともに受けたときの重さ、guard = 声で防いだときに残る割合、jab = 切り返しの重さ、stray = よく歌えていても切り返される割合、need = 予告の間に、声が要る割合、grace = 声が足りないときに待つ秒（息つぎの分）
export const TUNE = { hit: 3.7, guard: 0.5, jab: 0.55, stray: 0.14, big: 1.4, first: 0.45, parry: 0.4, need: 0.66, grace: 0.6 };
// 攻撃の間のあけかた: 短い歌では、ひっきりなしに。長い歌では、ゆっくりに
// sung = バーのある歌で、声を出す秒の合計。長い歌ほど間をあけて、攻撃の数が増えすぎないようにする
const USUAL = { boss: [0.5, 25], plain: [0.3, 14] };
export const paceOf = ({ bar, boss, long, all, free, sung = 0 }) => {
  if (free) return 1.5;
  if (all) return 5; // 1曲まるごとは、間をあける。その分、forceOf でひとつひとつを軽くする
  if (!bar) return long ? 3.3 : 1.6;
  const [pace, sec] = USUAL[boss ? "boss" : "plain"];
  return Math.max(pace, ((3.8 * pace + 2.2) * (sung / sec) - 2.2) / 3.8);
};
// 切り返しの多さ: フレーズの多い歌では、1フレーズごとの割合を下げる
export const easeOf = (pages) => Math.min(1, 4 / Math.max(1, pages));
// 攻撃の重さ: 短い歌では、攻撃の数が少ない分、ひとつひとつが重い
export const forceOf = ({ bar, boss, gentle, all, sung = 0 }) => (all ? Math.min(0.6, Math.max(0.16, 50 / (sung || 235))) : bar && !boss ? Math.max(1, (gentle ? 1.25 : 1.6) * Math.min(1, USUAL.plain[1] / (sung || 1)) ** 0.35) : 1);
export const KNEEL = 6, STAND = 2.2; // ひざをついてから立ち上がるまでに待つ秒と、そのあいだに要る声の秒
export const AIDS = 3; // 仲間がかけつけるまでに要る、よく歌えたフレーズの数
export const DANGER = 0.3; // 残りがここを切ったら、あぶない
export const WORD = { first: "先制攻撃", hit: "くらった", crit: "急所に、当たった", guard: "声で、防いだ", parry: "はね返した！", evade: "ひらりと、かわした", counter: "カウンター", dodge: "かわされた", flinch: "ひるんだ！", rage: "怒りだした", break: "技を、打ち消した", lead: "先手を、とった", stand: "まだ、歌える", big: "のみこまれた", watch: "ようすを見ている" };
// 必殺技の名前。歌の色で変わる
export const FINISH = { fire: ["サビ返し・烈火", "#ff8a4a"], wind: ["サビ返し・疾風", "#7fe9c8"], water: ["サビ返し・大潮", "#7fb8ff"], none: ["サビ返し", "#f3cf86"] };
// 物語の外の敵の技
export const TRICKS = { plain: ["はぐれた音", "ひとりごと"], guard: ["殻ごもり", "はね返る音"], swift: ["早口まくし", "まき舌"], wide: ["大うねり", "引き波"], twin: ["すれちがい", "もうひとつの声"] };
const unit = (x) => Math.max(0, Math.min(1, x));

export class Bout {
  // st = 主人公の能力値、attack = 敵の攻撃力、moves = 技の名前、big = 大技の名前、help = 前に負けた回数（少し打たれ強くなる）
  // endless = 負けて止まることのない戦い、gentle = はじめての戦い、pace / force = 歌の長さに合わせた、攻撃の間のあけかたと重さ
  // pal = となりの仲間（pals.js）。
  // slow = はじめて防ぐまでの間、予告を長くして、間に合いやすくする
  // loose = 音符のわからない歌。声が止まっても、間奏なのか歌えないのか区別できないので、だまっている間は攻めてこない
  constructor({ st, attack = 14, moves = ["ざわめき"], big = "静寂", rank = 1, boss = false, help = 0, endless = false, gentle = false, loose = false, pal = null, pace = 1, force = 1, ease = 1, rnd = Math.random }) {
    Object.assign(this, { st, attack, moves, big, boss, endless, gentle, loose, pal, along: 0, pace, force, ease, rnd, rule: RANK[rank] || RANK[1], rank, quiet: 0 });
    this.max = Math.round(st.hp * (1 + 0.2 * Math.min(3, help)));
    this.me = this.max;
    this.power = 0; // 歌の力（0〜100）
    this.fill = 1 + Math.max(0, st.mp - 22) / 140; // 集中が高いほど、早くたまる
    this.warn = null; this.kneel = null; this.knelt = 0; this.rage = this.stiff = this.lost = false; this.dodged = this.shield = false; this.turn = 0; this.lead = 1;
    this.wait = this.gap() * (gentle ? 1 : 0.6); // 1回目は、早めに来る
    this.out = [];
  }
  gap() { const [a, b] = this.rule.gap; return (a + this.rnd() * (b - a)) * this.pace * (this.rage ? 0.8 : 1); }
  tell(kind, more = {}) { this.out.push({ kind, ...more }); }
  // たまっていたできごとを受けとる
  news() { const o = this.out; this.out = []; return o; }
  get ready() { return this.power >= 100; }
  get peril() { return this.me <= this.max * DANGER; }
  // まともに受けたときの痛さ
  blow(k = 1) { return Math.max(1, Math.round(this.attack * this.force * TUNE.hit * k * (this.rage ? 1.2 : 1) * (30 / (30 + this.st.def + this.st.spd / 2)) * (0.92 + this.rnd() * 0.16))); }
  heal(n) { if (!this.lost && !this.kneel) this.me = Math.min(this.max, this.me + Math.round(n)); }
  cover() { this.shield = true; } // のばした音の盾: 声が足りなかった一度だけ、代わりに防ぐ
  gain(n) { const was = this.ready; this.power = Math.max(0, Math.min(100, this.power + n * this.fill)); if (!was && this.ready) this.tell("ready"); }
  hurt(n) {
    this.me = Math.max(0, this.me - n);
    if (this.me || this.kneel) return n;
    if (this.knelt && !this.endless) { this.lost = true; this.tell("lose"); return n; }
    this.knelt++; this.warn = null; this.kneel = { left: KNEEL, voice: 0 }; this.tell("kneel");
    return n;
  }
  // 歌いはじめの、いちばん初め。先制するか、されるか
  begin() {
    if (this.gentle) return;
    const quick = this.st.spd / 100, r = this.rnd();
    if (r < this.rule.first - quick) this.tell("first", { move: this.move(), n: this.hurt(this.blow(TUNE.first)) });
    else if (r > 0.86 - quick) { this.lead = 1.2; this.gain(20); this.tell("lead"); }
  }
  // 仲間は、いちばん要るときまで待っている。陸 = 技の予告のとき、藍 = 声が減ったとき、ロロ = 歌の力が満ちる前
  help() {
    const w = this.warn;
    if (!this.pal || this.gentle || this.lost || this.kneel || this.along < AIDS) return;
    if (this.pal === "riku") { if (!w || w.rest < w.sec * 0.4) return; this.warn = null; this.wait = Math.max(this.wait, 3); }
    else if (this.pal === "ai") { if (this.me > this.max * 0.7) return; this.heal(this.max * 0.18); }
    else { if (this.power >= 85 || w) return; this.gain(22); }
    this.along = 0; this.tell("aid", { by: this.pal, move: w?.move });
  }
  move() { return this.moves[this.turn++ % this.moves.length]; }
  // dt 秒ごと。on = いま声があるか、good = 音が合っているか（わからない歌では on と同じ）、can = 敵が動いてよい時か（間奏・大技・場面の演出の間は false）
  tick(dt, { on, good = on, can = true }) {
    if (this.lost) return;
    this.quiet = on ? 0 : this.quiet + dt;
    if (this.kneel) {
      const k = this.kneel;
      if (on) k.voice += dt;
      if (can || on) k.left -= dt;
      if (k.voice >= STAND) { this.kneel = null; this.me = Math.round(this.max * 0.3); this.wait = Math.max(this.wait, 4); this.gain(30); this.tell("stand"); }
      else if (k.left <= 0) { this.kneel = null; if (this.endless) { this.me = Math.round(this.max * 0.3); this.tell("stand"); } else { this.lost = true; this.tell("lose"); } }
      return;
    }
    if (can) this.help();
    const w = this.warn;
    if (w) {
      w.left -= dt; w.rest += dt;
      if (on) { w.voice += dt; if (good) w.good += dt; }
      // 声が足りないうちは、息つぎの分だけ待つ
      if (w.left > 0 || (w.voice < w.need && w.rest < w.sec + TUNE.grace)) return;
      this.warn = null; this.wait = this.gap();
      if (this.loose && w.voice < w.need && this.quiet >= 1.6) { this.wait = 1.2; return this.tell("watch"); }
      return this.strike(w);
    }
    if (!can || !on) return;
    if ((this.wait -= dt) > 0) return;
    const heavy = !this.gentle && this.rnd() < this.rule.heavy, sec = this.rule.warn * (heavy ? 1.25 : 1), span = sec * (this.slow ? 1.4 : 1); // 重い技は、ためが長い
    this.warn = { move: this.move(), heavy, sec: span, left: span, rest: 0, voice: 0, good: 0, need: sec * TUNE.need };
    this.tell("warn", { move: this.warn.move, heavy });
  }
  strike(w) {
    const { move } = w, k = w.heavy ? 1.45 : 1;
    if (this.rnd() < Math.min(0.14, 0.02 + this.st.spd * 0.004)) return this.tell("evade", { move });
    const own = w.voice >= w.need;
    if (own || this.shield) {
      if (!own) this.shield = false;
      if (own && w.voice >= w.sec * 0.75 && w.good >= w.voice * 0.7 && this.rnd() < TUNE.parry) { this.gain(12); return this.tell("parry", { move }); }
      this.gain(8);
      return this.tell("guard", { move, n: this.hurt(this.blow(TUNE.guard * k)) });
    }
    const crit = this.rnd() < this.rule.crit;
    if (this.rnd() < 0.3) this.stiff = true;
    this.tell(crit ? "crit" : "hit", { move, n: this.hurt(this.blow(k * (crit ? 1.4 : 1))) });
  }
  // 1フレーズ歌い終わった。damage = 歌の威力（計算ずみ）。sure = かならず届く一声（伴奏のない間をつないだ声・さいごの一声）、calm = 敵が動けない時（伴奏の消える間）
  // 戻り値 = ほんとうに届いた威力と、かわされたか、会心か
  phrase({ score = 0, long = false, techs = 0, damage = 0, sure = false, calm = false, quiet = false }) {
    const s = score || 0, lucky = this.rnd(), r = { damage: 0, dodge: false, crit: false };
    this.gain(s * 27 + techs * 5 + (long ? 5 : 0));
    if (s >= 0.6) this.stiff = false;
    if (s >= 0.55 && !quiet) this.along++;
    if (!damage) return r;
    if (!sure && !calm && !this.dodged && s < 0.92 && !this.warn && lucky < this.rule.dodge * (1.45 - s) * (this.rage ? 1.2 : 1)) { this.dodged = r.dodge = true; this.gain(14); this.tell("dodge"); return r; }
    this.dodged = false;
    r.crit = !quiet && this.rnd() < 0.05 + this.st.spd * 0.002 + (s >= 0.8 ? 0.04 : 0);
    r.damage = Math.round(damage * this.lead * (r.crit ? 1.4 : 1) * (this.stiff ? 0.8 : 1) * (0.94 + this.rnd() * 0.12));
    this.lead = 1;
    if (this.lost || this.kneel) return r;
    if (s >= 0.75 && this.rnd() < 0.2) { const w = this.warn; this.warn = null; this.wait = Math.max(this.wait, 3); this.tell("flinch", { broke: !!w }); }
    else if (!this.warn && !sure && !calm && this.rnd() < this.ease * (s < 0.6 ? this.rule.counter * (0.35 + (0.6 - s) * 1.2) : TUNE.stray)) { this.tell("counter", { n: this.hurt(this.blow(TUNE.jab * (s < 0.6 ? 1 : 0.75))) }); this.wait = Math.max(this.wait, 1.8); }
    return r;
  }
  // 敵の残り（0〜1）が半分を切ると、一度だけ怒る
  left(u) { if (!this.rage && u < 0.5 && u > 0 && (this.boss || this.rank > 1) && !this.kneel) { this.rage = true; this.wait = Math.min(this.wait, 2); this.tell("rage"); } }
  // 大技（伴奏が消える）の結果。のみこまれると、いちばん痛い
  hush(grade) {
    this.wait = Math.max(this.wait, 3);
    if (grade === "keep") { this.gain(25); this.me = Math.min(this.max, this.me + Math.round(this.max * 0.08)); return; }
    if (grade === "gone") this.tell("big", { move: this.big, n: this.hurt(this.blow(TUNE.big)) });
  }
  // サビに入ると、歌の力が一気に満ちる。まだ歌っていなければ、半分だけ
  chorus(sung = true) { this.gain(sung ? 100 : 40); }
  // 必殺技。avg = ここまでの歌の出来（0〜1）、full = 敵の力。予告中の技は、打ち消す
  finish(avg, full, tie = 1) {
    if (!this.ready) return 0;
    this.power = 0;
    if (this.warn) { this.warn = null; this.tell("break"); }
    this.wait = Math.max(this.wait, 4.5);
    return Math.round(full * (0.16 + 0.16 * unit(avg)) * tie);
  }
}
