// 歌を思い出す手がかり。曲名と歌手名だけを持つ（音・歌詞・旋律は入れない）。人気の順番ではない
import { hits } from "../hits.js";
const LIST = `雨 別れ|Lemon|米津玄師
雨 別れ|レイニー ブルー|徳永英明
雨 大事|はじまりはいつも雨|ASKA
雨 別れ|硝子の少年|KinKi Kids
雨 夜|RAIN|SEKAI NO OWARI
雨 帰り道|Rain|秦基博
雨 元気|雨のち晴レルヤ|ゆず
雨 別れ|最後の雨|中西保志
雨 ひとり|みずいろの雨|八神純子
雨 夜|長崎は今日も雨だった|内山田洋とクール・ファイブ
雨 大事|たしかなこと|小田和正
雨 夜|雨とカプチーノ|ヨルシカ
雨 ひとり|雨|森高千里
夜 走る|夜に駆ける|YOASOBI
夜 思い出|夜空ノムコウ|SMAP
夜 走る 雨|天体観測|BUMP OF CHICKEN
夜 いっしょに|見上げてごらん夜の星を|坂本九
夜 ひとり|三日月|絢香
夜 思い出|打上花火|DAOKO × 米津玄師
夜|真夏の夜の夢|松任谷由実
夜|今夜月の見える丘に|B'z
夜 走る|15の夜|尾崎豊
夜 走る|Get Wild|TM NETWORK
夜 ひとり|秒針を噛む|ずっと真夜中でいいのに。
夜 思い出|プラネタリウム|大塚愛
夜 大事|ベテルギウス|優里
夜 帰り道 ひとり|上を向いて歩こう|坂本九
帰り道 夜|中央フリーウェイ|荒井由実
帰り道 いっしょに|恋|星野源
帰り道|歩いて帰ろう|斉藤和義
帰り道 走る いっしょに|夏色|ゆず
帰り道 思い出 いっしょに|ロビンソン|スピッツ
帰り道 思い出|チェリー|スピッツ
帰り道 別れ|駅|竹内まりや
帰り道 思い出|若者のすべて|フジファブリック
帰り道 ひとり|茜色の夕日|フジファブリック
帰り道 別れ 大事|贈る言葉|海援隊
帰り道|カントリー・ロード|本名陽子
帰り道 元気 いっしょに|さんぽ|井上あずみ
帰り道 思い出|卒業写真|荒井由実
別れ 思い出|さくら(独唱)|森山直太朗
別れ 思い出|桜|コブクロ
別れ 思い出|なごり雪|イルカ
別れ 大事|奏(かなで)|スキマスイッチ
別れ いっしょに|YELL|いきものがかり
別れ ひとり|ドライフラワー|優里
別れ|Pretender|Official髭男dism
別れ お風呂|First Love|宇多田ヒカル
別れ ひとり|もう恋なんてしない|槇原敬之
別れ|楓|スピッツ
別れ ひとり|津軽海峡・冬景色|石川さゆり
別れ 大事|炎|LiSA
別れ 大事|花束を君に|宇多田ヒカル
別れ ひとり|猫|DISH//
思い出 別れ いっしょに|secret base 〜君がくれたもの〜|ZONE
思い出 お風呂|少年時代|井上陽水
思い出 別れ|涙そうそう|夏川りみ
思い出|マリーゴールド|あいみょん
思い出 元気|青と夏|Mrs. GREEN APPLE
思い出 いっしょに|3月9日|レミオロメン
思い出 大事|空も飛べるはず|スピッツ
思い出|夏祭り|Whiteberry
思い出 いっしょに|未来予想図Ⅱ|DREAMS COME TRUE
思い出 お風呂|真夏の果実|サザンオールスターズ
思い出 別れ 元気|時代|中島みゆき
思い出|夏の終わり|森山直太朗
思い出 いっしょに|ふるさと|嵐
いっしょに 大事|小さな恋のうた|MONGOL800
いっしょに 大事|キセキ|GReeeeN
いっしょに 元気|RPG|SEKAI NO OWARI
いっしょに 大事|ひまわりの約束|秦基博
いっしょに 大事|糸|中島みゆき
いっしょに 大事|世界に一つだけの花|SMAP
いっしょに 元気|恋するフォーチュンクッキー|AKB48
いっしょに 大事|愛をこめて花束を|Superfly
いっしょに 元気|さくらんぼ|大塚愛
いっしょに 大事|Best Friend|Kiroro
いっしょに 元気|学園天国|フィンガー5
いっしょに 元気|おどるポンポコリン|B.B.クィーンズ
いっしょに 元気|パプリカ|Foorin
元気|怪獣の花唄|Vaundy
元気|新時代|Ado
元気|Mela!|緑黄色社会
元気|アイドル|YOASOBI
元気|残酷な天使のテーゼ|高橋洋子
元気 大事|どんなときも。|槇原敬之
元気|シュガーソングとビターステップ|UNISON SQUARE GARDEN
元気|LOVEマシーン|モーニング娘。
元気|気分上々↑↑|mihimaru GT
元気 いっしょに|Love so sweet|嵐
元気 走る|できっこないを やらなくちゃ|サンボマスター
走る 元気|負けないで|ZARD
走る 元気|全力少年|スキマスイッチ
走る 元気|TRAIN-TRAIN|THE BLUE HEARTS
走る 元気|前前前世|RADWIMPS
走る 元気|銀河鉄道999|ゴダイゴ
走る 大事|栄光の架橋|ゆず
走る 元気|Runner|爆風スランプ
走る 帰り道|風になる|つじあやの
走る 元気|それが大事|大事MANブラザーズバンド
お風呂 いっしょに|いい湯だな|ザ・ドリフターズ
お風呂 思い出|神田川|かぐや姫
お風呂 ひとり|裸の心|あいみょん
お風呂 大事|ハナミズキ|一青窈
お風呂|I LOVE YOU|尾崎豊
お風呂|雪の華|中島美嘉
お風呂 大事|瑠璃色の地球|松田聖子
お風呂|満ちてゆく|藤井 風
お風呂 ひとり|海の声|浦島太郎(桐谷健太)
お風呂|異邦人|久保田早紀
お風呂 大事|愛燦燦|美空ひばり
ひとり|アイネクライネ|米津玄師
ひとり|白日|King Gnu
ひとり|アゲハ蝶|ポルノグラフィティ
ひとり|粉雪|レミオロメン
ひとり|クリスマス・イブ|山下達郎
ひとり 大事|手紙 〜拝啓 十五の君へ〜|アンジェラ・アキ
ひとり|君はロックを聴かない|あいみょん
ひとり|丸の内サディスティック|椎名林檎
ひとり 元気|ファイト！|中島みゆき
ひとり|幾億光年|Omoinotake
大事 いっしょに|ありがとう|いきものがかり
大事 いっしょに|愛唄|GReeeeN
大事|未来へ|Kiroro
大事|川の流れのように|美空ひばり
大事|しるし|Mr.Children
大事|Everything|MISIA
大事|守ってあげたい|松任谷由実
大事 いっしょに|乾杯|長渕剛
大事|僕のこと|Mrs. GREEN APPLE`.split("\n").map((row) => { const [tags, title, artist] = row.split("|"); return { tags: tags.split(" "), title, artist }; });

