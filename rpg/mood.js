// 歌の景色をえらぶ: 札（cards.js・colors.js）→ 曲名のことば → 手がかりの札 → 歌の色、の順に見る。ここから送るものはない
import { JPOP } from "./jpop.js";
import { colorOf } from "./colors.js";
// 先に書いたものが勝つ（「夏の終わりの雨」なら雨）
const WORDS = [
  ["rainbow", /虹|にじ|ニジ|レインボー|rainbow/i],
  ["shower", /雨|あめふり|レイニ|レイン|傘|梅雨|雫|しずく|\brain/i],
  ["snow", /雪|ゆきのは|スノ|クリスマス|ジングルベル|サンタ|冬|つらら|白日|snow|christmas|xmas|winter/i],
  ["hanabi", /花火|祭|夏|サマー|ひまわり|向日葵|summer|fireworks/i],
  ["petal", /桜|さくら(?!んぼ)|サクラ|チェリー|卒業|花|春|cherry|spring|blossom/i],
  ["leaf", /紅葉|もみじ|楓|枯葉|枯れ葉|秋|どんぐり|autumn/i],
  ["bubble", /シャボン|泡|水の底|お風呂|湯|ソーダ|サイダー|bubble/i],
  ["sea", /海|波|渚|なぎさ|浜|港|岸壁|船|人魚|くじら|クジラ|魚|珊瑚|島|ocean|\bsea\b|beach|marine/i],
  ["moon", /月|ムーン|うさぎ|荒城|moon/i],
  ["star", /星|スター|銀河|宇宙|彗星|天体|流星|オリオン|ベテルギウス|プラネタリウム|ロケット|きらきら|star|galaxy|silent night/i],
  ["firefly", /蛍|ほたる|ホタル|灯|ともしび|firefly/i],
  ["sun", /夕|赤とんぼ|茜|オレンジ|黄昏|夜明け|よあけ|朝|太陽|ひかり|光|日だまり|七つの子|sun|morning|dawn/i],
  ["ember", /炎|火|紅蓮|焔|燃|ロック|fire|flame|burn/i],
  ["wind", /風|空|翼|鳥|飛|青|旅|道|走|駆|wind|sky|fly|blue|runner|train/i],
  ["star", /夜|ナイト|真夜中|night/i],
];
const TAG = { 雨: "shower", 夜: "star", 別れ: "petal", 帰り道: "sun", 思い出: "firefly", ひとり: "moon", 走る: "wind", 元気: "wind", お風呂: "bubble", いっしょに: "hanabi", 大事: "firefly" };
const HUE = { fire: "ember", wind: "wind", water: "firefly" };
export function moodOf(song) {
  if (!song?.title) return null;
  const card = song.mood && SCENERY[song.mood] ? song.mood : song.notes || song.kind === "bar" ? null : colorOf(song.title, song.by)?.mood;
  if (card) return card;
  const hit = WORDS.find(([, re]) => re.test(song.title));
  if (hit) return hit[0];
  const tags = song.tags ? song.tags.split(" ") : JPOP.find((h) => h.title === song.title && (!song.by || h.artist === song.by))?.tags;
  return TAG[tags?.[0]] || HUE[song.hue] || null;
}
// 景色の呼び名（せりふと、AIへの説明に使う）
export const SCENERY = { petal: "桜", leaf: "落ち葉", snow: "雪", wind: "風", ember: "火の粉", firefly: "蛍", bubble: "泡", star: "星空", moon: "月", sun: "夕焼け", rainbow: "虹", sea: "海", shower: "雨", hanabi: "花火" };
