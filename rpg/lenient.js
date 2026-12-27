// ブラウザの自動翻訳や、文字を書きかえる追加機能が、画面の文字を入れかえていても、ゲームを止めない
// （翻訳されると、せりふや数字が変わらなくなるので、app/index.html では翻訳を断っている。それでも書きかえる物のための備え）
export function lenient(win = window) {
  const P = win.Node.prototype, { removeChild, insertBefore } = P;
  P.removeChild = function (c) { return c && c.parentNode !== this ? c : removeChild.call(this, c); };
  P.insertBefore = function (n, at) { return insertBefore.call(this, n, at && at.parentNode !== this ? null : at); };
}
