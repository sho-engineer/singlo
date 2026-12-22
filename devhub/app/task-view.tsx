"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Ev, Task } from "@/lib/types";
import { call, STATUS, usd, when } from "./client";

const REVIEW = "ここまでの変更をレビューしてください。ファイルは変更しないでください。不具合、危険な点、テストが足りない点を、重要な順にファイル名と行番号つきで挙げてください。問題がなければ、そう書いてください。";

export function TaskView({ id }: { id: string }) {
  const [d, setD] = useState<{ task: Task; turns: Ev[][]; diff: string | null } | null>(null);
  const [live, setLive] = useState<Ev[]>([]);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"log" | "diff" | "test">("log");
  const [busy, setBusy] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const load = useCallback(() => call<NonNullable<typeof d>>("/api/tasks/" + id).then((x) => (setD(x), x)), [id]);
  useEffect(() => {
    const n = sessionStorage.getItem("notice");
    if (n) setError(n);
    sessionStorage.removeItem("notice");
    load().catch((e) => setError(e.message));
  }, [load]);

  const running = d?.task.status === "running";
  const turn = d?.task.turn;
  useEffect(() => {
    if (!running) return;
    let stop = false;
    let es: EventSource | null = null;
    let timer: ReturnType<typeof setTimeout>;
    const again = async () => {
      es?.close();
      if (stop) return;
      const x = await load().catch(() => null);
      if (!stop && (!x || x.task.status === "running")) timer = setTimeout(open, 1500);
    };
    const open = () => {
      let list: Ev[] = [];
      es = new EventSource(`/api/tasks/${id}/stream`);
      es.addEventListener("start", () => setLink("接続中"));
      es.addEventListener("ev", (m) => {
        const e = JSON.parse(m.data) as Ev;
        const last = list.at(-1);
        list = last && (e.t === "text" || e.t === "think") && last.t === e.t ? [...list.slice(0, -1), { ...last, text: last.text + e.text }] : [...list, e];
        setLive(list);
      });
      es.addEventListener("end", () => (setLink("結果をまとめています"), again()));
      es.addEventListener("cut", again);
      es.onerror = () => (setLink("つなぎ直しています"), again());
    };
    open();
    return () => {
      stop = true;
      clearTimeout(timer);
      es?.close();
      setLive([]);
      setLink("");
    };
  }, [running, turn, id, load]);
  useEffect(() => {
    if (live.length) end.current?.scrollIntoView({ block: "nearest" });
  }, [live]);

  if (!d) return <main className="task">{error ? <p className="error">{error}</p> : <p className="empty">読み込み中</p>}</main>;
  const { task: t, turns, diff } = d;
  const act = async (action: string, body: object = {}) => {
    setBusy(action);
    setError("");
    try {
      await call(`/api/tasks/${id}/${action}`, body);
      await load();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy("");
    }
  };
  const stopped = t.status === "paused" || t.status === "budget";
  return (
    <>
      <header className="top">
        <a href="/" aria-label="一覧へ戻る" className="back">
          ←
        </a>
        <h1>{t.title}</h1>
        <span className={"state " + t.status}>{STATUS[t.status]}</span>
      </header>
      <main className="task">
        <p className="meta">
          {t.repo} ・ {t.base} → <code>{t.branch}</code>
        </p>
        <p className="meta">
          {t.model} ・ {t.billing === "chatgpt" ? "ChatGPT の利用枠" : usd(t.usage.modelUsd)}
          {t.usage.sandboxUsd > 0 && " ＋ 作業場所 " + usd(t.usage.sandboxUsd)} ・ {(t.usage.input + t.usage.output).toLocaleString()} トークン
        </p>
        {t.pr && (
          <p className="card okBox">
            下書きのPRを作りました: <a href={t.pr.url}>#{t.pr.number}</a>
          </p>
        )}
        {(error || t.error) && (
          <p className="error" role="alert">
            {error || t.error}
          </p>
        )}
        <div className="tabs" role="tablist">
          {(
            [
              ["log", "経過"],
              ["diff", `変更 ${t.files.length}`],
              ["test", t.test ? (t.test.exitCode === 0 ? "テスト 成功" : "テスト 失敗") : "テスト"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
              {l}
            </button>
          ))}
        </div>
        {tab === "log" && (
          <div className="log">
            {turns.map((ev, i) => (
              <Turn key={i} events={running && i === turns.length - 1 ? [...ev.filter((e) => e.t === "user"), ...live] : ev} />
            ))}
            {running && <p className="pulse">{link || "準備しています"}</p>}
            <div ref={end} />
          </div>
        )}
        {tab === "diff" && <Diff task={t} diff={diff} />}
        {tab === "test" && (
          <div>
            {t.test ? (
              <>
                <p>
                  <span className={"tag " + (t.test.exitCode === 0 ? "ok" : "bad")}>{t.test.exitCode === 0 ? "成功" : "失敗"}</span> <code>{t.test.command}</code> ・ {(t.test.ms / 1000).toFixed(1)}秒 ・ {when(t.test.at)}
                </p>
                {t.test.diffHash !== t.diffHash && <p className="warn">このテストのあとに変更があります。</p>}
                <pre className="out">{t.test.output || "（出力なし）"}</pre>
              </>
            ) : (
              <p className="empty">まだ実行していません。</p>
            )}
            {t.testCommand && ["review", "failed"].includes(t.status) && (
              <button disabled={!!busy} onClick={() => act("test")}>
                {busy === "test" ? "実行中" : "テストを実行"}
              </button>
            )}
          </div>
        )}
        {t.status === "review" && t.files.length > 0 && !t.pr && <Approve task={t} busy={busy} act={act} />}
      </main>
      {t.status !== "closed" && (
        <footer className="dock">
          {stopped ? (
            <div className="acts">
              <button className="primary" disabled={!!busy} onClick={() => act("resume")}>
                再開
              </button>
              <button disabled={!!busy} onClick={() => act("cancel")}>
                取り消し
              </button>
            </div>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                if (await act("prompt", { prompt: new FormData(f).get("prompt") })) f.reset();
              }}
            >
              <textarea name="prompt" rows={2} required maxLength={20000} placeholder={running ? "作業中のAIに追加で伝える" : "次の指示"} aria-label="指示" />
              <div className="acts">
                <button className="primary" disabled={!!busy}>
                  送る
                </button>
                {running ? (
                  <>
                    <button type="button" disabled={!!busy} onClick={() => act("pause")}>
                      中断
                    </button>
                    <button type="button" disabled={!!busy} onClick={() => act("cancel")}>
                      取り消し
                    </button>
                  </>
                ) : (
                  <>
                    {t.files.length > 0 && (
                      <button type="button" disabled={!!busy} onClick={() => act("prompt", { prompt: REVIEW })}>
                        レビュー
                      </button>
                    )}
                    <button type="button" className="quiet" disabled={!!busy} onClick={() => confirm("作業場所を消して、このタスクを終了しますか？記録は残ります。") && act("close")}>
                      終了
                    </button>
                  </>
                )}
              </div>
            </form>
          )}
        </footer>
      )}
    </>
  );
}

