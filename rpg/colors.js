// 歌の色と景色。だれが選んでも同じになるように、曲名と歌手名から先に決めてある（歌詞・音・旋律は持たない）
// 1行 = 歌手|曲名 色景色|曲名 色景色…
const HUE = { 燃: "fire", 弾: "wind", 泣: "water" };
const MOOD = { 桜: "petal", 葉: "leaf", 雪: "snow", 風: "wind", 火: "ember", 蛍: "firefly", 泡: "bubble", 星: "star", 月: "moon", 夕: "sun", 虹: "rainbow", 海: "sea", 雨: "shower", 花: "hanabi" }; // 花 = 花火
const TABLE = `米津玄師|Lemon 泣雨|アイネクライネ 泣月|KICK BACK 燃火|感電 弾星|さよーならまたいつか！ 弾風|ピースサイン 燃風|馬と鹿 燃火|LOSER 燃風|IRIS OUT 燃火
徳永英明|レイニー ブルー 泣雨
ASKA|はじまりはいつも雨 泣雨
KinKi Kids|硝子の少年 泣雨
SEKAI NO OWARI|RAIN 弾虹|RPG 弾花
秦基博|Rain 泣雨|ひまわりの約束 泣夕
ゆず|雨のち晴レルヤ 弾虹|夏色 弾夕|栄光の架橋 燃虹
中西保志|最後の雨 泣雨
八神純子|みずいろの雨 燃雨
内山田洋とクール・ファイブ|長崎は今日も雨だった 泣雨
小田和正|たしかなこと 泣夕|ラブ・ストーリーは突然に 弾風
ヨルシカ|雨とカプチーノ 泣雨
森高千里|雨 泣雨
YOASOBI|夜に駆ける 弾星|アイドル 燃星|群青 燃海|怪物 燃月|祝福 燃星|勇者 燃風|ハルジオン 弾桜|あの夢をなぞって 弾花
SMAP|夜空ノムコウ 泣星|世界に一つだけの花 弾桜|らいおんハート 泣月
BUMP OF CHICKEN|天体観測 燃星|カルマ 燃火|クロノスタシス 泣星
坂本九|見上げてごらん夜の星を 泣星|上を向いて歩こう 弾星
絢香|三日月 泣月
DAOKO × 米津玄師|打上花火 泣花
松任谷由実|真夏の夜の夢 燃花|守ってあげたい 弾虹|春よ、来い 泣桜|恋人がサンタクロース 弾雪
B'z|今夜月の見える丘に 泣月|ultra soul 燃海|いつかのメリークリスマス 泣雪|愛のままにわがままに 僕は君だけを傷つけない 燃火
尾崎豊|15の夜 燃星|I LOVE YOU 泣月|卒業 燃夕
TM NETWORK|Get Wild 燃星
ずっと真夜中でいいのに。|秒針を噛む 燃月
大塚愛|プラネタリウム 泣星|さくらんぼ 弾花
優里|ベテルギウス 泣星|ドライフラワー 泣葉|シャッター 泣夕|ビリミリオン 燃虹
荒井由実|中央フリーウェイ 弾夕|卒業写真 泣桜
星野源|恋 弾花|SUN 弾夕|アイデア 弾虹|不思議 泣星|喜劇 弾夕
斉藤和義|歩いて帰ろう 弾夕
スピッツ|ロビンソン 泣風|チェリー 弾桜|楓 泣葉|空も飛べるはず 弾風|春の歌 燃桜
竹内まりや|駅 泣雨|プラスティック・ラブ 弾星
フジファブリック|若者のすべて 泣花|茜色の夕日 泣夕
海援隊|贈る言葉 泣夕
本名陽子|カントリー・ロード 弾風
井上あずみ|さんぽ 弾風
森山直太朗|さくら(独唱) 泣桜|夏の終わり 泣蛍
コブクロ|桜 泣桜
イルカ|なごり雪 泣雪
スキマスイッチ|奏(かなで) 泣風|全力少年 弾風
いきものがかり|YELL 泣風|ありがとう 泣夕
Official髭男dism|Pretender 泣月|Subtitle 泣雪|I LOVE... 泣蛍|宿命 燃風|ミックスナッツ 弾火|115万キロのフィルム 泣虹
宇多田ヒカル|First Love 泣月|花束を君に 泣桜|Automatic 弾星|Flavor Of Life 泣桜|光 弾夕
槇原敬之|もう恋なんてしない 泣葉|どんなときも。 燃風
石川さゆり|津軽海峡・冬景色 泣雪|天城越え 燃火
LiSA|炎 泣火|紅蓮華 燃火|残酷な夜に輝け 燃月|シルシ 泣星
DISH//|猫 泣夕
ZONE|secret base 〜君がくれたもの〜 泣花
井上陽水|少年時代 泣蛍
夏川りみ|涙そうそう 泣海
あいみょん|マリーゴールド 弾夕|裸の心 泣月|君はロックを聴かない 燃夕|愛を伝えたいだとか 弾月|ハルノヒ 弾桜|桜が降る夜は 泣桜
Mrs. GREEN APPLE|青と夏 弾花|僕のこと 燃虹|ライラック 弾桜|ダンスホール 弾星|ケセラセラ 弾虹|点描の唄 泣蛍|Soranji 泣星|インフェルノ 燃火|ダーリン 泣夕
レミオロメン|3月9日 泣桜|粉雪 燃雪
Whiteberry|夏祭り 弾花
DREAMS COME TRUE|未来予想図Ⅱ 泣星|大阪LOVER 弾夕|何度でも 燃夕|LOVE LOVE LOVE 泣虹
サザンオールスターズ|真夏の果実 泣海|TSUNAMI 泣海|いとしのエリー 泣月|涙のキッス 泣夕
中島みゆき|時代 泣風|糸 泣蛍|ファイト！ 燃風|地上の星 燃星
嵐|ふるさと 泣夕|Love so sweet 弾虹|One Love 弾桜|Happiness 弾風|A・RA・SHI 燃風
MONGOL800|小さな恋のうた 弾海|あなたに 弾夕
GReeeeN|キセキ 弾虹|愛唄 泣夕
AKB48|恋するフォーチュンクッキー 弾虹
Superfly|愛をこめて花束を 燃桜
Kiroro|Best Friend 泣虹|未来へ 泣風
フィンガー5|学園天国 弾花
B.B.クィーンズ|おどるポンポコリン 弾花
Foorin|パプリカ 弾花
Vaundy|怪獣の花唄 燃花|踊り子 弾月|不可幸力 弾泡|東京フラッシュ 弾星|タイムパラドックス 弾虹
Ado|新時代 燃虹|唱 燃火|うっせぇわ 燃火|踊 燃花|私は最強 燃風|逆光 燃火|ギラギラ 燃星
緑黄色社会|Mela! 燃虹|花になって 燃桜|サマータイムシンデレラ 弾海
高橋洋子|残酷な天使のテーゼ 燃風|魂のルフラン 燃星
UNISON SQUARE GARDEN|シュガーソングとビターステップ 弾星
モーニング娘。|LOVEマシーン 弾花
mihimaru GT|気分上々↑↑ 弾風
サンボマスター|できっこないを やらなくちゃ 燃風
ZARD|負けないで 燃風
THE BLUE HEARTS|TRAIN-TRAIN 燃風
RADWIMPS|前前前世 弾星|なんでもないや 泣夕|スパークル 泣星|愛にできることはまだあるかい 泣雨
ゴダイゴ|銀河鉄道999 弾星
爆風スランプ|Runner 燃風
つじあやの|風になる 弾風
大事MANブラザーズバンド|それが大事 燃虹
ザ・ドリフターズ|いい湯だな 弾泡
かぐや姫|神田川 泣月
一青窈|ハナミズキ 泣桜
中島美嘉|雪の華 泣雪
松田聖子|瑠璃色の地球 泣海|赤いスイートピー 弾桜|青い珊瑚礁 弾海
藤井 風|満ちてゆく 泣月|きらり 弾風|花 弾桜|死ぬのがいいわ 燃月|何なんw 弾泡
浦島太郎(桐谷健太)|海の声 泣海
久保田早紀|異邦人 泣風
美空ひばり|愛燦燦 泣夕|川の流れのように 泣蛍
King Gnu|白日 泣雪|一途 燃火|逆夢 泣月|飛行艇 燃風|SPECIALZ 燃月
ポルノグラフィティ|アゲハ蝶 燃花|サウダージ 燃夕|メリッサ 燃風
山下達郎|クリスマス・イブ 泣雪|RIDE ON TIME 弾海
アンジェラ・アキ|手紙 〜拝啓 十五の君へ〜 泣桜
椎名林檎|丸の内サディスティック 弾月
Omoinotake|幾億光年 泣星
Mr.Children|しるし 泣蛍|HANABI 燃花|Tomorrow never knows 燃海|名もなき詩 燃風|抱きしめたい 泣雪|終わりなき旅 燃虹
MISIA|Everything 泣星|アイノカタチ 泣虹|逢いたくていま 泣夕
長渕剛|乾杯 燃桜
back number|水平線 泣海|クリスマスソング 泣雪|高嶺の花子さん 弾花|花束 泣桜|ヒロイン 泣雪|ハッピーエンド 泣月
Creepy Nuts|Bling-Bang-Bang-Born 弾火|オトノケ 燃月|のびしろ 弾夕
幾田りら|スパークル 弾泡|Answer 弾風
tuki.|晩餐歌 泣月
Saucy Dog|シンデレラボーイ 泣月|いつか 泣夕
マカロニえんぴつ|なんでもないよ、 泣夕|恋人ごっこ 泣星
Da-iCE|スターマイン 弾花|CITRUS 燃火
ONE OK ROCK|Wherever you are 泣星|完全感覚Dreamer 燃火|The Beginning 燃火
中森明菜|DESIRE -情熱- 燃火|飾りじゃないのよ涙は 燃月|少女A 燃月
安室奈美恵|CAN YOU CELEBRATE? 泣蛍|Hero 燃虹|Get Myself Back 弾風
浜崎あゆみ|M 燃雪|SEASONS 泣葉|HANABI 泣花|Voyage 泣海
テレサ・テン|時の流れに身をまかせ 泣蛍|つぐない 泣夕|愛人 泣月
ORANGE RANGE|花 泣桜|イケナイ太陽 弾夕|上海ハニー 弾海
Ed Sheeran|Shape of You 弾月|Perfect 泣星|Thinking Out Loud 泣蛍|Photograph 泣葉|Bad Habits 燃月
Taylor Swift|Love Story 弾夕|Shake It Off 弾風|Cruel Summer 弾海|Blank Space 弾星|Anti-Hero 弾月
Bruno Mars|Just the Way You Are 弾夕|Marry You 弾花|When I Was Your Man 泣月|Talking to the Moon 泣月
Adele|Hello 泣雨|Rolling in the Deep 燃火|Someone Like You 泣葉|Easy on Me 泣風
Queen|Bohemian Rhapsody 燃風|We Will Rock You 燃火|Don't Stop Me Now 弾星|We Are the Champions 燃花
The Beatles|Yesterday 泣葉|Let It Be 泣夕|Hey Jude 弾虹|Here Comes the Sun 弾夕
Céline Dion|My Heart Will Go On 泣海|The Power of Love 燃星
Whitney Houston|I Will Always Love You 泣月|I Wanna Dance with Somebody 弾花
Michael Jackson|Billie Jean 燃月|Beat It 燃火|Thriller 弾月
Lady Gaga|Poker Face 弾星|Bad Romance 燃月|Always Remember Us This Way 泣夕
Billie Eilish|Birds of a Feather 弾風|bad guy 弾月|What Was I Made For? 泣泡
Coldplay|Yellow 泣星|Viva la Vida 燃海|Fix You 泣蛍|A Sky Full of Stars 弾星
ABBA|Dancing Queen 弾星|Mamma Mia 弾海|The Winner Takes It All 泣夕
Oasis|Wonderwall 泣雨|Don't Look Back in Anger 燃夕
John Denver|Take Me Home, Country Roads 弾風
Carpenters|Top of the World 弾風|Yesterday Once More 泣夕|Close to You 泣星
BTS|Dynamite 弾星|Butter 弾泡|Spring Day 泣桜|Permission to Dance 弾風|Boy With Luv 弾桜
BLACKPINK|How You Like That 燃火|Kill This Love 燃火|DDU-DU DDU-DU 燃火|Pink Venom 燃月
TWICE|TT 弾泡|What is Love? 弾虹|Feel Special 弾星|The Feels 弾花|YES or YES 弾虹
NewJeans|Ditto 泣雪|OMG 弾泡|Hype Boy 弾風|Super Shy 弾泡
ROSÉ & Bruno Mars|APT. 弾花
aespa|Supernova 燃星|Drama 燃火|Next Level 燃風
IVE|LOVE DIVE 燃海|I AM 燃風|After LIKE 弾花
LE SSERAFIM|ANTIFRAGILE 燃月|Perfect Night 弾星|EASY 燃夕
Jung Kook|Seven 弾星|Standing Next to You 燃星
Ben&Ben|Kathang Isip 泣月|Araw-Araw 弾夕|Leaves 泣葉
BINI|Pantropiko 弾海|Salamin, Salamin 弾泡
Eraserheads|Ang Huling El Bimbo 泣夕|With a Smile 泣虹
SB19|MAPA 泣夕|Gento 燃火
Moira Dela Torre|Paubaya 泣雨|Tagpuan 泣蛍
Sarah Geronimo|Tala 弾星|Kilometro 弾風
Siti Nurhaliza|Cindai 弾花|Bukan Cinta Biasa 泣蛍
Yuna|Terukir Di Bintang 弾星|Dan Sebenarnya 泣雨
Search|Isabella 燃月
Rossa|Hati Yang Kau Sakiti 泣雨|Tegar 泣風
Tulus|Hati-Hati di Jalan 泣夕|Monokrom 泣葉
Raisa|Kali Kedua 泣星|Serba Salah 泣雨
Dewa 19|Kangen 泣月|Pupus 泣葉
Mahalini|Sisa Rasa 泣雨|Melawan Restu 泣風`;
// 書きかたのちがい（全角と半角、かなとカナ、空白や記号）を、同じ歌としてそろえる。一覧にない歌の番号（songcard.js）にも使う
export const plain = (x) => String(x).normalize("NFKC").toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[\s・.、。,!?'"’“”「」『』()〜~_-]/g, "");
export const keyOf = (title, by) => plain(title) + "|" + plain(by || "");
const FULL = new Map(), ONLY = new Map();
for (const row of TABLE.split("\n")) {
  const [by, ...list] = row.split("|");
  for (const x of list) {
    const title = x.slice(0, -3), card = { hue: HUE[x.at(-2)], mood: MOOD[x.at(-1)] };
    FULL.set(keyOf(title, by), card);
    for (const k of [plain(title), plain(title + by), plain(by + title)]) ONLY.set(k, ONLY.has(k) && k === plain(title) ? null : card);
  }
}
// 歌手がちがう同じ題は、別の歌。歌手を書いていないときは、その題の歌がひとつだけなら分かる
export const colorOf = (title, by) => (by ? FULL.get(keyOf(title, by)) : ONLY.get(plain(title))) || null;
export const listed = () => FULL.size;
