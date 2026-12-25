// 主人公の、戦いの間だけの絵。絵が無いものは、歌っている絵（sing_）を動かして見せる。
// 絵を足すとき: 透明な背景で 666×1170（sing_f.webp と同じ枠・同じ足の位置）の webp を public/rpg/ に置き、下に名前を足す
//   hit_ = 攻撃を受ける / power_ = 必殺技 / kneel_ = ひざをつく。後ろの文字は f = 女の子、m = 男の子（例: "hit_f"）
export const POSES = [];
const SEC = { hit: 0.5, magic: 1.2 }; // その絵を見せておく秒数
export const poseOf = (hero, { action, age, down, joy }, have = POSES) => {
  const s = "_" + hero.slice(-1), want = joy ? "joy" : down === 2 ? "kneel" : action === "magic" && age < SEC.magic ? "power" : action === "hit" && age < SEC.hit ? "hit" : "sing";
  return want === "joy" || have.includes(want + s) ? want + s : "sing" + s;
};
