import React from "react";
import { MicVocal, ChevronRight, Headphones } from "lucide-react";
import { songs } from "./music";
export function LiveHome({ queue, history, choose, coach, cta }) {
  const recent = [...new Set(history.map((r) => r.sid))].slice(0, 3);
  const feature = songs[queue[0] ?? 18];
  return (
    <div className="showcase">
      <div className="feature hero-live">
        <div className="signature">SINGLO</div>
        <div className="eyebrow">
          {queue.length ? "次の予約曲" : "今日のピックアップ"}　 /　 採点対応
        </div>
        <h1>{feature.title}</h1>
        <button onClick={() => choose(feature)}>
          <MicVocal size={21} />
          {cta}
          <ChevronRight size={17} />
        </button>
      </div>
      <div className="side-picks">
        <h2>{recent.length ? "最近歌った曲" : "おすすめの曲"}</h2>
        <div className="mini-picks">
          {(recent.length ? recent : [19, 20, 21]).map((i) => (
            <button key={i} onClick={() => choose(songs[i])}>
              <img alt="" src={songs[i].cover} />
              <b>{songs[i].title}</b>
            </button>
          ))}
        </div>
        <button className="training" onClick={coach}>
          <span>ボイトレ</span>
          <small>
            音程を練習 <ChevronRight size={15} />
          </small>
        </button>
      </div>
    </div>
  );
}
export function GameGrid({ modes, play }) {
  const hints = [
    "6項目で歌声を分析",
    "音程を外すとHPが減少",
    "サビからスタート",
    "音程バーを隠して挑戦",
    "伴奏なしで歌う",
    "判定を隠して歌う",
  ];
  return (
    <div className="game-grid">
      {modes.map((m, i) => (
        <button
          key={m}
          style={{
            backgroundImage:
              "linear-gradient(0deg,#090919ed,transparent 74%),url(/live/" +
              [4, 5, 6, 7, 8, 11][i] +
              ".webp)",
          }}
          onClick={() => play(m)}
        >
          <span>
            {m}
            <small>{hints[i]}</small>
          </span>
          <ChevronRight />
        </button>
      ))}
    </div>
  );
}
