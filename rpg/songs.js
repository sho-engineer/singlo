// サビどろぼうの曲。歌詞・メロディ・伴奏の進行はすべてこの作品のために作ったもの。
// 書き方: 「歌詞 音の高さ:長さ（拍）」。1行 = 1フレーズ = 1回の攻撃
const parse = (text) => text.trim().split(/\s+/).map((w) => { const m = w.match(/^(.+?)(\d+):([\d.]+)$/); return { x: m[1], p: +m[2], len: +m[3] }; });
export const COUNT = 4; // 歌い出しの前の拍
function song({ id, title, bpm, verse = [], chorus, chords, verseChords = [], show = [] }) {
  const notes = [], lines = [], bars = [];
  let at = COUNT;
  const add = (rows, ch, part) => {
    rows.forEach((row, k) => {
      let t = at;
      for (const n of parse(row)) { notes.push({ ...n, t, i: lines.length, part }); t += n.len; }
      lines.push(parse(row).map((n) => n.x).join(""));
      bars.push({ t: at, chord: ch[k * 2], part }, { t: at + 4, chord: ch[k * 2 + 1], part });
      at += 8;
    });
  };
  add(verse, verseChords, "verse");
  const drop = verse.length ? at : null; // Aメロのあと、声の消える4拍
  if (verse.length) at += 4;
  const chorusAt = at;
  add(chorus, chords, "chorus");
  return { id, title, bpm, notes, show, lines, bars, drop, chorusAt, end: at + 2, rpg: true };
}
// 夜明けのうた: 各行の頭の文字をつなぐと「となりでうたうよ」になる（第1話の謎。歌詞を変えるときは壊さないこと）
const YOAKE = [
  "う67:.5 た69:1 で72:.5 お74:.5 こ72:.5 そ69:1 う67:2.5",
  "た67:.5 と69:1 え72:.5 へ76:.5 た74:.5 で72:1 も74:2.5",
  "う76:.5 つ76:1 む74:.5 く72:.5 き72:.5 み74:.5 へ72:.5 と69:2.5",
  "よ67:.5 あ69:1 け72:.5 を74:.5 よ76:.5 ぼ74:1 う72:3",
];
const YC = ["C", "Am", "F", "G", "Am", "F", "G", "C"];
const YS = ["歌(うた)で起(お)こそう", "たとえ下手(へた)でも", "うつむく君(きみ)へと", "夜明(よあ)けを呼(よ)ぼう"];
export const SONGS = {
  ame: song({ show: ["雨(あめ)のなかでも", "声(こえ)はとけない", "ひとつだけでいい", "今(いま)　歌(うた)うよ"], id: "rpg-ame", title: "雨の岸壁通り", bpm: 116, chords: ["Am", "F", "C", "G", "Am", "F", "G", "Am"], chorus: [
    "あ69:1 め69:.5 の72:.5 な71:.5 か69:.5 で67:1 も69:2",
    "こ64:.5 え67:1 は67:.5 と69:.5 け71:.5 な72:.5 い71:2.5",
    "ひ72:1 と72:.5 つ74:.5 だ72:.5 け71:.5 で69:.5 い67:.5 い67:2",
    "い67:.5 ま69:1 う71:.5 た72:.5 う71:1 よ69:3",
  ] }),
  hashi: song({ show: ["帰(かえ)り道(みち)　君(きみ)と", "はんぶんこの歌(うた)", "まだ覚(おぼ)えてる", "ふたりの歌(うた)"], id: "rpg-hashi", title: "かえりみち", bpm: 124, chords: ["F", "G", "Em", "Am", "F", "G", "C", "C"], chorus: [
    "か69:.5 え69:.5 り72:1 み71:.5 ち69:.5 き67:.5 み71:.5 と67:2.5",
    "は67:.5 ん67:.5 ぶ71:1 ん69:.5 こ67:.5 の64:.5 う67:.5 た69:2.5",
    "ま69:.5 だ69:.5 お72:1 ぼ74:.5 え72:.5 て71:1 る74:2.5",
    "ふ72:.5 た74:1 り76:.5 の74:.5 う72:1 た72:3",
  ] }),
  yoake: song({ show: YS, id: "rpg-yoake", title: "夜明けのうた（サビ）", bpm: 132, chords: YC, chorus: YOAKE }),
  yoakeFull: song({ show: ["時計(とけい)が眠(ねむ)る街(まち)", "名前(なまえ)も忘(わす)れて", "両手(りょうて)を広(ひろ)げて", "出口(でぐち)を探(さが)すよ", ...YS], id: "rpg-yoake-full", title: "夜明けのうた", bpm: 132, chords: YC, chorus: YOAKE, verseChords: ["Am", "F", "C", "G", "Am", "F", "Dm", "G"], verse: [
    "と64:.5 け64:.5 い67:.5 が64:.5 ね64:.5 む62:.5 る64:1 ま62:.5 ち60:2",
    "な60:.5 ま60:.5 え64:1 も62:.5 わ60:.5 す62:1 れ64:.5 て62:2",
    "りょ64:.5 う64:.5 て67:1 を64:.5 ひ64:.5 ろ62:.5 げ64:1 て60:2",
    "で62:.5 ぐ62:.5 ち65:1 を64:.5 さ62:.5 が64:.5 す65:.5 よ67:2.5",
  ] }),
};

// 画面に大きく出す歌詞。show の「漢字(かな)」をほどいて、1文字ごとに歌いはじめの拍をつける
export const kanaOf = (line) => line.replace(/[^()　]+?\(([^)]*)\)/g, (m, k) => m.slice(0, m.indexOf("(")).replace(/[一-龠々]+$/, "") + k).replace(/　/g, "");
export function lyric(song, i) {
  const notes = song.notes.filter((n) => n.i === i), line = song.show?.[i];
  if (!notes.length) return [];
  if (!line || !notes[0].x) { // 漢字の歌詞がない曲は、時間の割合で進める
    const text = [...(song.lines[i] || "")], a = notes[0].t, b = notes.at(-1).t + notes.at(-1).len;
    return text.map((x, k) => ({ x, t: a + ((b - a) * k) / text.length }));
  }
  const starts = notes.flatMap((n) => [...n.x].map(() => n.t)), out = [];
  let at = 0;
  for (const m of line.matchAll(/([一-龠々]+)\(([^)]*)\)|(.)/gu)) {
    if (m[1]) { const w = [...m[1]], n = [...m[2]].length; w.forEach((x, k) => out.push({ x, t: starts[at + Math.floor((n * k) / w.length)] })); at += n; }
    else { out.push({ x: m[3], t: starts[Math.min(at, starts.length - 1)] }); if (m[3] !== "　") at++; }
  }
  return out;
}
