// GitHub への書き込みはここだけ。承認された変更を、ホスト側から新しいブランチと下書きのPRにする。
// main への直接の書き込みやマージを行う処理は、用意していない。
import { env } from "./config.ts";
import { HubError } from "./types.ts";

async function gh<T>(path: string, init?: { method: string; body: unknown }): Promise<T> {
  const r = await fetch(env.githubApi() + path, {
    method: init?.method || "GET",
    headers: { accept: "application/vnd.github+json", "user-agent": "devhub", ...(env.githubToken() && { authorization: "Bearer " + env.githubToken() }) },
    body: init && JSON.stringify(init.body),
    signal: AbortSignal.timeout(30_000),
    cache: "no-store",
  });
  if (!r.ok) {
    const j = (await r.json().catch(() => ({}))) as { message?: string };
    throw new HubError(r.status === 404 ? 404 : 502, `GitHub: ${r.status} ${String(j.message || "").slice(0, 200)}`);
  }
  return r.json() as Promise<T>;
}
export function allowed(repo: string) {
  if (!env.repos().includes(repo)) throw new HubError(403, "このリポジトリは許可されていません");
  return repo;
}
export async function branches(repo: string) {
  allowed(repo);
  if (env.localRepos()[repo]) return ["main"];
  return (await gh<Array<{ name: string }>>(`/repos/${repo}/branches?per_page=100`)).map((b) => b.name);
}
export async function branchExists(repo: string, name: string) {
  if (env.localRepos()[repo] && !env.githubToken()) return false;
  try {
    await gh(`/repos/${allowed(repo)}/git/ref/heads/${name.split("/").map(encodeURIComponent).join("/")}`);
    return true;
  } catch (e) {
    if (e instanceof HubError && e.status === 404) return false;
    throw e;
  }
}

export type PrFile = { path: string; mode: string; data: Buffer | null };
export async function openPr(o: { repo: string; base: string; baseSha: string; branch: string; title: string; body: string; files: PrFile[] }) {
  const root = `/repos/${allowed(o.repo)}`;
  if (!env.githubToken()) throw new HubError(503, "DEVHUB_GITHUB_TOKEN が未設定のため、PRを作れません");
  if (!/^(codex|claude)\/[a-z0-9-]+$/.test(o.branch) || o.branch === o.base) throw new HubError(400, "作業ブランチの名前が不正です");
  if (await branchExists(o.repo, o.branch)) throw new HubError(409, "同じ名前のブランチが、すでにGitHubにあります");
  const parent = await gh<{ tree: { sha: string } }>(`${root}/git/commits/${o.baseSha}`);
  const tree = [];
  for (const f of o.files) {
    const sha = f.data && (await gh<{ sha: string }>(`${root}/git/blobs`, { method: "POST", body: { content: f.data.toString("base64"), encoding: "base64" } })).sha;
    tree.push({ path: f.path, mode: f.data ? f.mode : "100644", type: "blob", sha });
  }
  const t = await gh<{ sha: string }>(`${root}/git/trees`, { method: "POST", body: { base_tree: parent.tree.sha, tree } });
  const c = await gh<{ sha: string }>(`${root}/git/commits`, { method: "POST", body: { message: o.title, tree: t.sha, parents: [o.baseSha] } });
  await gh(`${root}/git/refs`, { method: "POST", body: { ref: "refs/heads/" + o.branch, sha: c.sha } });
  const pr = await gh<{ html_url: string; number: number }>(`${root}/pulls`, { method: "POST", body: { title: o.title, body: o.body, head: o.branch, base: o.base, draft: true } });
  return { url: pr.html_url, number: pr.number };
}
