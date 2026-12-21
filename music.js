const rows = [
  [
    "夕焼けシグナル",
    "結月アオイ",
    "J-POP",
    112,
    "02425432",
    "赤い雲が流れてく/駅のベルに急かされて/言えないまま握ってた/小さな夢を開くよ/風がページをめくる/君の名前を呼ぶよ/夕焼けシグナル 光れ/明日へ走る僕ら/遠回りした季節も/この歌に変えてゆこう",
  ],
  [
    "Blue Horizon",
    "Kai River",
    "Pop",
    122,
    "42023456",
    "Leave your shoes along the shore/Feel the ocean through the floor/Take a breath and count to four/We can open any door/Every cloud is on the run/Turn your face into the sun/Blue horizon carry me/Over waves and out to sea/Every mile a melody/Blue horizon set me free",
  ],
  [
    "月のしずく",
    "mio",
    "Ballad",
    78,
    "43210231",
    "眠る湖に/ひとり舟を出す/夜の静けさに/耳をすませたら/遠く離れても/ここで会えるから/月のしずくを集めて/君の窓辺に届けよう/涙のあとにやさしく/朝が来るように",
  ],
  [
    "Sunset Drive",
    "NEON CLUB",
    "Dance",
    128,
    "00243542",
    "Radio is turning gold/Windows down the air is cold/Take the exit past the fair/Let the colors fill your hair/Watch the daylight fade away/We can make the summer stay/Sunset drive into the night/Chase the last electric light/Leave the city far behind/Keep this moment yours and mine",
  ],
  [
    "春風レター",
    "花音",
    "Acoustic",
    96,
    "21023421",
    "古い手帳のすみ/君の文字が咲く/坂道の向こう/あの日の踏切/忘れていた声/もう一度聞かせて/春風にのせて/手紙を書いたよ/桜の雨の中/また会えるかな",
  ],
  [
    "Break the Sky",
    "RAY//OUT",
    "Rock",
    144,
    "02444654",
    "We were sparks under stone/We were never alone/With a beat in our hands/We can wake up the land/Let the drums roll again/Like a storm in the rain/Break the sky let it ring/Find your fire when you sing/Every wall turns to dust/There is thunder in us",
  ],
  [
    "森のこだま",
    "Lumi",
    "Training",
    88,
    "01234321",
    "朝の森を歩こう/木々の歌を探そう/緑の葉が揺れる/小鳥たちが踊る/深く息を吸って/やさしく響かせて/ラララ 森のこだま/ラララ 空の向こう/ラララ 君の声が/光になってゆく",
  ],
  [
    "Midnight Echo",
    "Luna & Ren",
    "Duet",
    108,
    "53102342",
    "I can hear you in the rain/I can see you on the train/Are you waiting by the light/I will meet you there tonight/When the streets are turning blue/All I hear is you and you/Midnight echo call me home/We will never sing alone/Two reflections on the road/One more chorus till we glow",
  ],
];
export const songs = rows.map(
  ([title, artist, genre, bpm, pattern, words], id) => {
    let lines = words.split("/"),
      lang = /^[A-Z]/.test(title) ? "English" : "日本語",
      notes = [],
      base = [60, 57, 59, 60, 62, 55, 60, 58][id];
    lines.forEach((l, i) => {
      let motif =
        i === 9
          ? "43212000"
          : i >= 6
            ? "65453542"
            : i >= 4
              ? "23435456"
              : pattern;
      let t = 4 + i * 8;
      [1, 0.5, 0.5, 1, 1, 1, 1, 2].forEach((len, j) => {
        let d = +motif[j] + (i % 2 && i < 9 ? 1 : 0);
        notes.push({ t, len, p: base + [0, 2, 4, 5, 7, 9, 11, 12][d], i });
        t += len;
      });
    });
    return {
      id,
      title,
      artist,
      genre,
      bpm,
      lang,
      base,
      notes,
      lines,
      end: 88,
      license: "Original",
      cover: id + ".webp",
    };
  },
);
export class MusicProvider {
  allowed() {
    return false;
  }
  search() {
    return [];
  }
  get() {
    throw Error("No contract");
  }
}
export class LocalMusicProvider extends MusicProvider {
  get(id) {
    return songs[id];
  }
  search(q) {
    if (["J-POP", "Pop"].includes(q.trim()))
      return songs.filter((s) => s.genre === q.trim());
    return songs.filter((s) =>
      [s.title, s.artist, s.genre, s.aliases, s.lang, s.bpm]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
    );
  }
  allowed(id, use) {
    return (
      !!songs[id] &&
      [
        "play",
        "score",
        "lyrics",
        "key",
        "tempo",
        "record",
        "edit",
        "offline",
        "coach",
      ].includes(use)
    );
  }
}