const plain = (x) => x.normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[\s・.、。,!?'’()〜~-]/g, "");
export const JPOP = LIST;
// お題に合う歌。見るたびに並びが変わる（tags がなければ全部から）
export function hintsFor(tags, random = Math.random) {
  const l = LIST.filter((s) => !tags || s.tags.some((t) => tags.includes(t)));
  for (let i = l.length - 1; i > 0; i--) { const k = Math.floor(random() * (i + 1)); [l[i], l[k]] = [l[k], l[i]]; }
  return l;
}
// 書きかけの文字から思い出す。曲名の頭が合うものを先に出す
const ALL = [...LIST, ...hits].map((s) => ({ title: s.title, artist: s.artist, t: plain(s.title), a: plain(s.artist) })).filter((s, i, l) => l.findIndex((x) => x.t === s.t && x.a === s.a) === i);
export function recall(text, max = 4) {
  const words = text.trim().split(/\s+/).map(plain).filter(Boolean);
  if (!words.length) return [];
  const at = (s) => (s.t.startsWith(words[0]) ? 0 : s.t.includes(words[0]) ? 1 : 2);
  return ALL.filter((s) => words.every((w) => s.t.includes(w) || s.a.includes(w))).sort((x, y) => at(x) - at(y)).slice(0, max);
}
