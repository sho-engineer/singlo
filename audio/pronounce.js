// 外国語歌詞の発音練習: 音声認識の結果と歌詞を単語（日本語などは文字）単位で突き合わせる。
// 音声認識はブラウザの機能を使う。端末内処理に対応しないブラウザでは音声が提供元のサーバーへ送られるため、画面で同意を取る。
export const normalize = (s) =>
  String(s)
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .trim();
const tokens = (s) => {
  const n = normalize(s);
  return /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(n) ? [...n.replace(/\s/g, "")] : n.split(/\s+/).filter(Boolean);
};
export function comparePronunciation(expected, heard) {
  const a = tokens(expected),
    b = tokens(heard);
  // 編集距離で並べ、一致した単語に印をつける
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  const ok = new Array(a.length).fill(false);
  for (let i = a.length, j = b.length; i > 0 && j > 0; ) {
    if (a[i - 1] === b[j - 1] && d[i][j] === d[i - 1][j - 1]) {
      ok[i - 1] = true;
      i--;
      j--;
    } else if (d[i][j] === d[i - 1][j - 1] + 1) {
      i--;
      j--;
    } else if (d[i][j] === d[i - 1][j] + 1) i--;
    else j--;
  }
  return { score: a.length ? ok.filter(Boolean).length / a.length : 0, words: a.map((w, i) => ({ word: w, ok: ok[i] })), heard: b.join(" ") };
}
