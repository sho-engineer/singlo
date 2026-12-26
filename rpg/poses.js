// 主人公の、戦いの間だけの絵。絵が無いものは、歌っている絵（sing_）を動かして見せる。
//   sing_ と同じ枠（666×1170）の絵は、名前だけを POSES に足せば出る。体の全部が入った絵は、下の SPOT に置き場所も書く
//   hit_ = 攻撃を受ける / power_ = 必殺技 / kneel_ = ひざをつく。後ろの文字は f = 女の子、m = 男の子（例: "hit_f"）
export const POSES = ["hit_f", "power_f", "kneel_f", "hit_m", "power_m", "kneel_m"];
// 舞台（横528）での [左はし, 足もと, 横はば, 声の出どころ（歌えない姿なら無し）]
export const SPOT = {
  hit_f: [-49, 672, 393], power_f: [-72, 612, 427, [217, 346]], kneel_f: [-6, 668, 344, [268, 380]],
  hit_m: [-40, 676, 376], power_m: [-76, 612, 444, [208, 316]], kneel_m: [-10, 668, 322, [250, 386]],
};
const SEC = { hit: 0.55, magic: 1.2 }; // その絵を見せておく秒数
export const BURST = [0.6, 1.9]; // 必殺技: 光を集めて、この間だけ手を突き出す
export const poseOf = (hero, { action, age, down, joy }, have = POSES) => {
  const s = "_" + hero.slice(-1), want = joy ? "joy" : down === 2 ? "kneel" : down === 3 ? "hit" : (action === "magic" && age < SEC.magic) || (action === "finish" && age >= BURST[0] && age < BURST[1]) ? "power" : action === "hit" && age < SEC.hit ? "hit" : "sing";
  return want === "joy" || have.includes(want + s) ? want + s : "sing" + s;
};
