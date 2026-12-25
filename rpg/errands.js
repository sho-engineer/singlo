// 寄り道: 町の人の、小さな頼みごと。物語には関わらないので、やってもやらなくてもいい
// steps を上から順に進む。at = "man:人" か "spot:場面:場所"。せりふは [話し手, 文]。話し手 "" は語り、"me" は主人公、"shop" は八百屋
// ask = [選ぶ言葉, 返事のせりふ]。only = その寄り道のあいだだけ現れる場所
export const ERRANDS = [
  { id: "bell", name: "夜回りの鈴", from: 0, end: "灯台の足もとの、猫の寄り合い。九つ目に、にゃあ、と鳴いた。だれも笑わなかった。", steps: [
    { at: "spot:street:stall", lines: [["shop", "おう、歌えるって子かい。ちょうどいい。"], ["shop", "歌も鼻歌も消えたってのに、ゆうべから、鈴だけ鳴るんだ。ちりん、って。……見てきちゃくれねえか。"], ["lolo", "鈴の音は、盗まれなかったんだ。ね、さがそうよ。"]], hint: "鈴の音をさがす。まずは、夜明け横丁のほう" },
    { at: "spot:karaoke:bell", only: ["karaoke", 905, 690], se: "bell", lines: [["", "ちりん。石段の下を、小さな影が、海のほうへ曲がった。"]], hint: "鈴の音は、港の堤防のほうへ" },
    { at: "spot:pier:bell", only: ["pier", 1230, 735], se: "bell", lines: [["", "ちりん。板の上に、あたたかい、丸いくぼみ。今まで、だれかが座っていたらしい。"], ["lolo", "ひとつじゃないよ。くぼみ、いっぱいある。"]], hint: "鈴の音は、灯台のほうへ" },
    { at: "spot:light:bell", only: ["light", 300, 792], se: "bell", lines: [["", "灯台の足もとに、猫が九匹、輪になっていた。"], ["", "一匹ずつ、順番に、ひと声だけ鳴く。七匹目。八匹目。……最後の一匹は、だまって、こちらを見た。"], ["lolo", "次、きみの番だって。"], ["", "{name}は、小さな声で、にゃあ、と言った。"], ["", "だれも、笑わなかった。最後の一匹が、満足そうに、ちりん、と首をふった。"]], hint: "八百屋に、知らせる" },
    { at: "spot:street:stall", lines: [["shop", "猫の、寄り合い？　……そうか。歌ってるやつが、まだいたか。"], ["shop", "ありがとよ。……にゃあ、な。俺も、あとでやってみるわ。"]] },
  ] },
  { id: "tag", name: "妹からの伝言", from: 0, end: "九回言っても届かなかったことが、ひとりはさんだら、届いた。", steps: [
    { at: "man:kanade", lines: [["kanade", "あの。……兄に、伝えてもらえませんか。わたしが言うと、かき消されちゃうので。"], ["kanade", "『上着の背中に、値札がついてます。三日前から』って。"], ["me", "……三日前から。"]], hint: "配信者の兄に、値札のことを伝える" },
    { at: "man:hibiki", lines: [["hibiki", "ハ！？　値札！？　三日前から！？"], ["hibiki", "オレ、値札つけて三日しゃべってたのか！？　……電波が止まっててよかったァ！"], ["hibiki", "なんで言わねえんだよ！"], ["kanade", "言いました。九回。"], ["", "兄は、口を開けたまま、妹のほうを見た。八つ数えるくらいのあいだ、だまっていた。"], ["hibiki", "……悪い。"]], hint: "配信者の妹に、伝わったと知らせる" },
    { at: "man:kanade", lines: [["kanade", "伝わりました。ありがとうございます。"], ["kanade", "……わたしの声、そんなに小さいですか。"]], ask: [["「ちゃんと聞こえるよ」", [["kanade", "……近くにいてくれる人には、届くんですね。"]]], ["「もうすこし、近くで話そう」", [["kanade", "……はい。じゃあ、一歩だけ。"], ["", "妹は、ほんとうに一歩だけ、近づいた。"]]]] },
  ] },
  { id: "lunch", name: "ひとつ多い弁当", from: 10, after: "e2home", end: "だれかが、残さず食べてくれた。母は、また二つ、弁当箱を出していた。", steps: [
    { at: "man:mother", lines: [["mother", "ちょうどよかった。お弁当、またひとつ、多くできちゃって。"], ["mother", "もったいないから、おなかをすかせてる人に、あげてきてくれる？　だれでもいいの。"]], hint: "弁当を、だれかにあげる（だれでもいい）" },
    { any: {
      noboru: [["noboru", "弁当？　おれに？　……夜に食う飯は、いつも、ひとりの握り飯だったからな。"], ["noboru", "卵焼き、甘いんだな。……まいったな。灯りが、にじんで見えやがる。"]],
      riku: [["riku", "いらねえ。……いらねえって。…………くれ。"], ["riku", "この箸、年季が入ってるな。だれのだ？"], ["me", "……うちの、だと思う。"], ["riku", "思うって、なんだよ。"]],
      ai: [["ai", "わたしに……？　あ、あの。いただきます。"], ["ai", "たこの足が、八本、ちゃんとある……。作った人、やさしい人ですね。"]],
      hibiki: [["hibiki", "マジで！？　食レポしていい！？　んー、これは！　……これは…………"], ["", "大声の人が、最後まで、なにも言わずに食べた。"], ["hibiki", "……家の味って、しゃべれねえな。"]],
      kanade: [["kanade", "いいんですか。……兄と、半分こします。"], ["kanade", "大きいほうを、あげるんです。気づかれないように。"]],
      old: [["old", "俺に？　……いいよ、酒がありゃ。……いや。もらうわ。"], ["old", "うめえな。……だれかに弁当つくってもらうなんざ、何年ぶりだ。"]],
      shihan: [["shihan", "わしは、酒があればよい。……よこせ。"], ["shihan", "うまいのう。母御に、よう礼を言うておけ。……箱は、わしが洗う。"]],
    }, hint: "母に、弁当箱を返す" },
    { at: "man:mother", lines: [["mother", "食べてくれた？　よかった。"], ["mother", "……変ね。今日は、ちゃんとひとつだけ、作るつもりだったのよ。"], ["", "母の手は、もう、つぎの弁当箱を、ふたつ出していた。"]] },
  ] },
];
export const XP = 25;
export const stageOf = (e, save) => save.errands?.[e.id] || 0;
export const open = (e, save, n) => n >= e.from && (!e.after || save.flags?.includes(e.after));
// いま、その相手（"man:ai" など）で進められる寄り道。戻り値は [寄り道, いまの段]
export function errandAt(key, save, n) {
  for (const e of ERRANDS) {
    const s = e.steps[stageOf(e, save)];
    if (s && open(e, save, n) && (s.at === key || (s.any && key.startsWith("man:") && s.any[key.slice(4)]))) return [e, { ...s, lines: s.lines || s.any[key.slice(4)] }];
  }
  return null;
}
// 途中の寄り道と、その次にすること
export const doing = (save, n) => ERRANDS.filter((e) => open(e, save, n) && stageOf(e, save) > 0 && stageOf(e, save) < e.steps.length).map((e) => ({ id: e.id, name: e.name, hint: e.steps[stageOf(e, save) - 1].hint }));
export const finished = (save) => ERRANDS.filter((e) => stageOf(e, save) >= e.steps.length);
