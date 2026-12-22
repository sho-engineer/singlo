// 管理画面（role=admin のみ。サーバー側でも毎回確認する）
import React, { useState } from "react";
import { api } from "./api";
import { songs } from "./music";
import { Tabs, Action, Badge, Err, useLoad } from "./ui";
import { TIER_NAME, validGuestSong } from "./accessdefs.js";
import { hits } from "./hits";
const date = (t) => (t ? new Date(t).toLocaleString() : "—");
function Table({ rows, cols }) {
  if (!rows?.length) return <p className="muted">データはありません</p>;
  cols ||= Object.keys(rows[0]);
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c[0] ?? c}>{c[1] ?? c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.id ?? i}>
              {cols.map((c) => {
                const k = c[0] ?? c,
                  v = c[2] ? c[2](r) : r[k];
                return <td key={k}>{React.isValidElement(v) ? v : typeof v === "object" && v !== null ? JSON.stringify(v) : /created|at$|starts|ends/.test(k) && typeof v === "number" ? date(v) : String(v ?? "")}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Admin({ me }) {
  const [tab, setTab] = useState("kpi");
  if (me?.role !== "admin") return <p>管理者だけが使えます。</p>;
  return (
    <>
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          ["kpi", "KPI・原価"],
          ["users", "利用者"],
          ["reports", "通報"],
          ["scores", "採点の確認"],
          ["catalog", "楽曲と権利"],
          ["plans", "プランとゲスト曲"],
          ["cup", "大会"],
          ["ops", "監視・監査・バックアップ"],
        ]}
      />
      {tab === "kpi" && <Kpi />}
      {tab === "users" && <Users />}
      {tab === "reports" && <Reports />}
      {tab === "scores" && <Scores />}
      {tab === "catalog" && <Catalog />}
      {tab === "plans" && <PlanSettings />}
      {tab === "cup" && <Cup />}
      {tab === "ops" && <Ops />}
    </>
  );
}
function Kpi() {
  const [d, err, reload] = useLoad(() => api("/admin/overview"));
  const [unit, setUnit] = useState(null);
  if (!d) return <Err e={err} />;
  const k = d.kpi;
  const tiles = [
    ["利用者", k.users],
    ["うちゲスト", k.guests],
    ["DAU", k.dau],
    ["WAU", k.wau],
    ["MAU", k.mau],
    ["7日の新規", k.signups7],
    ["D1継続率", k.d1Retention == null ? "—（対象なし）" : Math.round(k.d1Retention * 100) + "%"],
    ["7日の採点", k.scores7],
    ["7日の平均点", k.avgScore7 == null ? "—" : k.avgScore7.toFixed(1)],
    ["不正疑い(7日)", k.flagged7],
    ["未対応の通報", k.openReports],
    ["MRR（実課金）", "¥" + k.mrrReal],
    ["MRR（テスト）", "¥" + k.mrrTest],
  ];
  const u = unit || d.costs.unit;
  return (
    <section>
      <div className="kpis">
        {tiles.map(([l, v]) => (
          <div className="kpi" key={l}>
            <small>{l}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      <h4>今月の原価（{d.costs.from} 〜）合計 ¥{d.costs.total}</h4>
      <Table rows={d.costs.lines} cols={[["item", "項目"], ["qty", "量", (r) => r.qty.toFixed(4)], ["unit", "単位"], ["price", "単価(円)"], ["yen", "金額(円)"]]} />
      <h4>単価の設定（目安。実契約の価格に合わせて変更）</h4>
      <div className="row wrap">
        {Object.entries(u).map(([key, v]) => (
          <label key={key}>
            {key} <input type="number" step="0.001" min="0" value={v} onChange={(e) => setUnit({ ...u, [key]: +e.target.value })} />
          </label>
        ))}
      </div>
      <Action run={() => api("/admin/costs", { method: "PUT", body: u }).then(() => (setUnit(null), reload()))}>単価を保存</Action>
    </section>
  );
}
function Users() {
  const [q, setQ] = useState("");
  const [d, err, reload] = useLoad(() => api("/admin/users?q=" + encodeURIComponent(q)), [q]);
  return (
    <section>
      <input aria-label="検索" placeholder="名前で検索" value={q} onChange={(e) => setQ(e.target.value)} />
      <Err e={err} />
      <Table
        rows={d?.users}
        cols={[
          ["name", "名前"],
          ["display", "表示名"],
          ["country", "国"],
          ["role", "権限"],
          ["plan", "プラン"],
          ["guest", "ゲスト", (r) => (r.guest ? "○" : "")],
          ["created", "登録"],
          [
            "banned",
            "状態",
            (r) =>
              r.role === "admin" ? (
                "管理者"
              ) : (
                <Action confirm={r.banned ? "停止を解除しますか？" : "利用を停止しますか？"} run={() => api("/admin/users/" + r.id + "/ban", { method: "POST", body: { ban: !r.banned } }).then(reload)}>
                  {r.banned ? "停止中・解除" : "停止"}
                </Action>
              ),
          ],
        ]}
      />
    </section>
  );
}
function Reports() {
  const [d, err, reload] = useLoad(() => api("/admin/reports"));
  const act = (id, action) => api("/admin/reports/" + id + "/resolve", { method: "POST", body: { action } }).then(reload);
  return (
    <section>
      <Err e={err} />
      <Table
        rows={d?.reports}
        cols={[
          ["created", "日時"],
          ["reporter_name", "通報者"],
          ["target", "対象", (r) => r.target_type + ":" + r.target_id],
          ["reason", "理由"],
          ["status", "状態", (r) => (r.status === "open" ? <Badge kind="warn">未対応</Badge> : r.resolution)],
          [
            "act",
            "対応",
            (r) =>
              r.status === "open" && (
                <span>
                  <Action run={() => act(r.id, "dismiss")}>問題なし</Action> <Action run={() => act(r.id, "hide")}>非表示</Action>{" "}
                  {r.target_type === "user" && (
                    <Action confirm="この利用者を停止しますか？" run={() => act(r.id, "ban")}>
                      停止
                    </Action>
                  )}
                </span>
              ),
          ],
        ]}
      />
    </section>
  );
}
function Scores() {
  const [all, setAll] = useState(false);
  const [d, err, reload] = useLoad(() => api("/admin/scores?flagged=" + (all ? "0" : "1")), [all]);
  return (
    <section>
      <label>
        <input type="checkbox" checked={all} onChange={() => setAll(!all)} /> 不正疑い以外も表示
      </label>
      <Err e={err} />
      <Table
        rows={d?.scores}
        cols={[
          ["created", "日時"],
          ["user", "利用者"],
          ["song", "曲"],
          ["algo", "版"],
          ["total", "点数", (r) => r.total.toFixed(3)],
          ["flag_reason", "理由"],
          [
            "act",
            "対応",
            (r) => (
              <span>
                {r.flagged && <Action run={() => api("/admin/scores/" + r.id, { method: "POST", body: { approve: true } }).then(reload)}>問題なし（ランキングに戻す）</Action>}{" "}
                <Action run={() => api("/admin/scores/" + r.id, { method: "POST", body: { hidden: !r.hidden } }).then(reload)}>{r.hidden ? "再表示" : "非表示"}</Action>
              </span>
            ),
          ],
        ]}
      />
    </section>
  );
}
function Catalog() {
  const [d, err, reload] = useLoad(() => api("/admin/catalog"));
  const [edit, setEdit] = useState(null);
  const toDate = (t) => (t ? new Date(t).toISOString().slice(0, 10) : "");
  return (
    <section>
      <p className="muted">配信できるのは、権利者・許諾範囲・地域・期間が確認できた曲だけです。停止・期間外・地域外の曲は再生も採点もできません。</p>
      <Err e={err} />
      <Table
        rows={d?.songs}
        cols={[
          ["song_key", "キー"],
          ["title", "曲名"],
          ["rights_holder", "権利者"],
          ["license", "許諾"],
          ["regions", "地域", (r) => r.regions.join(",")],
          ["valid", "期間", (r) => (toDate(r.valid_from) || "—") + "〜" + (toDate(r.valid_to) || "—")],
          ["plan", "対象", (r) => TIER_NAME[r.plan]],
          ["status", "状態", (r) => <Badge kind={r.status === "active" ? "ok" : "off"}>{r.status}</Badge>],
          ["e", "", (r) => <button onClick={() => setEdit({ ...r, regionsText: r.regions.join(",") })}>編集</button>],
        ]}
      />
      {edit && (
        <div className="card">
          <h4>{edit.title}</h4>
          <label>
            権利者 <input value={edit.rights_holder || ""} onChange={(e) => setEdit({ ...edit, rights_holder: e.target.value })} />
          </label>
          <label>
            許諾 <input value={edit.license || ""} onChange={(e) => setEdit({ ...edit, license: e.target.value })} />
          </label>
          <label>
            地域（* または JP,US など） <input value={edit.regionsText} onChange={(e) => setEdit({ ...edit, regionsText: e.target.value })} />
          </label>
          <label>
            開始 <input type="date" value={toDate(edit.valid_from)} onChange={(e) => setEdit({ ...edit, valid_from: e.target.value ? Date.parse(e.target.value) : null })} />
          </label>
          <label>
            終了 <input type="date" value={toDate(edit.valid_to)} onChange={(e) => setEdit({ ...edit, valid_to: e.target.value ? Date.parse(e.target.value) + 864e5 - 1 : null })} />
          </label>
          <label>
            状態{" "}
            <select value={edit.status} onChange={(e) => setEdit({ ...edit, status: e.target.value })}>
              <option value="active">active（配信）</option>
              <option value="suspended">suspended（停止）</option>
            </select>
          </label>
          <label>
            歌えるプラン{" "}
            <select value={edit.plan} onChange={(e) => setEdit({ ...edit, plan: e.target.value })}>
              {["free", "plus", "pro", "family"].map((p) => (
                <option key={p} value={p}>
                  {TIER_NAME[p]}
                  {p !== "free" && p !== "family" ? " 以上" : ""}
                </option>
              ))}
            </select>
          </label>
          <fieldset>
            <legend>許諾する利用</legend>
            {d.uses.map((u) => (
              <label key={u}>
                <input type="checkbox" checked={!!edit.permissions[u]} onChange={() => setEdit({ ...edit, permissions: { ...edit.permissions, [u]: !edit.permissions[u] } })} /> {u}
              </label>
            ))}
          </fieldset>
          <Action
            className="primary"
            run={() =>
              api("/admin/catalog/" + edit.song_key, {
                method: "PUT",
                body: { rights_holder: edit.rights_holder, license: edit.license, regions: edit.regionsText.split(",").map((x) => x.trim().toUpperCase()).map((x) => (x === "*" ? "*" : x)), permissions: edit.permissions, status: edit.status, plan: edit.plan, valid_from: edit.valid_from, valid_to: edit.valid_to },
              }).then(() => (setEdit(null), reload()))
            }
          >
            保存
          </Action>{" "}
          <button onClick={() => setEdit(null)}>閉じる</button>
        </div>
      )}
    </section>
  );
}
function Cup() {
  const [f, setF] = useState({ title: "", song: 0, starts: new Date().toISOString().slice(0, 16), days: 7 });
  const [msg, setMsg] = useState("");
  return (
    <section>
      <label>
        大会名 <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="SINGLO カップ" />
      </label>
      <label>
        曲{" "}
        <select value={f.song} onChange={(e) => setF({ ...f, song: +e.target.value })}>
          {songs.map((s) => (
            <option key={s.id} value={s.id}>
              {s.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        開始 <input type="datetime-local" value={f.starts} onChange={(e) => setF({ ...f, starts: e.target.value })} />
      </label>
      <label>
        日数 <input type="number" min="1" max="60" value={f.days} onChange={(e) => setF({ ...f, days: +e.target.value })} />
      </label>
      <Action
        className="primary"
        run={async () => {
          const starts = Date.parse(f.starts);
          await api("/admin/tournaments", { method: "POST", body: { title: f.title || undefined, song_key: "s:" + f.song, starts, ends: starts + f.days * 864e5 } });
          setMsg("作成しました（オンライン → 大会 に表示されます）");
        }}
      >
        大会を作成
      </Action>{" "}
      {msg}
    </section>
  );
}
function Ops() {
  const [audit] = useLoad(() => api("/admin/audit"));
  const [jobs] = useLoad(() => api("/admin/jobs"));
  const [errors] = useLoad(() => api("/admin/errors"));
  const [health] = useLoad(() => fetch("/api/health").then((r) => r.json()));
  const [bk, setBk] = useState("");
  return (
    <section>
      <h4>稼働状況</h4>
      <pre className="small">{JSON.stringify(health, null, 1)}</pre>
      <h4>バックアップ</h4>
      <Action run={() => api("/admin/backup", { method: "POST" }).then((r) => setBk("保存しました: " + r.file))}>今すぐバックアップ</Action> {bk}
      <p className="muted">定期バックアップは scripts/backup.sh を cron などで実行します（README 参照）。</p>
      <h4>サーバーエラー</h4>
      <Table rows={errors?.errors} />
      <h4>ジョブ</h4>
      <Table rows={jobs?.jobs} cols={["id", "type", "status", "attempts", "progress", "error", "created"]} />
      <h4>監査ログ</h4>
      <Table rows={audit?.audit} cols={[["created", "日時"], ["actor_name", "実行者"], ["action", "操作"], ["target", "対象"], ["detail", "詳細"]]} />
    </section>
  );
}

const LIMIT_NAME = { uploadsPerDay: "録音の保存/日", storageMB: "保存容量 MB", trainerPerDay: "AI相談/日", jobsPerDay: "サーバー処理/日", family: "人数" };
function PlanSettings() {
  const [d, err, reload] = useLoad(() => api("/admin/access"));
  const [edit, setEdit] = useState({}); // プラン別の変更中の値
  const [msg, setMsg] = useState("");
  if (!d) return <Err e={err} />;
  const ids = Object.keys(d.plans);
  const val = (p) => edit[p] || d.plans[p];
  const change = (p, x) => setEdit({ ...edit, [p]: { ...val(p), ...x } });
  const all = [
    ...songs.map((s) => ["s:" + s.id, s.title]),
    ...hits.map((h) => ["h:" + h.term, h.title + " / " + h.artist]),
  ];
  return (
    <section>
      <h4>プランの価格・回数・機能</h4>
      <p className="muted">保存するとすぐに反映されます。Stripe の請求額は Stripe 側の価格設定で決まるため、接続後に価格を変える場合は両方を合わせてください。</p>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th />
              {ids.map((p) => (
                <th key={p}>{d.plans[p].name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>月額（円）</td>
              {ids.map((p) => (
                <td key={p}>
                  <input type="number" min="0" aria-label={p + " 月額"} disabled={p === "free"} value={val(p).price} onChange={(e) => change(p, { price: +e.target.value })} />
                </td>
              ))}
            </tr>
            {Object.keys(LIMIT_NAME).map((k) => (
              <tr key={k}>
                <td>{LIMIT_NAME[k]}</td>
                {ids.map((p) => (
                  <td key={p}>
                    <input type="number" min="0" aria-label={p + " " + LIMIT_NAME[k]} value={val(p).limits[k]} onChange={(e) => change(p, { limits: { ...val(p).limits, [k]: +e.target.value } })} />
                  </td>
                ))}
              </tr>
            ))}
            {d.features
              .filter((f) => f.from !== "guest")
              .map((f) => (
                <tr key={f.key}>
                  <td>{f.label}</td>
                  {ids.map((p) => {
                    const on = val(p).features.includes(f.key);
                    return (
                      <td key={p}>
                        <input type="checkbox" aria-label={p + " " + f.label} checked={on} onChange={() => change(p, { features: on ? val(p).features.filter((x) => x !== f.key) : [...val(p).features, f.key] })} />
                      </td>
                    );
                  })}
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <Action
        className="primary"
        disabled={!Object.keys(edit).length}
        run={async () => {
          for (const [p, v] of Object.entries(edit)) await api("/admin/plans/" + p, { method: "PUT", body: { price: v.price, limits: v.limits, features: v.features } });
          setEdit({});
          setMsg("プランを保存しました");
          reload();
        }}
      >
        プランを保存
      </Action>{" "}
      {msg}
      <h4>ゲストが歌える指定曲（枠ごとに最大{d.max}曲）</h4>
      {["categories", "modes"].map((section) =>
        Object.entries(d.guest[section]).map(([name, list]) => (
          <GuestSlot key={section + name} {...{ section, name, list, max: d.max, reload }} options={all.filter(([k]) => validGuestSong(section, name, k))} />
        )),
      )}
    </section>
  );
}
function GuestSlot({ section, name, list, max, options, reload }) {
  const [pick, setPick] = useState(Array.from({ length: max }, (_, i) => list[i] || ""));
  return (
    <div className="row wrap guest-slot">
      <b>{section === "modes" ? "モード: " + name : name}</b>
      {pick.map((v, i) => (
        <select key={i} aria-label={name + " " + (i + 1)} value={v} onChange={(e) => setPick(pick.map((x, j) => (j === i ? e.target.value : x)))}>
          <option value="">（なし）</option>
          {options.map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      ))}
      <Action run={() => api("/admin/guest-songs", { method: "PUT", body: { section, name, songs: pick.filter(Boolean) } }).then(reload)}>保存</Action>
    </div>
  );
}
