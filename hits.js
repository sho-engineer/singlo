// Search metadata only. No third-party recordings, artwork or lyrics.
const lists = {
  "J-POP": `米津玄師|Lemon|KICK BACK|アイネクライネ|感電|さよーならまたいつか！|ピースサイン|馬と鹿|LOSER|IRIS OUT
YOASOBI|アイドル|夜に駆ける|群青|怪物|祝福|勇者|ハルジオン|あの夢をなぞって
Mrs. GREEN APPLE|青と夏|ライラック|ダンスホール|ケセラセラ|点描の唄|僕のこと|Soranji|インフェルノ|ダーリン
あいみょん|マリーゴールド|裸の心|君はロックを聴かない|愛を伝えたいだとか|ハルノヒ|桜が降る夜は
Official髭男dism|Pretender|Subtitle|I LOVE...|宿命|ミックスナッツ|115万キロのフィルム
Vaundy|怪獣の花唄|踊り子|不可幸力|東京フラッシュ|タイムパラドックス
Ado|新時代|唱|うっせぇわ|踊|私は最強|逆光|ギラギラ
King Gnu|白日|一途|逆夢|飛行艇|SPECIALZ
藤井 風|きらり|花|死ぬのがいいわ|何なんw|満ちてゆく
優里|ドライフラワー|ベテルギウス|シャッター|ビリミリオン
back number|水平線|クリスマスソング|高嶺の花子さん|花束|ヒロイン|ハッピーエンド
星野源|恋|SUN|アイデア|不思議|喜劇
LiSA|紅蓮華|炎|残酷な夜に輝け|シルシ
Creepy Nuts|Bling-Bang-Bang-Born|オトノケ|のびしろ
幾田りら|スパークル|Answer
Omoinotake|幾億光年
tuki.|晩餐歌
緑黄色社会|Mela!|花になって|サマータイムシンデレラ
Saucy Dog|シンデレラボーイ|いつか
マカロニえんぴつ|なんでもないよ、|恋人ごっこ
Da-iCE|スターマイン|CITRUS
BUMP OF CHICKEN|天体観測|カルマ|クロノスタシス
RADWIMPS|前前前世|なんでもないや|スパークル|愛にできることはまだあるかい
ONE OK ROCK|Wherever you are|完全感覚Dreamer|The Beginning`,
  "平成・昭和": `宇多田ヒカル|First Love|Automatic|花束を君に|Flavor Of Life|光
スピッツ|チェリー|ロビンソン|空も飛べるはず|楓|春の歌
Mr.Children|HANABI|Tomorrow never knows|しるし|名もなき詩|抱きしめたい|終わりなき旅
DREAMS COME TRUE|未来予想図Ⅱ|大阪LOVER|何度でも|LOVE LOVE LOVE
サザンオールスターズ|真夏の果実|TSUNAMI|いとしのエリー|涙のキッス
中島みゆき|糸|地上の星|時代|ファイト！
松田聖子|赤いスイートピー|青い珊瑚礁|瑠璃色の地球
尾崎豊|I LOVE YOU|卒業|15の夜
中森明菜|DESIRE -情熱-|飾りじゃないのよ涙は|少女A
B'z|ultra soul|いつかのメリークリスマス|愛のままにわがままに 僕は君だけを傷つけない
安室奈美恵|CAN YOU CELEBRATE?|Hero|Get Myself Back
浜崎あゆみ|M|SEASONS|HANABI|Voyage
MISIA|Everything|アイノカタチ|逢いたくていま
SMAP|世界に一つだけの花|夜空ノムコウ|らいおんハート
嵐|Love so sweet|One Love|Happiness|A・RA・SHI
レミオロメン|粉雪|3月9日
一青窈|ハナミズキ
高橋洋子|残酷な天使のテーゼ|魂のルフラン
松任谷由実|春よ、来い|真夏の夜の夢|恋人がサンタクロース
山下達郎|クリスマス・イブ|RIDE ON TIME
竹内まりや|プラスティック・ラブ|駅
坂本九|上を向いて歩こう|見上げてごらん夜の星を
美空ひばり|川の流れのように|愛燦燦
石川さゆり|津軽海峡・冬景色|天城越え
テレサ・テン|時の流れに身をまかせ|つぐない|愛人
小田和正|ラブ・ストーリーは突然に|たしかなこと
ポルノグラフィティ|アゲハ蝶|サウダージ|メリッサ
ORANGE RANGE|花|イケナイ太陽|上海ハニー
MONGOL800|小さな恋のうた|あなたに`,
  洋楽: `Ed Sheeran|Shape of You|Perfect|Thinking Out Loud|Photograph|Bad Habits
Taylor Swift|Love Story|Shake It Off|Cruel Summer|Blank Space|Anti-Hero
Bruno Mars|Just the Way You Are|Marry You|When I Was Your Man|Talking to the Moon
Adele|Hello|Rolling in the Deep|Someone Like You|Easy on Me
Queen|Bohemian Rhapsody|We Will Rock You|Don't Stop Me Now|We Are the Champions
The Beatles|Yesterday|Let It Be|Hey Jude|Here Comes the Sun
Céline Dion|My Heart Will Go On|The Power of Love
Whitney Houston|I Will Always Love You|I Wanna Dance with Somebody
Michael Jackson|Billie Jean|Beat It|Thriller
Lady Gaga|Poker Face|Bad Romance|Always Remember Us This Way
Billie Eilish|Birds of a Feather|bad guy|What Was I Made For?
Coldplay|Yellow|Viva la Vida|Fix You|A Sky Full of Stars
ABBA|Dancing Queen|Mamma Mia|The Winner Takes It All
Oasis|Wonderwall|Don't Look Back in Anger
John Denver|Take Me Home, Country Roads
Carpenters|Top of the World|Yesterday Once More|Close to You`,
  "K-POP": `BTS|Dynamite|Butter|Spring Day|Permission to Dance|Boy With Luv
BLACKPINK|How You Like That|Kill This Love|DDU-DU DDU-DU|Pink Venom
TWICE|TT|What is Love?|Feel Special|The Feels|YES or YES
NewJeans|Ditto|OMG|Hype Boy|Super Shy
ROSÉ & Bruno Mars|APT.
aespa|Supernova|Drama|Next Level
IVE|LOVE DIVE|I AM|After LIKE
LE SSERAFIM|ANTIFRAGILE|Perfect Night|EASY
Jung Kook|Seven|Standing Next to You`,
  東南アジア: `Ben&Ben|Kathang Isip|Araw-Araw|Leaves
BINI|Pantropiko|Salamin, Salamin
Eraserheads|Ang Huling El Bimbo|With a Smile
SB19|MAPA|Gento
Moira Dela Torre|Paubaya|Tagpuan
Sarah Geronimo|Tala|Kilometro
Siti Nurhaliza|Cindai|Bukan Cinta Biasa
Yuna|Terukir Di Bintang|Dan Sebenarnya
Search|Isabella
Rossa|Hati Yang Kau Sakiti|Tegar
Tulus|Hati-Hati di Jalan|Monokrom
Raisa|Kali Kedua|Serba Salah
Dewa 19|Kangen|Pupus
Mahalini|Sisa Rasa|Melawan Restu`,
};
export const genres = Object.keys(lists);
const normalize = (text) =>
  text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96))
    .replace(/[\s.・]/g, "");
export const hits = Object.entries(lists).flatMap(([genre, text]) => {
  const groups = text.split("\n").map((row) => row.split("|"));
  return Array.from(
    { length: Math.max(...groups.map((a) => a.length)) - 1 },
    (_, i) =>
      groups
        .filter((a) => a[i + 1])
        .map(([artist, ...titles]) => {
          const title = titles[i];
          return {
            genre,
            title,
            artist,
            term: artist + " " + title,
            index: normalize(artist + " " + title + " " + genre),
          };
        }),
  ).flat();
});
export function matching(query, genre) {
  const words = query.trim().split(/\s+/).map(normalize);
  return hits.filter(
    (h) =>
      (!genre || h.genre === genre) && words.every((w) => h.index.includes(w)),
  );
}
