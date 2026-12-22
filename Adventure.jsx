// ボーカルアドベンチャー（任意）: 実際の採点結果でステージをクリアし、レベル・衣装・バッジが育つ RPG。
// 通常のカラオケには一切影響しない（オンにした人だけ表示）。経験値・ミッション・実績はサーバーが検算済みの記録から計算する。
import React, { useState } from "react";
import { api } from "./api";
import { songs } from "./music";
import { Badge, Err, Action, useLoad } from "./ui";
import { Avatar3D } from "./Avatar";
import { useGate, Lock, needText } from "./Access";
import { PitchGame, RhythmGame } from "./Games";
const MAX = [40, 15, 15, 15, 10, 5];
// ステージ: 指定曲を通しで歌い、指定項目の得点率が目標以上ならクリア（端末の採点記録で判定）
export const STAGES = [
  { id: 1, name: "はじまりの草原", song: 0, item: 0, goal: 0.5, label: "音程 50%" },
  { id: 2, name: "リズムの谷", song: 1, item: 1, goal: 0.55, label: "リズム 55%" },
  { id: 3, name: "ゆらぎの湖", song: 2, item: 2, goal: 0.6, label: "安定性 60%" },
  { id: 4, name: "こだまの洞窟", song: 3, item: 3, goal: 0.5, label: "抑揚 50%" },
  { id: 5, name: "ロングトーンの塔", song: 4, item: 4, goal: 0.6, label: "ロングトーン 60%" },
  { id: 6, name: "ノイズドラゴンの城", song: 5, item: 0, goal: 0.8, label: "音程 80%" },
];
export function stageCleared(stage, history) {
  return history.some((h) => h.mic && !h.practice && !h.reference && h.sid === stage.song && h.values?.[stage.item] != null && h.values[stage.item] / MAX[stage.item] >= stage.goal);
}
export function Adventure({ t, config, me, play, history, goOnline, goGrow }) {
  const gate = useGate();
  const member = gate.member;
  const [on, setOn] = useState(localStorage.adventure === "1");
  const [game, gErr, reloadGame] = useLoad(() => (config?.online && member ? api("/game") : null), [config?.online, me?.name]);
  const [guild, , reloadGuild] = useLoad(() => (config?.online && member ? api("/guilds/mine") : null), [config?.online, me?.name]);
  const [guilds, , reloadGuilds] = useLoad(() => (config?.online && member ? api("/guilds") : null), [config?.online, me?.name]);
  const [gname, setGname] = useState("");
  const [pitchDone, setPitchDone] = useState(localStorage.advPitch === "1");
  if (!on)
    return (
      <section className="adventure-intro">
        <h3>ボーカルアドベンチャー</h3>
        <p>歌った実際の結果でステージを進め、レベル・衣装・バッジを集めるモードです。</p>
        <p className="muted">{t("RPG・対戦は任意です。通常のカラオケはこれまでどおり使えます。")}</p>
        <button className="primary" onClick={() => (localStorage.adventure = "1", setOn(true))}>
          {t("アドベンチャーを始める")}
        </button>
      </section>
    );
  const steps = [
    ["マイクを確かめる（音程ゲームを1回）", pitchDone],
    ["音域を測る", !!localStorage.vocalRange],
    ["1曲通しで歌う", history.some((h) => h.mic && !h.practice)],
  ];
  const firstOpen = steps.findIndex(([, d]) => !d);
  const cleared = STAGES.map((s) => stageCleared(s, history));
  const lvPct = game ? (game.xp - game.current) / Math.max(1, game.next - game.current) : 0;
  return (
    <>
      {firstOpen >= 0 && (
        <section className="card beginner">
          <h3>{t("はじめての方へ")}</h3>
          <ol>
            {steps.map(([label, done], i) => (
              <li key={label} className={done ? "done" : i === firstOpen ? "now" : ""}>
                {done ? "✓ " : ""}
                {label}
                {i === firstOpen && i === 1 && <button onClick={goGrow}>音域診断へ</button>}
                {i === firstOpen && i === 2 && <button onClick={() => play(songs[0], { mode: "精密採点", gate: "アドベンチャー" })}>きらきら星を歌う</button>}
              </li>
            ))}
          </ol>
          {firstOpen === 0 && <PitchGame hold={1.5} tolerance={80} onResult={(r) => r.measured && (localStorage.advPitch = "1", setPitchDone(true))} />}
        </section>
      )}
      <section className="adventure">
        <div className="row wrap hero-adv">
          <Avatar3D avatar={me?.avatar} outfitItem={game?.outfit} />
          <div>
            {game ? (
              <>
                <h3>
                  {t("レベル")} {game.level}
                </h3>
                <progress max="1" value={lvPct} aria-label="次のレベルまで" />
                <p>
                  {game.xp} XP ・ 次まで {game.next - game.xp} XP ・ {t("コイン")} {game.coins} ・ 連続 {game.streak} 日
                </p>
                <label>
                  {t("難易度")}{" "}
                  <select
                    value={game.difficulty}
                    onChange={async (e) => {
                      await api("/game/difficulty", { method: "PUT", body: { difficulty: e.target.value } });
                      localStorage.difficulty = e.target.value;
                      reloadGame();
                    }}
                  >
                    <option value="easy">やさしい（判定ゆるめ・XP ×0.85）</option>
                    <option value="normal">ふつう</option>
                    <option value="hard">むずかしい（判定きびしめ・XP ×1.2）</option>
                  </select>
                </label>
                <p className="muted">難易度は歌唱中の判定表示の幅と経験値だけを変えます。点数の計算は変わりません。</p>
              </>
            ) : config?.online === false ? (
              <p>
                <Badge kind="off">{t("サーバー未接続")}</Badge> レベル・ミッション・ギルドはサーバーで動かしたときに記録されます。ステージとミニゲームはこの端末で遊べます。
              </p>
            ) : !member ? (
              <Lock need="login">レベル・ミッション・ギルドの保存</Lock>
            ) : (
              <Err e={gErr} />
            )}
          </div>
        </div>
        <h3>ワールドマップ</h3>
        <div className="stages">
          {STAGES.map((s, i) => {
            const open = i === 0 || cleared[i - 1];
            return (
              <div key={s.id} className={"stage-card" + (cleared[i] ? " cleared" : open ? " open" : " locked")}>
                <b>
                  {s.id}. {s.name}
                </b>
                <small>
                  {songs[s.song]?.title} ・ 目標 {s.label}
                </small>
                {cleared[i] ? <Badge>クリア</Badge> : gate.songNeed(songs[s.song], "アドベンチャー") ? <Badge kind="off">{needText(gate.songNeed(songs[s.song], "アドベンチャー"))}</Badge> : open ? <button onClick={() => play(songs[s.song], { mode: "精密採点", gate: "アドベンチャー" })}>挑戦</button> : <Badge kind="off">前のステージをクリア</Badge>}
              </div>
            );
          })}
        </div>
        {game && (
          <>
            <h3>{t("ミッション")}（今日）</h3>
            <ul className="missions">
              {game.missions.map((m) => (
                <li key={m.code}>
                  {m.done ? "✓ " : ""}
                  {m.label} <progress max={m.goal} value={Math.min(m.goal, m.progress)} /> {Math.min(m.goal, Math.round(m.progress))}/{m.goal}
                </li>
              ))}
            </ul>
            <h3>{t("実績")}</h3>
            <div className="badges">
              {game.achievements.length ? game.achievements.map((a) => <Badge key={a.code}>🏅 {a.label}</Badge>) : <p className="muted">まだありません</p>}
            </div>
            <h3>{t("衣装")}</h3>
            <div className="outfits">
              {game.outfits.map((o) => (
                <div key={o.id} className={"card outfit" + (game.outfit === o.id ? " current" : "")}>
                  {o.name} <small>{o.price ? o.price + " コイン" : "無料"}</small>
                  <Action run={() => api("/game/outfit", { method: "POST", body: { item: o.id } }).then(reloadGame)}>
                    {game.outfit === o.id ? "着用中" : game.owned.includes(o.id) ? "着る" : "買って着る"}
                  </Action>
                </div>
              ))}
            </div>
            <h3>能力値（実測の移動平均）</h3>
            <div className="stats">
              {Object.entries(game.stats).length ? (
                Object.entries(game.stats).map(([k, v]) => (
                  <div key={k} className="growth-row">
                    <span>{{ pitch: "音程", rhythm: "リズム", stability: "安定性", dynamics: "抑揚", longtone: "ロングトーン", ending: "語尾" }[k] || k}</span>
                    <progress max="1" value={v} />
                    <small>{Math.round(v * 100)}%</small>
                  </div>
                ))
              ) : (
                <p className="muted">ログイン中に歌うと記録されます</p>
              )}
            </div>
            <h3>
              {t("ギルド")}・{t("レイド")}（協力プレイ）
            </h3>
            {guild?.guild ? (
              <div className="card">
                <b>{guild.guild.name}</b> ・ {guild.guild.members.length}人
                <p>
                  今週のボス「{guild.raid.boss}」 HP {guild.raid.hp - guild.raid.damage}/{guild.raid.hp} {guild.raid.cleared && <Badge>撃破</Badge>}
                </p>
                <progress max={guild.raid.hp} value={guild.raid.damage} aria-label="与えたダメージ" />
                <p className="muted">メンバーが歌って得た経験値がそのままダメージになります。</p>
                <ol>
                  {guild.raid.ranking.map((r) => (
                    <li key={r.name}>
                      {r.name} {r.dmg}
                    </li>
                  ))}
                </ol>
                <Action confirm="ギルドを抜けますか？" run={() => api("/guilds/leave", { method: "POST" }).then(() => (reloadGuild(), reloadGuilds()))}>
                  抜ける
                </Action>
              </div>
            ) : (
              <>
                <input aria-label="ギルド名" placeholder="新しいギルド名" value={gname} onChange={(e) => setGname(e.target.value)} />
                <Action disabled={!gname.trim()} run={() => api("/guilds", { method: "POST", body: { name: gname } }).then(() => (setGname(""), reloadGuild(), reloadGuilds()))}>
                  作る
                </Action>
                {guilds?.guilds?.map((g) => (
                  <div className="row" key={g.id}>
                    {g.name} <small>{g.members}人</small>
                    <Action run={() => api("/guilds/" + g.id + "/join", { method: "POST" }).then(() => (reloadGuild(), reloadGuilds()))}>参加</Action>
                  </div>
                ))}
              </>
            )}
          </>
        )}
        <h3>対戦</h3>
        <p>
          <button onClick={() => goOnline("battle")}>フレンドと非同期対戦</button> <button onClick={() => goOnline("room")}>リアルタイム対戦（ルーム）</button>{" "}
          <button onClick={() => goOnline("cup")}>世界大会・国別対抗</button>
        </p>
        <h3>ミニゲーム</h3>
        <PitchGame />
        <RhythmGame />
        <p>
          <button className="link" onClick={() => (localStorage.adventure = "0", setOn(false))}>
            {t("やめる")}（アドベンチャーを非表示にする）
          </button>
        </p>
      </section>
    </>
  );
}
