// はじめる前に: 声のこと、YouTubeのこと、規約への同意。一度だけ出る
import React, { useEffect, useRef } from "react";
import { ExternalLink, Headphones, Mic, Moon, Play } from "lucide-react";
import { PAGE } from "./agree";
import { byHand, inApp } from "./mic";
import { Outside } from "./Oops";
const LINES = [
  [Mic, "歌声は、送りません", "この端末の中だけで測ります"],
  [Headphones, "イヤホンが、おすすめ", "伴奏が混ざらず、声だけを測れます"],
  [Moon, "小さな声で、大丈夫", "声を出さずに、物語だけでも進めます"],
  [Play, "好きな曲は、YouTubeで", "カラオケ動画に合わせて歌います"],
];
export function Before({ onYes, onNo }) {
  const box = useRef(), app = inApp();
  useEffect(() => { const d = box.current; d.showModal(); d.querySelector(".go").focus({ preventScroll: true }); return () => d.open && d.close(); }, []);
  return (
    <dialog ref={box} className="rulebox" aria-labelledby="rulebox" onCancel={(e) => { e.preventDefault(); onNo(); }}>
      <h2 id="rulebox">はじめる前に</h2>
      {app && <div className="outfirst"><b>{app === "アプリ" ? "アプリ" : app}の中では、<span className="nb">マイクを使えないことがあります</span></b><p>{byHand()}</p><Outside /></div>}
      <ul>{LINES.map(([Icon, t, d]) => <li key={t}><Icon size={26} aria-hidden="true" /><b>{t}</b><span>{d}</span></li>)}</ul>
      <p><a href={PAGE} target="_blank" rel="noopener">プライバシーポリシー・利用規約<ExternalLink size={14} aria-hidden="true" /></a><a href="https://www.youtube.com/t/terms" target="_blank" rel="noopener">YouTube利用規約<ExternalLink size={14} aria-hidden="true" /></a></p>
      <p className="young">13歳未満の方は、保護者の方と一緒にご利用ください。</p>
      <div className="acts"><button className="go" onClick={onYes}>同意して、はじめる</button><button className="quietbtn" onClick={onNo}>もどる</button></div>
    </dialog>
  );
}
