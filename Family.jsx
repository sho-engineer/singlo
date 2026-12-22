// Family プラン: プロフィールの切り替え、家族対戦、プロフィール別の成長。点数はすべてサーバーが受け付けた採点。
import React, { useState } from "react";
import { api } from "./api";
import { songs } from "./music";
import { Action, Badge, Err, useLoad } from "./ui";
export function Family({ play }) {
  const [data, err, reload] = useLoad(() => api("/family"));
  const [growth, , reloadGrowth] = useLoad(() => api("/family/growth"));
  const [battles, bErr, reloadBattles] = useLoad(() => api("/family/battles"));
  const [active, setActive] = useState(localStorage.profile || "");
  const [name, setName] = useState("");
  const [song, setSong] = useState(0);
  if (!data) return <Err e={err} />;
  const pick = (id) => {
    if (id) localStorage.profile = id;
    else localStorage.removeItem("profile");
    setActive(id);
  };
  const all = () => (reload(), reloadGrowth(), reloadBattles());
  const now = data.people.find((p) => (p.id || "") === active) || data.people[0];
  return (
    <section className="family">
      <h3>いま歌う人</h3>
      <div className="swatches">
        {data.people.map((p) => (
          <button key={p.id || "self"} className={now === p ? "on" : ""} aria-pressed={now === p} onClick={() => pick(p.id || "")}>
            {p.name}
          </button>
        ))}
      </div>
      <p className="muted">このあと歌った記録は「{now.name}」につきます。本人を含めて{data.max}人まで。</p>
      <div className="row wrap">
        <input aria-label="新しいプロフィール" placeholder="名前" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} />
        <Action disabled={!name.trim()} run={() => api("/family/profiles", { method: "POST", body: { name } }).then(() => (setName(""), all()))}>
          プロフィールを追加
        </Action>
        {now.id && (
          <Action confirm={`「${now.name}」のプロフィールと、その採点記録を削除しますか？`} run={() => api("/family/profiles/" + now.id, { method: "DELETE" }).then(() => (pick(""), all()))}>
            「{now.name}」を削除
          </Action>
        )}
      </div>
      <h3>家族対戦</h3>
      <div className="row wrap">
        <select aria-label="対戦の曲" value={song} onChange={(e) => setSong(+e.target.value)}>
          {songs.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
        <Action run={() => api("/family/battles", { method: "POST", body: { song_key: "s:" + song } }).then(reloadBattles)}>対戦を始める（24時間）</Action>
      </div>
      <Err e={bErr} />
      {battles?.battles.map((b) => (
        <div className="card" key={b.id}>
          <b>{b.song}</b> {b.open ? <Badge>開催中</Badge> : <Badge kind="off">終了</Badge>}
          <ol className="standings">
            {b.standings.map((p) => (
              <li key={p.id || "self"}>
                {p.name} <b>{p.best == null ? "まだ歌っていません" : p.best.toFixed(3)}</b>
              </li>
            ))}
          </ol>
          {b.open && (
            <button className="primary" onClick={() => play(songs[+b.song_key.slice(2)], { mode: "family", onDone: all })}>
              {now.name}が歌う
            </button>
          )}
        </div>
      ))}
      <h3>家族の成長</h3>
      {growth?.growth.map((p) => (
        <div className="card" key={p.id || "self"}>
          <b>{p.name}</b> ・ {p.runs}回 {p.best != null && "・ 最高 " + p.best.toFixed(1)}
          {p.before == null ? (
            <p className="muted">2回以上歌うと、最初と最近を比べられます。</p>
          ) : (
            <p>
              最初 {p.before.toFixed(1)} → 最近 <b>{p.after.toFixed(1)}</b>
            </p>
          )}
          {p.weeks.map((w) => (
            <div className="growth-row" key={w.week}>
              <small>{w.week}</small>
              <progress max="100" value={w.average} />
              <small>
                {w.average.toFixed(1)}（{w.runs}回）
              </small>
            </div>
          ))}
        </div>
      ))}
    </section>
  );
}
