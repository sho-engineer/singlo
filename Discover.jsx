import { savedVideos } from "./youtube";
import React, { useState } from "react";
import { genres, matching, hits } from "./hits";
import {
  Play,
  ExternalLink,
  ChevronRight,
  Music2,
  ChevronLeft,
} from "lucide-react";
import { useGate, needText } from "./Access";
export function Discover({ query = "", home = false, open, all }) {
  const gate = useGate();
  const [saved] = useState(savedVideos);
  const [genre, G] = useState(home ? genres[0] : ""),
    [page, P] = useState(0);
  const found = matching(query, genre),
    limit = home ? 6 : 12;
  const pages = Math.max(1, Math.ceil(found.length / limit));
  const current = Math.min(page, pages - 1);
  return (
    <div className="discover">
      <div className="row heading">
        <Music2 />
        <h2>有名曲を探す</h2>
        {home && (
          <button onClick={all}>
            全{hits.length}曲<ChevronRight size={16} />
          </button>
        )}
      </div>
      <small>YouTubeでカラオケ動画を検索 ・ 簡易採点に対応</small>
      <div className="genres">
        {(home ? genres : ["", ...genres]).map((g) => (
          <button
            key={g}
            aria-pressed={genre === g}
            onClick={() => {
              G(g);
              P(0);
            }}
          >
            {g || "すべて"}
          </button>
        ))}
      </div>
      <div key={genre + current} className="hit-list">
        {found.slice(current * limit, (current + 1) * limit).map((h, i) => (
          <button
            key={h.term}
            onClick={() => open(h.term)}
            aria-label={
              h.term +
              (saved[h.term] ? " の保存動画を開く" : " をYouTubeで検索")
            }
          >
            <span
              className="vinyl"
              style={{ "--hue": [265, 340, 195, 38, 161, 230][i % 6] }}
            />
            <div>
              <b>{h.title}</b>
              <small>{h.artist}</small>
              {gate.termNeed(h.term) && <em className="lock-tag">{needText("login")}</em>}
            </div>
            {saved[h.term] ? <Play size={16} /> : <ExternalLink size={16} />}
          </button>
        ))}
      </div>
      {!found.length && <p>該当する候補がありません。</p>}
      {query && (
        <button className="soft direct" onClick={() => open(query)}>
          「{query}」で動画を探す
        </button>
      )}
      {!home && pages > 1 && (
        <div className="row pages">
          <button
            aria-label="前のページ"
            disabled={!current}
            onClick={() => P(current - 1)}
          >
            <ChevronLeft />
          </button>
          {current + 1} / {pages} ・ {found.length}曲
          <button
            aria-label="次のページ"
            disabled={current + 1 === pages}
            onClick={() => P(current + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </div>
  );
}
