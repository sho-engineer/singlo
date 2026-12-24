// 見た目の試験で使う、共通の確かめ
// 歌う前と歌い終わりの板: ボタンは中身に重ならず、いつも画面の中にある。帯の文に、数字を重ねない
export const clear = (page) => page.evaluate(() => {
  const at = (e) => e.getBoundingClientRect(), bad = [];
  for (const s of document.querySelectorAll(".slip.split")) { const a = at(s.querySelector(".acts")), go = s.querySelector(".acts > .go") || s.querySelector(".acts > button"); if (at(s.querySelector(".in")).bottom > a.top + 1) bad.push("ボタンが中身に重なる"); if (go && (at(go).bottom > innerHeight + 1 || at(go).top < 0)) bad.push("ボタンが画面の外"); }
  const band = document.querySelector(".keepon b"), hit = document.querySelector(".strike:not(.big)");
  if (band && hit && hit.offsetWidth) { const r = document.createRange(); r.selectNodeContents(band); const b = r.getBoundingClientRect(), h = at(hit); if (h.left < b.right && h.right > b.left && h.top < b.bottom && h.bottom > b.top) bad.push("数字が文に重なる"); }
  return bad.join("、");
});
