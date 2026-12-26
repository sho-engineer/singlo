// 遊び方は、説明の画面を作らず、戦いの中で、そのときが来たらロロが一言で教える。できたら、もう言わない（この端末に覚えておく）
// hit = 声が攻撃になる、guard = 予告の間、声を切らさなければ防げる、fin = 力が満ちたら必殺技
const KEY = "rpgTaught", FIN = "rpgFin", TRIES = 4; // TRIES = できなくても、これだけ伝えたら終わりにする
export const LESSON = { hit: ["ロロ", "届いた！　声が、攻撃になるよ"], warn: "歌いつづけて。声が、盾になるよ", guard: ["ロロ", "それ！　声が、盾になった"], miss: "声が、とぎれた", fin: ["ロロ　「歌の力が、満ちた！」", "必殺技を、押せ"] };
export class Coach {
  constructor(store = globalThis.localStorage) {
    this.store = store; this.tries = 0;
    try { // 前から遊んでいて、必殺技を出したことのある人には、はじめから教えない
      this.known = new Set(store[KEY] ? JSON.parse(store[KEY]) : store[FIN] ? ["hit", "guard"] : []); if (store[FIN]) this.known.add("fin"); this.save();
    } catch { this.known = new Set(this.known || []); }
  }
  save() { try { this.store[KEY] = JSON.stringify([...this.known]); } catch { /* しまえない端末では、毎回教える */ } }
  needs(k) { return !this.known.has(k); }
  done(k) { if (this.known.has(k)) return; this.known.add(k); this.save(); }
  tried(k) { if (++this.tries >= TRIES) this.done(k); }
}
export const usedFin = () => { try { localStorage[FIN] = "1"; } catch { /* しまえない端末では、毎回教える */ } };
