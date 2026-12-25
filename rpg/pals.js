// となりで戦う仲間。よく歌えたフレーズが三つたまるたびに、いちばん要るときに、かけつける
// 助けるのは戦いの側だけ。歌の点数にも、敵の残りにも触れない（ほめる言葉は words.js）
import { lastOf } from "./story.js";
export const PALS = {
  lolo: { name: "ロロ", big: "ひびき", does: "歌の力を、早くためる" },
  riku: { name: "陸", big: "合いの手", does: "太鼓で、敵の技を止める", ep: 2 },
  ai: { name: "藍", big: "となりの声", does: "減った声を、もどす", ep: 3 },
};
const BY = { e2b2: "riku", e2boss: "riku", e3b1: "ai", e3b2: "ai" }; // 物語の戦いで、となりにいる人。ここになければロロ
export const palsOf = (save) => Object.keys(PALS).filter((id) => !PALS[id].ep || save.best > lastOf(PALS[id].ep));
export const joined = (ep) => Object.keys(PALS).find((id) => PALS[id].ep === ep) || null; // その話を終えると、仲間になる人
export const palOf = (id, save) => BY[id] || (/^(b|e\d)/.test(id || "") || !save || !palsOf(save).includes(save.pal) ? "lolo" : save.pal);