function Turn({ events }: { events: Ev[] }) {
  const results = new Map(events.filter((e): e is Extract<Ev, { t: "result" }> => e.t === "result").map((e) => [e.id, e]));
  return (
    <section className="turn">
      {events.map((e, i) => {
        if (e.t === "user") return <p key={i} className="me">{e.text}</p>;
        if (e.t === "text") return <p key={i} className="ai">{e.text}</p>;
        if (e.t === "note") return <p key={i} className="note">{e.text}</p>;
        if (e.t === "error") return <p key={i} className="error">{e.text}</p>;
        if (e.t === "think")
          return (
            <details key={i} className="think">
              <summary>考えていること</summary>
              {e.text}
            </details>
          );
        if (e.t === "tool") {
          const r = results.get(e.id);
          return (
            <details key={i} className="tool">
              <summary>
                <span className={"dot " + (r ? (r.ok ? "review" : "failed") : "running")} />
                <code>{e.input.split("\n")[0]!.slice(0, 160)}</code>
              </summary>
              <pre>{e.input}</pre>
              {r && <pre className="out">{r.output || "（出力なし）"}</pre>}
            </details>
          );
        }
        return null;
      })}
    </section>
  );
}

function Diff({ task, diff }: { task: Task; diff: string | null }) {
  if (!task.files.length) return <p className="empty">まだ変更はありません。</p>;
  const parts = (diff || "").split(/^(?=diff --git )/m).filter(Boolean);
  return (
    <div className="diffs">
      {task.files.map((f) => {
        const body = parts.find((p) => p.includes("\n+++ b/" + f.path + "\n") || p.includes("\n--- a/" + f.path + "\n") || p.startsWith(`diff --git a/${f.path} b/${f.path}\n`) || p.includes("\n+++ b/" + f.path + "\t"));
        return (
          <details key={f.path} open={task.files.length < 6}>
            <summary>
              <span className={"mark " + f.status}>{{ A: "追加", M: "変更", D: "削除" }[f.status]}</span>
              <code>{f.path}</code>
              <small>
                +{f.add} −{f.del}
              </small>
            </summary>
            {body ? (
              <pre className="diff">
                {body
                  .split("\n")
                  .filter((l) => !/^(diff --git|index |--- |\+\+\+ |new file|deleted file|old mode|new mode)/.test(l))
                  .map((l, i) => (
                    <span key={i} className={l[0] === "+" ? "add" : l[0] === "-" ? "del" : l.startsWith("@@") ? "hunk" : ""}>
                      {l + "\n"}
                    </span>
                  ))}
              </pre>
            ) : (
              <p className="note">{f.binary ? "文字ではないファイルです。" : "中身を表示できません（大きすぎる差分など）。"}</p>
            )}
          </details>
        );
      })}
    </div>
  );
}

function Approve({ task: t, busy, act }: { task: Task; busy: string; act: (a: string, b?: object) => Promise<boolean> }) {
  const passed = t.test?.exitCode === 0 && t.test.diffHash === t.diffHash;
  const ci = t.files.filter((f) => /^\.github\/|package\.json$|vercel\.(json|ts)$/.test(f.path));
  return (
    <form
      className="card form approve"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        void act("pr", { title: f.get("title"), body: f.get("body"), diffHash: t.diffHash, withoutTests: f.get("withoutTests") === "on" });
      }}
    >
      <h2>承認してPRを作る</h2>
      {t.secrets.length > 0 && <p className="error">鍵らしき文字列があるため、PRにできません: {t.secrets.join("、")}</p>}
      {ci.length > 0 && <p className="warn">自動実行や依存関係に関わるファイルが変わっています: {ci.map((f) => f.path).join("、")}</p>}
      <label>
        件名
        <input name="title" defaultValue={t.title} maxLength={100} required />
      </label>
      <label>
        説明
        <textarea name="body" rows={3} maxLength={5000} />
      </label>
      {!passed && (
        <label className="check">
          <input type="checkbox" name="withoutTests" required /> テストが通っていないことを承知のうえで、PRを作ります
        </label>
      )}
      <button className="primary" disabled={!!busy || t.secrets.length > 0}>
        {busy === "pr" ? "作成中" : "この変更を承認して、下書きのPRを作る"}
      </button>
      <small>{t.base} へのマージは行いません。</small>
    </form>
  );
}
