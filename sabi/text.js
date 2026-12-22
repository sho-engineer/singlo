// 紹介サイトの文言。cut は予告編の字幕（場面の名前 → 行）
export const TEXT = {
  ja: {
    title: "サビどろぼう", tag: "うまく歌うな。届くように歌え。", desc: "声で戦うカラオケRPG。サビを盗まれた港町に、歌で朝を取り戻す。",
    cut: { clock: ["町の時計は、", "ぜんぶここで止まった。"], town: ["朝が、来ない。"], noise: ["だれも、サビを", "歌えなくなった。"], thief: ["盗んだのは、だれだ。"], lolo: ["おい。まだ、", "声は出るか。"], breath: ["……歌える。"], a: ["うまく歌うな。"], b: ["届くように", "歌え。"] },
    names: { riku: "陸", ai: "藍", hibiki: "響", kanade: "奏", noboru: "昇", shihan: "師範" },
    play: "いますぐ遊ぶ", sound: "音を出して見る", mute: "音を消す", replay: "もう一度見る", pause: "止める", resume: "つづける", free: "無料。ブラウザですぐ始まります。",
    s1: ["声が、武器になる。", "マイクに歌うと、その1フレーズが敵に届く。"], s2: ["好きな曲で、戦える。", "テレビでも、YouTubeでも、アカペラでも。"], s3: ["上手さより、心地よさ。", "好きな曲の戦いに、点数はない。いちばん良かったところを、聴き返せる。"],
    ep: "物語", epn: (n) => `第${n}話`, now: "公開中", soon: "Coming soon",
    eps: ["夜明け前の店", "高架下の8ビート", "水の底の声", "ふたつのこだま", "灯台のロングトーン", "サビどろぼう"], end: "朝は、あなたのサビから。", video: "予告編。音の止まった港町で、主人公がマイクのロロと出会い、歌でノイズを祓って朝を取り戻す。",
  },
};
export const lang = () => { const q = new URLSearchParams(location.search).get("lang") || localStorage.lang || navigator.language || "ja", c = q.toLowerCase().split("-")[0], k = c === "fil" ? "tl" : c; return TEXT[k] ? k : TEXT.en ? "en" : "ja"; };
