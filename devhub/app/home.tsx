"use client";
import { useEffect, useState } from "react";
import type { Task } from "@/lib/types";
import { call, STATUS, usd, when } from "./client";

type Way = { id: string; label: string; note: string; paid: boolean; ready: boolean; why: string; models: string[] };
type Overview = {
  usage: { month: string; model: number; sandbox: number; reserved: number; cap: number };
  caps: { turn: number; task: number; month: number; sandboxHour: number };
  allowPaid: boolean;
  repos: string[];
  agents: Array<{ id: string; label: string; enabled: boolean; billings: Way[] }>;
};

export function Home() {
  const [o, setO] = useState<Overview | null>(null);
  const [tasks, setTasks] = useState<Task[] | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const load = () =>
      Promise.all([call<Overview>("/api/overview"), call<{ tasks: Task[] }>("/api/tasks")])
        .then(([a, b]) => (setO(a), setTasks(b.tasks), setError("")))
        .catch((e) => setError(e.message));
    load();
    const t = setInterval(() => document.visibilityState === "visible" && load(), 8000);
    return () => clearInterval(t);
  }, []);
  const spent = o ? o.usage.model + o.usage.sandbox : 0;
  return (
    <>
      <header className="top">
        <h1>開発管理</h1>
        <button
          className="quiet"
          onClick={() =>
            call("/api/logout", {})
              .then(() => (location.href = "/login"))
              .catch((e) => setError(e.message))
          }
        >
          ログアウト
        </button>
      </header>
      <main className="home">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <section className="tasks">
          <div className="bar">
            <h2>タスク</h2>
            <button className="primary" onClick={() => setOpen(!open)} disabled={!o}>
              {open ? "閉じる" : "新しいタスク"}
            </button>
          </div>
          {open && o && <NewTask o={o} />}
          {tasks?.length === 0 && !open && <p className="empty">まだタスクはありません。</p>}
          <ul className="list">
            {tasks?.map((t) => (
              <li key={t.id}>
                <a href={"/tasks/" + t.id} className="card row">
                  <span className={"dot " + t.status} />
                  <span className="grow">
                    <b>{t.title}</b>
                    <small>
                      {t.repo} ・ {t.base} から
                    </small>
                  </span>
                  <span className="right">
                    {STATUS[t.status]}
                    <small>{when(t.updatedAt)}</small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>
        {o && (
          <section className="side">
            <h2>今月の費用（見積もり）</h2>
            <div className="card">
              <p className="big">
                {usd(spent)} <small>/ 上限 {usd(o.caps.month)}</small>
              </p>
              <progress max={o.caps.month || 1} value={spent + o.usage.reserved} aria-label="今月の費用" />
              <dl>
                <dt>モデル</dt>
                <dd>{usd(o.usage.model)}</dd>
                <dt>サンドボックス</dt>
                <dd>{usd(o.usage.sandbox)}</dd>
                <dt>1回の上限</dt>
                <dd>{usd(o.caps.turn)}</dd>
                <dt>1タスクの上限</dt>
                <dd>{usd(o.caps.task)}</dd>
              </dl>
              <small>トークン数と公開単価からの計算です。請求額は各サービスの画面で確認してください。</small>
            </div>
            <h2>接続</h2>
            <div className="card">
              {o.agents.map((a) => (
                <div key={a.id} className="agent">
                  <b>{a.label}</b> {!a.enabled && <span className="tag">無効</span>}
                  {a.enabled && (
                    <ul>
                      {a.billings.map((b) => (
                        <li key={b.id}>
                          <span className={"tag " + (b.ready ? "ok" : "")}>{b.ready ? "設定済み" : "未接続"}</span> {b.label}
                          {b.why && <small>{b.why}</small>}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
              <p>
                <span className={"tag " + (o.allowPaid ? "warnTag" : "ok")}>{o.allowPaid ? "許可中" : "停止中"}</span> 従量課金の実行
              </p>
            </div>
          </section>
        )}
      </main>
    </>
  );
}

function NewTask({ o }: { o: Overview }) {
  const agents = o.agents.filter((a) => a.enabled);
  const [agent, setAgent] = useState(agents[0]?.id || "");
  const ways = agents.find((a) => a.id === agent)?.billings || [];
  const [billing, setBilling] = useState(ways.find((w) => w.ready)?.id || "");
  const way = ways.find((w) => w.id === billing);
  const [repo, setRepo] = useState(o.repos[0] || "");
  const [branches, setBranches] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!repo) return;
    let live = true;
    setBranches([]);
    call<{ branches: string[] }>("/api/branches?repo=" + encodeURIComponent(repo))
      .then((r) => live && (setBranches(r.branches), setError("")))
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [repo]);
  if (!o.repos.length) return <p className="card warn">操作を許可するリポジトリ（DEVHUB_REPOS）が未設定です。</p>;
  return (
    <form
      className="card form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = Object.fromEntries(new FormData(e.currentTarget));
        setBusy(true);
        setError("");
        try {
          const { task } = await call<{ task: Task }>("/api/tasks", { ...f, agent, billing, repo, costOk: f.costOk === "on" });
          await call(`/api/tasks/${task.id}/prompt`, { prompt: f.prompt }).catch((x) => sessionStorage.setItem("notice", x.message));
          location.href = "/tasks/" + task.id;
        } catch (x) {
          setError((x as Error).message);
          setBusy(false);
        }
      }}
    >
      <label>
        件名
        <input name="title" maxLength={100} required />
      </label>
      <label>
        指示
        <textarea name="prompt" rows={5} maxLength={20000} required />
      </label>
      <div className="two">
        <label>
          リポジトリ
          <select value={repo} onChange={(e) => setRepo(e.target.value)}>
            {o.repos.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <label>
          元にするブランチ
          <select name="base" key={branches.join()} defaultValue={branches.includes("main") ? "main" : branches[0]} required>
            {branches.map((b) => (
              <option key={b}>{b}</option>
            ))}
          </select>
        </label>
        <label>
          AI
          <select value={agent} onChange={(e) => setAgent(e.target.value)}>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          テストのコマンド
          <input name="testCommand" defaultValue="npm test" maxLength={300} />
        </label>
        <label>
          支払い方法
          <select value={billing} onChange={(e) => setBilling(e.target.value)} required>
            <option value="" disabled>
              選んでください
            </option>
            {ways.map((w) => (
              <option key={w.id} value={w.id} disabled={!w.ready}>
                {w.label}
                {w.ready ? "" : "・未接続"}
              </option>
            ))}
          </select>
        </label>
        <label>
          モデル
          <select name="model" key={billing} required>
            {way?.models.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
        </label>
      </div>
      {way && <p className="note">{way.note} 作業場所（Vercel Sandbox）の料金は別にかかることがあります。</p>}
      {way?.paid && (
        <label className="check">
          <input type="checkbox" name="costOk" required /> 1回最大 {usd(o.caps.turn)}、このタスク全体で最大 {usd(o.caps.task)} の追加費用がかかることを確認しました
        </label>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="primary" disabled={busy || !way?.ready || !branches.length}>
        作業を始める
      </button>
    </form>
  );
}
