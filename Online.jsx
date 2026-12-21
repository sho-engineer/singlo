// オンライン: プロフィール・フレンド・ランキング・対戦（非同期）・デュエット・大会・部屋（リアルタイム）
// 表示する利用者・点数はすべてサーバーの実データ。ダミーは出さない（記録がなければ「まだ記録がありません」）。
import React, { useState } from "react";
import { get } from "idb-keyval";
import { api } from "./api";
import { songs } from "./music";
import { Tabs, Badge, Err, Action, useLoad, COUNTRIES, flag } from "./ui";
import { Avatar3D, AvatarEditor } from "./Avatar";
import { RoomHost } from "./Rooms";
import { Consent } from "./Legal";

export function Online({ t, config, me, refreshMe, play, live, name, history, openAccount, tab: current, onTab }) {
  const tab = current || "profile",
    setTab = onTab;
  if (config && !config.online)
    return (
      <section>
        <Badge kind="off">{t("サーバー未接続")}</Badge>
        <p>{t("この機能はサーバー（npm start）で動かしたときに使えます。今の接続先ではオンライン機能が見つかりません。")}</p>
        <RoomNote t={t} />
      </section>
    );
  if (me === undefined || !config) return <p>…</p>;
  if (!me)
    return (
      <section>
        <p>オンライン機能（ランキング・対戦・フレンド）を使うにはアカウントが必要です。通常のカラオケはログインなしで使えます。</p>
        <Action className="primary" run={async () => (await api("/guest", { method: "POST" }), refreshMe())}>
          {t("ゲストで始める")}
        </Action>{" "}
        <button onClick={openAccount}>{t("ログインして始める")}</button>
        <p className="muted">ゲストは録音のアップロードができません。あとから名前とパスワードを付けて通常のアカウントにできます。</p>
      </section>
    );
  if (me.needsConsent) return <Consent t={t} done={refreshMe} />;
  const tabs = [
    ["profile", t("プロフィール")],
    ["friends", t("フレンド")],
    ["rank", t("ランキング")],
    ["battle", t("対戦")],
    ["duet", t("デュエット")],
    ["cup", t("大会")],
    ["room", t("ルーム")],
  ];
  return (
    <>
      <Tabs items={tabs} value={tab} onChange={setTab} />
      {tab === "profile" && <Profile t={t} me={me} refreshMe={refreshMe} />}
      {tab === "friends" && <Friends t={t} />}
      {tab === "rank" && <Rankings t={t} me={me} config={config} />}
      {tab === "battle" && <Battles t={t} me={me} play={play} />}
      {tab === "duet" && <Duets t={t} me={me} history={history} />}
      {tab === "cup" && <Cups t={t} play={play} />}
      {tab === "room" && <RoomHost live={live} name={name} t={t} />}
    </>
  );
}
function RoomNote({ t }) {
  return <p className="muted">ルーム（スマホをマイク・リモコンにする機能）も、サーバーで動かしたときに使えます。</p>;
}