// Traditional/public-domain melodies. One token per beat. "-" sustains.
// Pitch letters below middle C are lowercase. Chords change every two beats.
function classic(
  title,
  artist,
  aliases,
  bpm,
  cover,
  lines,
  patterns,
  chords,
  base = 60,
) {
  const keys = {
    l: 55,
    a: 57,
    b: 59,
    c: 60,
    d: 62,
    e: 64,
    f: 65,
    g: 67,
    A: 69,
    B: 71,
    C: 72,
    D: 74,
    E: 76,
    F: 77,
    G: 79,
  };
  const notes = [];
  patterns.forEach((row, i) => {
    if (Array.isArray(row)) {
      const [melody, beats] = row;
      let t = 4 + 8 * i;
      Array.from(melody).forEach((key, j) => {
        const len = beats[j];
        notes.push({ i, t, p: keys[key], len });
        t += len;
      });
      if (t !== 12 + 8 * i) throw Error(title + " " + i);
      return;
    }
    if (row.length !== 8) throw Error(title);
    Array.from(row).forEach((token, j) => {
      if (token === "-") notes.at(-1).len++;
      else if (token !== ".")
        notes.push({ i, t: 4 + 8 * i + j, p: keys[token], len: 1 });
    });
  });
  songs.push({
    title,
    artist,
    aliases,
    id: songs.length,
    bpm,
    cover: cover + ".webp",
    genre: "定番",
    lang: base === 64 ? "日本語" : "English",
    lines,
    notes,
    base,
    license: "Public domain / new arrangement",
    chords:
      base === 64
        ? "AA" + chords.join("") + "AA"
        : "CC" + chords.join("") + "CC",
    end: 8 + 8 * lines.length,
    chorus: 4,
  });
}
classic(
  "きらきら星",
  "Twinkle, Twinkle, Little Star",
  "キラキラ星 きらきらぼし",
  100,
  2,
  [
    "Twinkle, twinkle, little star",
    "How I wonder what you are",
    "Up above the world so high",
    "Like a diamond in the sky",
    "Twinkle, twinkle, little star",
    "How I wonder what you are",
  ],
  ["ccggAAg-", "ffeeddc-", "ggffeed-", "ggffeed-", "ccggAAg-", "ffeeddc-"],
  ["CCFC", "FCGC", "CGCG", "CGCG", "CCFC", "FCGC"],
);
classic(
  "さくらさくら",
  "日本古謡",
  "桜 サクラ Sakura",
  84,
  4,
  [
    "さくら さくら",
    "やよいの空は",
    "見わたすかぎり",
    "かすみか雲か",
    "においぞ出ずる",
    "いざや いざや",
    "見にゆかん",
  ],
  [
    "AAB-AAB-",
    "ABCBABAf",
    "ecefeecb",
    "ABCBABAf",
    "ecefeecb",
    "AAB-AAB-",
    "efBAfe--",
  ],
  ["AAAA", "AAAA", "AAAA", "AAAA", "AAAA", "AAAA", "AAAA"],
  64,
);
classic(
  "メリーさんのひつじ",
  "Mary Had a Little Lamb",
  "羊 メリーさんの羊",
  108,
  6,
  [
    "Mary had a little lamb",
    "Little lamb, little lamb",
    "Mary had a little lamb",
    "Its fleece was white as snow",
  ],
  ["edcdeee-", "ddd-egg-", "edcdeeee", "ddedc---"],
  ["CGCC", "GGCC", "CGCC", "GGCC"],
);
classic(
  "ロンドン橋",
  "London Bridge",
  "ロンドンばし",
  104,
  1,
  [
    "London Bridge is falling down",
    "Falling down, falling down",
    "London Bridge is falling down",
    "My fair lady",
  ],
  ["gAgfefg-", "def-efg-", "gAgfefg-", "d-g-ec--"],
  ["CGCC", "GGCC", "CGCC", "GGCC"],
);
classic(
  "ジングルベル",
  "Jingle Bells",
  "クリスマス ジングル・ベル",
  120,
  0,
  [
    "Jingle bells, jingle bells",
    "Jingle all the way",
    "Oh what fun it is to ride",
    "In a one-horse open sleigh",
    "Jingle bells, jingle bells",
    "Jingle all the way",
    "Oh what fun it is to ride",
    "In a one-horse open sleigh",
  ],
  [
    "eee-eee-",
    "egcde---",
    "ffffeee-",
    "eeddedg-",
    "eee-eee-",
    "egcde---",
    "ffffeee-",
    "eggfdc--",
  ],
  ["CCCC", "CCGC", "FFCC", "CCGG", "CCCC", "CCGC", "FFCC", "CGGC"],
);

