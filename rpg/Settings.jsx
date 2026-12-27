// 設定: 音の大きさ・文字の速さ・演出の強さ。この端末の中だけに残る
import React, { useEffect, useState } from "react";
import { Bot, CloudRain, Music, Swords, Type, Sparkles, Volume2, VolumeX } from "lucide-react";
import { Room, LoginRow } from "./Places";
import { amb } from "./amb";
import { conf, setConf } from "./config";
import { useCloud } from "./useCloud";
import { talkOn } from "./aitalk";
import { PAGE } from "./agree";

const ROWS = [
  ["air", "雨や波の音", CloudRain, [[0, "なし"], [0.5, "小さい"], [1, "ふつう"], [1.7, "大きい"]]],
  ["bgm", "曲", Music, [[0, "なし"], [0.5, "小さい"], [1, "ふつう"], [1.6, "大きい"]]],
  ["se", "効果音", Swords, [[0, "なし"], [0.5, "小さい"], [1, "ふつう"], [1.6, "大きい"]]],
  ["text", "文字の速さ", Type, [[0.6, "ゆっくり"], [1, "ふつう"], [2, "速い"], [0, "一度に"]]],
  ["fx", "演出の動き", Sparkles, [[0, "控えめ"], [1, "ふつう"]]],
];
// 消音モードの間、iPhone・iPad はゲームの曲を鳴らさない（マイクを使っている間だけ鳴るので、急に消えたように感じる）
const IOS = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const SAMPLE = "うまく歌うな。届くように歌え。";
function Sample({ rate }) {
  const [n, setN] = useState(rate ? 0 : SAMPLE.length);
  useEffect(() => { if (!rate) return setN(SAMPLE.length); setN(0); const id = setInterval(() => setN((x) => { if (x >= SAMPLE.length) clearInterval(id); return Math.min(SAMPLE.length, x + 1); }), 38 / rate); return () => clearInterval(id); }, [rate]);
  return <p className="sample" aria-hidden="true">{SAMPLE.slice(0, n)}<span className="rest">{SAMPLE.slice(n)}</span></p>;
}
export function Settings({ onBack, backLabel, rain, tune, onAccount }) {
  const sky = useCloud(), [ai, setAi] = useState(false);
  useEffect(() => { let on = true; talkOn().then((x) => on && setAi(x)); return () => { on = false; }; }, []);
  const [c, setC] = useState({ ...conf() }), [on, setOn] = useState(amb.on);
  const sound = () => amb.scene("street", rain, tune);
  useEffect(() => { sound(); return () => amb.leave(); }, []);
  const pick = (k, v) => { setC({ ...setConf({ [k]: v }) }); amb.wake(); if (k === "air" || k === "bgm") { sound(); amb.tune(); } if (k === "se") { amb.tune(); if (v) amb.se("hit2"); } };
  return (
    <Room bg="dojo" title="設定" onBack={onBack} backLabel={backLabel}>
      <button className="bigswitch" aria-pressed={on} onClick={() => { setOn(amb.toggle()); if (amb.on) sound(); }}>{on ? <Volume2 size={22} /> : <VolumeX size={22} />}<b>音</b><span>{on ? "出す" : "消す"}</span></button>
      {on && IOS && <p className="fine">音が出ないときは、iPhoneやiPadの消音モードを切ってください。</p>}
      {ROWS.map(([k, name, Icon, list]) => (
        <section key={k} className="setrow">
          <h2><Icon size={19} />{name}</h2>
          <div className="levels" role="group" aria-label={name}>{list.map(([v, t]) => <button key={t} aria-pressed={c[k] === v} disabled={!on && ["air", "bgm", "se"].includes(k)} onClick={() => pick(k, v)}>{t}</button>)}</div>
          {k === "text" && <Sample key={c.text} rate={c.text} />}
        </section>
      ))}
      {ai && <section className="setrow"><h2><Bot size={19} />AIのせりふ</h2>
        <div className="levels" role="group" aria-label="AIのせりふ">{[[0, "使わない"], [1, "使う"]].map(([v, t]) => <button key={t} aria-pressed={c.ai === v} onClick={() => pick("ai", v)}>{t}</button>)}</div>
        <p className="fine">歌った曲に合わせて、AIがせりふを作ります。AIのせりふには「AI」と表示します。送信するのは、曲名と歌手名、測定結果の種類だけです。物語と勝敗は変わりません。</p></section>}
      <LoginRow sky={sky} onAccount={onAccount} />
      <p className="fine">歌っている間はBGMが止まり、効果音も小さくなります。</p>
      <p className="fine">ゲームの改善のため、どの場面まで進んだかなどの件数だけを集計しています。名前、歌声、曲名は送信しません。</p>
      <p className="fine"><a href={PAGE} target="_blank" rel="noopener">プライバシーポリシー・利用規約</a><span>ロロの声　VOICEVOX:満別花丸</span><span>道場のお手本の声　VOICEVOX:雀松朱司</span></p>
    </Room>
  );
}