function Profile({ t, me, refreshMe }) {
  const [p, setP] = useState({ display: me.display, country: me.country || "JP", bio: me.bio || "", avatar: me.avatar, locale: me.locale, visibility: me.visibility || "public" });
  const [up, setUp] = useState({ name: "", password: "" });
  const [msg, setMsg] = useState("");
  return (
    <section className="profile-online">
      <div className="row wrap">
        <Avatar3D avatar={p.avatar} />
        <div>
          <h3>
            {me.display} <small>@{me.name}</small> {me.guest && <Badge kind="warn">ゲスト</Badge>}
          </h3>
          <p>
            Lv. {me.level ?? 1} ・ {t("フレンドコード")} <code>{me.friendCode}</code> ・ プラン {me.plan}
          </p>
        </div>
      </div>
      <AvatarEditor value={p.avatar} onChange={(avatar) => setP({ ...p, avatar })} />
      <label>
        {t("表示名")} <input value={p.display} maxLength={20} onChange={(e) => setP({ ...p, display: e.target.value })} />
      </label>
      <label>
        {t("国")}{" "}
        <select value={p.country} onChange={(e) => setP({ ...p, country: e.target.value })}>
          {COUNTRIES.map((c) => (
            <option key={c} value={c}>
              {flag(c)} {c}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("自己紹介")} <textarea value={p.bio} maxLength={160} onChange={(e) => setP({ ...p, bio: e.target.value })} />
      </label>
      <label>
        {t("公開範囲")}（プロフィールと新しい記録）{" "}
        <select value={p.visibility} onChange={(e) => setP({ ...p, visibility: e.target.value })}>
          <option value="public">{t("公開")}</option>
          <option value="unlisted">{t("限定公開")}（ランキングに出さない）</option>
          <option value="private">{t("非公開")}</option>
        </select>
      </label>
      <label>
        言語 / Language{" "}
        <select value={p.locale} onChange={(e) => setP({ ...p, locale: e.target.value })}>
          <option value="ja">日本語</option>
          <option value="en">English</option>
        </select>
      </label>
      <Action
        className="primary"
        run={async () => {
          await api("/me/profile", { method: "PUT", body: p });
          setMsg("保存しました");
          refreshMe();
        }}
      >
        {t("保存")}
      </Action>{" "}
      {msg}
      {me.guest && (
        <div className="card">
          <h4>通常のアカウントにする</h4>
          <input placeholder="ユーザー名（3〜20文字）" value={up.name} onChange={(e) => setUp({ ...up, name: e.target.value })} />
          <input type="password" placeholder="パスワード（8文字以上）" value={up.password} onChange={(e) => setUp({ ...up, password: e.target.value })} />
          <Action run={async () => (await api("/guest/upgrade", { method: "POST", body: up }), refreshMe())}>登録</Action>
        </div>
      )}
    </section>
  );
}

function Friends({ t }) {
  const [data, err, reload] = useLoad(() => api("/friends"));
  const [blocks, , reloadBlocks] = useLoad(() => api("/blocks"));
  const [code, setCode] = useState("");
  const [block, setBlock] = useState("");
  const post = (path, body) => api(path, { method: "POST", body }).then(reload);
  return (
    <section>
      <Err e={err} />
      <p>
        {t("フレンドコード")} <code>{data?.code}</code>（相手に伝えると申請してもらえます）
      </p>
      <input aria-label="フレンドコードまたはユーザー名" placeholder="コード または ユーザー名" value={code} onChange={(e) => setCode(e.target.value)} />
      <Action run={() => post("/friends/request", /^[0-9A-F]{10}$/i.test(code) ? { code } : { name: code }).then(() => setCode(""))}>{t("申請")}</Action>
      {data?.incoming?.length > 0 && <h4>届いた申請</h4>}
      {data?.incoming?.map((u) => (
        <div className="row" key={u.name}>
          {u.display} @{u.name} <Action run={() => post("/friends/accept", { name: u.name })}>{t("承認")}</Action>
          <Action run={() => post("/friends/remove", { name: u.name })}>{t("削除")}</Action>
        </div>
      ))}
      {data?.outgoing?.length > 0 && <h4>送った申請</h4>}
      {data?.outgoing?.map((u) => (
        <div className="row" key={u.name}>
          {u.display} @{u.name} <Badge kind="warn">{t("待機中")}</Badge> <Action run={() => post("/friends/remove", { name: u.name })}>取り消す</Action>
        </div>
      ))}
      <h4>{t("フレンド")}</h4>
      {data?.friends?.length ? (
        data.friends.map((u) => (
          <div className="row" key={u.name}>
            {flag(u.country)} {u.display} @{u.name} Lv.{u.level ?? 1}
            <Action confirm="フレンドを解除しますか？" run={() => post("/friends/remove", { name: u.name })}>
              {t("削除")}
            </Action>
          </div>
        ))
      ) : (
        <p className="muted">まだフレンドがいません</p>
      )}
      <h4>{t("ブロック")}</h4>
      <p className="muted">ブロックした相手とは、ランキング・プロフィール・対戦・デュエットでお互いに表示されなくなります。</p>
      <input aria-label="ブロックするユーザー名" value={block} onChange={(e) => setBlock(e.target.value)} placeholder="ユーザー名" />
      <Action run={() => api("/blocks", { method: "POST", body: { name: block } }).then(() => (setBlock(""), reloadBlocks(), reload()))}>{t("ブロック")}</Action>
      {blocks?.blocks?.map((b) => (
        <div className="row" key={b}>
          {b} <Action run={() => api("/blocks/" + encodeURIComponent(b), { method: "DELETE" }).then(reloadBlocks)}>{t("ブロック解除")}</Action>
        </div>
      ))}
    </section>
  );
}

function Rankings({ t, me, config }) {
  const [q, setQ] = useState({ scope: "world", period: "week", song: "", country: me.country || "JP", algo: config.algo?.current || "1.1" });
  const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v)).toString();
  const [data, err] = useLoad(() => api("/rankings?" + qs), [qs]);
  const sel = (k, opts) => (
    <select aria-label={k} value={q[k]} onChange={(e) => setQ({ ...q, [k]: e.target.value })}>
      {opts.map(([v, l]) => (
        <option key={v} value={v}>
          {l}
        </option>
      ))}
    </select>
  );
  return (
    <section>
      <div className="row wrap">
        {sel("scope", [["world", t("世界")], ["country", t("国別")], ["friends", t("フレンド")]])}
        {q.scope === "country" && sel("country", COUNTRIES.map((c) => [c, flag(c) + " " + c]))}
        {sel("period", [["week", t("週間")], ["month", t("月間")], ["all", t("全期間")]])}
        {sel("song", [["", t("すべての曲")], ...songs.map((s) => ["s:" + s.id, s.title])])}
        {sel("algo", Object.entries(config.algo?.versions || { "1.1": "1.1" }).map(([k]) => [k, "採点 v" + k]))}
      </div>
      <p className="muted">検算に通り、不正の疑いがなく、公開の記録だけを、各自のベストで並べます。採点の版が違う記録は比べません。</p>
      <Err e={err} />
      {data?.entries?.length ? (
        <ol className="ranking">
          {data.entries.map((e) => (
            <li key={e.user.name + e.song_key}>
              <b>{e.rank}</b> {flag(e.user.country)} {e.user.display} {e.user.guest && <Badge kind="warn">ゲスト</Badge>}
              {!q.song && <small> ・ {e.song}</small>}
              <span className="score">{e.total.toFixed(3)}</span>
              {e.user.name !== me.name && (
                <button
                  className="link"
                  onClick={async () => {
                    const reason = prompt("通報の理由（不正な点数・不適切な名前など）");
                    if (reason) await api("/reports", { method: "POST", body: { target_type: "user", target_id: e.user.name, reason } }).then(() => alert("通報しました。運営が確認します。"), (x) => alert(x.message));
                  }}
                >
                  通報
                </button>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <p>{t("まだ記録がありません")}</p>
      )}
    </section>
  );
}

function Battles({ t, me, play }) {
  const [data, err, reload] = useLoad(() => api("/battles"));
  const [mine] = useLoad(() => api("/scores/mine"));
  const [pick, setPick] = useState("");
  const [opp, setOpp] = useState("");
  const [msg, setMsg] = useState("");
  const usable = (mine?.scores || []).filter((s) => !s.flagged && s.mode !== "practice");
  return (
    <section>
      <p className="muted">非同期対戦: 自分の記録で挑戦状を出し、相手はあとから同じ曲・同じキー・同じ速さ・同じ採点の版で歌って応えます。リアルタイム対戦は「ルーム」タブです。</p>
      <h4>挑戦状を出す</h4>
      {usable.length ? (
        <>
          <select aria-label="自分の記録" value={pick} onChange={(e) => setPick(e.target.value)}>
            <option value="">記録を選ぶ</option>
            {usable.slice(0, 50).map((s) => (
              <option key={s.id} value={s.id}>
                {songs[+s.song_key.slice(2)]?.title} ・ {s.total.toFixed(3)} ・ v{s.algo} ・ {new Date(s.created).toLocaleDateString()}
              </option>
            ))}
          </select>
          <input aria-label="相手" placeholder="相手のユーザー名（空なら誰でも）" value={opp} onChange={(e) => setOpp(e.target.value)} />
          <Action disabled={!pick} run={() => api("/battles", { method: "POST", body: { score_id: pick, opponent: opp || undefined } }).then(() => (setPick(""), reload()))}>
            {t("挑戦する")}
          </Action>
        </>
      ) : (
        <p className="muted">ログイン中に通しで歌った記録があると挑戦状を出せます。</p>
      )}
      <Err e={err} />
      {msg && <p>{msg}</p>}
      <h4>対戦一覧</h4>
      {data?.battles?.length ? (
        data.battles.map((b) => {
          const iAmCreator = b.creator?.name === me.name;
          const canAnswer = b.status === "open" && !iAmCreator && (!b.opponent || b.opponent.name === me.name);
          return (
            <div className="card battle" key={b.id}>
              <b>{b.song}</b> <small>v{b.algo} ・ キー {b.key_shift >= 0 ? "+" : ""}{b.key_shift} ・ 速さ {Math.round(b.speed * 100)}%</small>
              <div>
                {b.creator.display} {b.creator.total?.toFixed(3)} vs {b.opponent ? b.opponent.display + " " + (b.opponent.total?.toFixed(3) ?? "—") : "（だれでも）"}
              </div>
              {b.status === "done" ? (
                <Badge kind={b.draw ? "warn" : b.winner === me.name ? "ok" : "off"}>{b.draw ? t("引き分け") : b.winner === me.name ? t("勝ち") : b.mine ? t("負け") : b.winner + " の勝ち"}</Badge>
              ) : (
                <Badge kind="warn">{t("待機中")}</Badge>
              )}
              {canAnswer && (
                <button
                  className="primary"
                  onClick={() =>
                    play(songs[+b.song_key.slice(2)], {
                      key: b.key_shift,
                      tempo: b.speed,
                      mode: "battle",
                      onDone: async (r, submitted) => {
                        if (!submitted?.score) return setMsg("この歌唱は記録されなかったため、対戦に使えません（" + (r.server || "通しで歌ってください") + "）");
                        try {
                          const res = await api("/battles/" + b.id + "/answer", { method: "POST", body: { score_id: submitted.score.id } });
                          setMsg(res.draw ? "引き分け" : res.winner === me.name ? "勝ちました！" : "負けました");
                        } catch (e) {
                          setMsg(e.message);
                        }
                        reload();
                      },
                    })
                  }
                >
                  {t("歌って応える")}
                </button>
              )}
            </div>
          );
        })
      ) : (
        <p>{t("まだ記録がありません")}</p>
      )}
    </section>
  );
}

// 録音のアップロード（原音か加工後かを区別して送る）
export async function uploadTake(blob, { sid, kind = "take", processed = false, source = "", visibility = "private" }) {
  return api("/media", {
    method: "POST",
    body: blob,
    headers: { "Content-Type": blob.type || "audio/webm", "X-Song": "s:" + sid, "X-Kind": kind, "X-Processed": processed ? "1" : "0", "X-Source": source, "X-Visibility": visibility },
  });
}
function Duets({ t, me, history }) {
  const [data, err, reload] = useLoad(() => api("/duets"));
  const [media, mErr, reloadMedia] = useLoad(() => api("/media"));
  const takes = history.filter((h) => h.record && typeof h.sid === "number" && songs[h.sid]);
  const [take, setTake] = useState("");
  const [vis, setVis] = useState("unlisted");
  const [joinTake, setJoinTake] = useState({});
  const blobOf = async (id) => {
    const b = await get(+id);
    if (!b) throw Error("この端末に録音が見つかりません");
    return b;
  };
  return (
    <section>
      <p className="muted">非同期デュエット: 片方のパートを録音して公開し、相手があとから同じ曲で自分のパートを録音して重ねます。</p>
      {me.guest && <p className="error">ゲストは録音をアップロードできません（プロフィールから通常のアカウントにできます）。</p>}
      <h4>デュエットを始める</h4>
      {takes.length ? (
        <div className="row wrap">
          <select aria-label="録音" value={take} onChange={(e) => setTake(e.target.value)}>
            <option value="">録音を選ぶ</option>
            {takes.map((h) => (
              <option key={h.id} value={h.id}>
                {songs[h.sid].title} ・ {new Date(h.id).toLocaleString()}
              </option>
            ))}
          </select>
          <select aria-label={t("公開範囲")} value={vis} onChange={(e) => setVis(e.target.value)}>
            <option value="unlisted">{t("限定公開")}（リンクを知っている人）</option>
            <option value="public">{t("公開")}（募集一覧に出す）</option>
          </select>
          <Action
            disabled={!take || me.guest}
            run={async () => {
              const h = takes.find((x) => x.id === +take);
              const m = await uploadTake(await blobOf(take), { sid: h.sid, kind: "duet" });
              const d = await api("/duets", { method: "POST", body: { part_a: m.id, visibility: vis } });
              await navigator.clipboard?.writeText(location.origin + "/#duet=" + d.token).catch(() => {});
              reload();
              reloadMedia();
            }}
          >
            アップロードして募集
          </Action>
        </div>
      ) : (
        <p className="muted">曲の画面で「録音して歌う」を使うと、ここで選べます。</p>
      )}
      <Err e={err} />
      {[["mine", "自分のデュエット"], ["open", "参加募集中"]].map(([k, label]) => (
        <div key={k}>
          <h4>{label}</h4>
          {data?.[k]?.length ? (
            data[k].map((d) => (
              <DuetCard key={d.id} d={d} takes={takes.filter((h) => "s:" + h.sid === d.song_key)} joinTake={joinTake[d.id] || ""} setJoinTake={(v) => setJoinTake({ ...joinTake, [d.id]: v })} me={me} join={async (id) => {
                const h = takes.find((x) => x.id === +id);
                const m = await uploadTake(await blobOf(id), { sid: h.sid, kind: "duet" });
                await api("/duets/" + d.token + "/join", { method: "POST", body: { part_b: m.id } });
                reload();
                reloadMedia();
              }} />
            ))
          ) : (
            <p className="muted">{t("まだ記録がありません")}</p>
          )}
        </div>
      ))}
      <h4>アップロードした録音と公開範囲</h4>
      <Err e={mErr} />
      {media?.media?.map((m) => (
        <div className="row wrap" key={m.id}>
          <audio controls preload="none" src={m.url} />
          {m.song} {m.processed ? <Badge kind="warn">加工後（{m.source || "加工"}）</Badge> : <Badge>原音</Badge>}
          <select
            aria-label="公開範囲"
            value={m.visibility}
            onChange={async (e) => {
              await api("/media/" + m.id, { method: "PUT", body: { visibility: e.target.value } });
              reloadMedia();
            }}
          >
            <option value="private">{t("非公開")}</option>
            <option value="unlisted">{t("限定公開")}</option>
            <option value="public">{t("公開")}</option>
          </select>
          {m.visibility === "unlisted" && <code className="small">{location.origin + m.url}</code>}
          <Action confirm="この録音をサーバーから削除しますか？" run={() => api("/media/" + m.id, { method: "DELETE" }).then(reloadMedia)}>
            {t("削除")}
          </Action>
        </div>
      ))}
    </section>
  );
}
function DuetCard({ d, takes, join, joinTake, setJoinTake, me }) {
  const refs = [React.useRef(), React.useRef()];
  return (
    <div className="card">
      <b>{d.song}</b> ・ {d.a.user?.display || d.a.user?.name} {d.b ? "× " + (d.b.user?.display || d.b.user?.name) : "（相手募集中）"}
      <div className="row wrap">
        {d.a.part && <audio ref={refs[0]} controls preload="none" src={d.a.part.url} />}
        {d.b?.part && <audio ref={refs[1]} controls preload="none" src={d.b.part.url} />}
        {d.complete && (
          <button
            onClick={() => {
              refs.forEach((r) => r.current && (r.current.currentTime = 0));
              refs.forEach((r) => r.current?.play());
            }}
          >
            2人で同時に再生
          </button>
        )}
      </div>
      {!d.complete && !d.mine && (
        <div className="row wrap">
          {takes.length ? (
            <>
              <select aria-label="参加する録音" value={joinTake} onChange={(e) => setJoinTake(e.target.value)}>
                <option value="">同じ曲の自分の録音を選ぶ</option>
                {takes.map((h) => (
                  <option key={h.id} value={h.id}>
                    {new Date(h.id).toLocaleString()}
                  </option>
                ))}
              </select>
              <Action disabled={!joinTake || me.guest} run={() => join(joinTake)}>
                参加する
              </Action>
            </>
          ) : (
            <span className="muted">この曲を「録音して歌う」と参加できます</span>
          )}
        </div>
      )}
      {d.mine && !d.complete && <code className="small">{location.origin + "/#duet=" + d.token}</code>}
    </div>
  );
}

function Cups({ t, play }) {
  const [data, err] = useLoad(() => api("/tournaments"));
  return (
    <section>
      <p className="muted">世界大会と国別対抗。期間中に指定曲を通しで歌った公開記録の自己ベストで競います。国別は各国の上位5人の平均です。</p>
      <Err e={err} />
      {data?.tournaments?.length ? (
        data.tournaments.map((x) => (
          <div className="card" key={x.id}>
            <h4>
              {x.title} <Badge kind={x.status === "live" ? "ok" : "off"}>{{ live: "開催中", upcoming: "開催前", finished: "終了" }[x.status] || x.status}</Badge>
            </h4>
            <p>
              {x.song} ・ v{x.algo} ・ {new Date(x.starts).toLocaleString()} 〜 {new Date(x.ends).toLocaleString()}
            </p>
            {x.status === "live" && songs[+x.song_key.slice(2)] && (
              <button className="primary" onClick={() => play(songs[+x.song_key.slice(2)], { mode: "tournament" })}>
                この曲で参加
              </button>
            )}
            <div className="row wrap cup">
              <ol>
                {x.players.slice(0, 10).map((p) => (
                  <li key={p.user.name}>
                    {flag(p.user.country)} {p.user.display} <b>{p.total.toFixed(3)}</b>
                  </li>
                ))}
              </ol>
              <ol>
                {x.countries.map((c) => (
                  <li key={c.country}>
                    {flag(c.country)} {c.country} <b>{c.score.toFixed(3)}</b> <small>{c.players}人</small>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        ))
      ) : (
        <p>開催中・予定の大会はありません（大会は管理画面から作成します）。</p>
      )}
    </section>
  );
}