// Simplified practice arrangements, eight beats per line.
classic(
  "Happy Birthday to You",
  "Hill sisters · Traditional",
  "ハッピーバースデー 誕生日",
  104,
  3,
  [
    "Happy birthday to you",
    "Happy birthday to you",
    "Happy birthday, dear friend",
    "Happy birthday to you",
  ],
  [
    ["ggAgCB", [0.75, 0.25, 1.5, 1.5, 1.5, 2.5]],
    ["ggAgDC", [0.75, 0.25, 1.5, 1.5, 1.5, 2.5]],
    ["ggGECBA", [0.75, 0.25, 1.5, 1.5, 1, 1, 2]],
    ["FFECDC", [0.75, 0.25, 1.5, 1.5, 1.5, 2.5]],
  ],
  ["CCGG", "GGCC", "CCCF", "FCGC"],
);
classic(
  "蛍の光",
  "スコットランド民謡・稲垣千穎",
  "ほたるのひかり Auld Lang Syne 卒業",
  88,
  5,
  [
    "蛍の光　窓の雪",
    "書読む月日　重ねつつ",
    "いつしか年も　すぎの戸を",
    "開けてぞ今朝は　別れゆく",
  ],
  [
    ["lcccedcde", [0.5, 1, 0.5, 1, 1, 1, 0.5, 1, 1.5]],
    ["ccegAAgeecd", [0.5, 0.5, 0.5, 1, 0.5, 0.5, 1, 0.5, 0.5, 1, 1.5]],
    ["lcccedcde", [0.5, 1, 0.5, 1, 1, 1, 0.5, 1, 1.5]],
    ["cAAgeedc", [0.5, 1, 0.5, 1, 1, 1, 1, 2]],
  ],
  ["CCGC", "CCCG", "CCGC", "FCGC"],
);
songs.at(-1).lang = "日本語";
classic(
  "歓喜の歌",
  "L. van Beethoven",
  "第九 Ode to Joy よろこびのうた",
  110,
  1,
  [
    "Freude, schöner Götterfunken",
    "Tochter aus Elysium",
    "Wir betreten feuertrunken",
    "Himmlische, dein Heiligtum",
    "Deine Zauber binden wieder",
    "Was die Mode streng geteilt",
    "Alle Menschen werden Brüder",
    "Wo dein sanfter Flügel weilt",
  ],
  [
    "eefggfed",
    ["ccdeedd", [1, 1, 1, 1, 1.5, 0.5, 2]],
    "eefggfed",
    ["ccdedcc", [1, 1, 1, 1, 1.5, 0.5, 2]],
    ["ddecdefec", [1, 1, 1, 1, 1, 0.5, 0.5, 1, 1]],
    ["defedcdl", [1, 0.5, 0.5, 1, 1, 1, 1, 2]],
    "eefggfed",
    ["ccdedcc", [1, 1, 1, 1, 1.5, 0.5, 2]],
  ],
  ["CGCG", "CCCG", "CGCG", "CCGC", "GCGC", "GGCG", "CGCG", "CCGC"],
);
songs.at(-1).lang = "Deutsch";
classic(
  "Amazing Grace",
  "John Newton · Traditional",
  "アメイジンググレイス アメージンググレース",
  78,
  6,
  [
    "Amazing grace, how sweet the sound",
    "That saved a wretch like me",
    "I once was lost, but now am found",
    "Was blind, but now I see",
  ],
  [
    ["lcecedcal", [0.5, 1.5, 0.5, 0.5, 1, 1, 1, 0.5, 1.5]],
    ["lcecedg", [0.5, 1.5, 0.5, 0.5, 1, 1, 3]],
    ["egegegedca", [0.5, 1.5, 0.5, 0.5, 1, 0.5, 0.5, 1, 1, 1]],
    ["lcecedc", [0.5, 1.5, 0.5, 0.5, 1, 1, 3]],
  ],
  ["CCFC", "CCCG", "CCCF", "CCGC"],
);
classic(
  "Silent Night",
  "Franz Xaver Gruber",
  "きよしこの夜 クリスマス",
  82,
  2,
  [
    "Silent night, holy night",
    "All is calm, all is bright",
    "Round yon virgin mother and child",
    "Holy infant so tender and mild",
    "Sleep in heavenly peace",
    "Sleep in heavenly peace",
  ],
  [
    ["gAgegAge", [1, 0.5, 1, 1.5, 1, 0.5, 1, 1.5]],
    ["DDBCCg", [1.5, 1, 1.5, 1.5, 1, 1.5]],
    ["AACBAgAge", [1, 0.5, 1, 0.5, 1, 1, 0.5, 1, 1.5]],
    ["AACBAgAge", [1, 0.5, 1, 0.5, 1, 1, 0.5, 1, 1.5]],
    ["DDFDBCE", [1, 1, 1, 1, 1, 1, 2]],
    ["Cgegfdc", [1, 1, 1, 1, 1, 1, 2]],
  ],
  ["CCCC", "GGCC", "FFCC", "FFCC", "GGCC", "CCGC"],
);
const practiceTracks = [
  [
    "夜明け前",
    "J-POP",
    12,
    "朝の風が|窓をたたく|夢の続き|歌にしよう",
    [0, 2, 4, 7, 4, 2, 4, 5, 9, 7, 4, 5, 7, 9, 12, 11, 9, 7, 4, 2, 0, 2, 4, 0],
  ],
  [
    "青い夏",
    "J-POP",
    13,
    "白い波が|足をつつむ|君と走る|青い夏へ",
    [7, 7, 9, 7, 4, 2, 0, 2, 4, 5, 7, 9, 12, 11, 9, 7, 5, 4, 5, 4, 2, 4, 2, 0],
  ],
  [
    "星の海",
    "J-POP",
    14,
    "星の海に|船を浮かべ|夜をこえて|君のもとへ",
    [4, 7, 9, 7, 5, 4, 2, 4, 5, 7, 9, 7, 9, 11, 12, 9, 7, 4, 2, 5, 4, 2, 0, 0],
  ],
  [
    "Midnight",
    "Pop",
    15,
    "City lights are dancing|Hear the midnight train|Every beat is calling|Take me home again",
    [9, 7, 4, 2, 4, 7, 9, 7, 5, 4, 2, 4, 7, 9, 12, 11, 9, 7, 5, 4, 2, 0, 2, 0],
  ],
];
songs[8].cover = "live/11.webp";
for (const [title, genre, image, lyrics, melody] of practiceTracks) {
  const lines = lyrics.split("|"),
    id = songs.length;
  let t = 4;
  const notes = melody.map((pitch, k) => {
    const len = [1, 1, 2, 1, 1, 2][k % 6];
    const note = { p: 60 + pitch, i: Math.floor(k / 6), t, len };
    t += len;
    return note;
  });
  songs.push({
    id,
    title,
    artist: "SINGLO Sessions",
    genre,
    lang: genre === "Pop" ? "English" : "日本語",
    base: 60,
    bpm: 125,
    cover: "live/" + image + ".webp",
    lines,
    notes,
    end: t + 4,
    chorus: 20,
    license: "User supplied",
    chords: "CC" + ["CCGC", "CFFC", "FCGC", "CGCC"].join("") + "CC",
  });
}
