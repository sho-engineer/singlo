// 内蔵曲は、作者のはっきりしたパブリックドメインの定番曲だけ（下の classic で追加）
export const songs = [];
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
songs[0].cover = "live/11.webp";

// 取り込んだ曲・ハモリ練習曲など、内蔵曲以外の曲（この端末のメモリ上だけ）
export const extra = new Map();
import { harmonySong } from "./audio/harmony.js";
export function songOf(id) {
  if (typeof id === "number") return songs[id];
  if (extra.has(id)) return extra.get(id);
  // ハモリ練習曲は保存せず、元の曲から作り直す（id は "h<音程>:<元の曲の id>"）
  const m = /^h([\w-]+):(.+)$/.exec(String(id));
  if (m) {
    const base = songOf(/^\d+$/.test(m[2]) ? +m[2] : m[2]);
    if (base) {
      const h = harmonySong(base, m[1]);
      extra.set(id, h);
      return h;
    }
  }
  return undefined;
}
// 歌詞の行: 内蔵曲は8拍ごと、取り込んだ曲は歌詞ファイルの時刻（lineTimes）で切り替える
export function lineStart(s, i) {
  return s.lineTimes ? (s.lineTimes[i] ?? s.end) : 4 + 8 * i;
}
export function lineAt(s, pos) {
  if (!s.lineTimes) {
    const i = Math.floor((pos - 4) / 8);
    return { i, progress: Math.max(0, Math.min(1, ((pos - 4) % 8) / 8)) };
  }
  let i = -1;
  s.lineTimes.forEach((t, k) => pos >= t && (i = k));
  const a = lineStart(s, i),
    b = lineStart(s, i + 1);
  return { i, progress: i < 0 ? 0 : Math.max(0, Math.min(1, (pos - a) / Math.max(0.5, b - a))) };
}
