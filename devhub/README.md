# 開発管理（devhub）

スマホやPCから Codex に開発を頼み、差分とテスト結果を見て、承認した変更だけを下書きのPRにする、**管理者1人専用**のアプリです。
SINGLO 本体とは、アプリ・ログイン・保存先・環境変数のすべてが別です。SINGLO の画面やAPIからの入口はありません。

## 仕組み

```
スマホ・PC ──ログイン──▶ devhub（Next.js / Vercel）
                          ├─ HarnessAgent V2（@ai-sdk/harness）＋ @ai-sdk/harness-codex
                          ├─ 会話と途中経過の保存: @workflow/world-vercel（手元では world-local）
                          ├─ Vercel Sandbox（タスクごとに1つ）
                          │    └─ codex app-server … 標準入出力だけで会話。ポートは公開しない
                          └─ GitHub API … 承認後だけ。作業ブランチと下書きPR
```

- **Codex App Server は外部に公開しません。** サンドボックスの中で動き、ホストとは標準入出力でだけつながります。
- **鍵はサンドボックスに入りません。** モデルの鍵は、許可した送信先への通信にだけ外側で付け足されます。GitHub の鍵は、対象リポジトリの読み取りだけに付きます。
- **通信先は許可リスト方式**です（GitHub、npm、選んだモデルの接続先と `DEVHUB_ALLOWED_HOSTS`）。
- **ブランチはタスクごと**に分かれます（`codex/<番号>`、`claude/<番号>`）。同じブランチを2つのタスクが使うことはありません。`main` へ直接書く処理やマージする処理はありません。
- 新しいAIは `lib/agents/types.ts` の `DevAgent` を満たす定義を `registry.ts` に足します。Claude Code の定義も入っていますが、既定では無効です。

## 費用の区別

| 支払い方法 | 何が減るか | 必要なもの |
|---|---|---|
| ChatGPT プランの利用枠 | ChatGPT Plus などに含まれる Codex の枠。トークンごとの請求はなし | `CODEX_AUTH_JSON` |
| Vercel AI Gateway | 使ったトークン分が **Vercel に請求** される。Plus の枠は使わない | `AI_GATEWAY_API_KEY` と `DEVHUB_ALLOW_PAID=1` |
| OpenAI API キー | 使ったトークン分が **OpenAI API に請求** される。Plus の枠は使わない | `OPENAI_API_KEY` と `DEVHUB_ALLOW_PAID=1` |

どの方法でも、Vercel Sandbox（作業場所）と Vercel・Redis の利用分は別です。Vercel の料金表（2026年12月に確認）では、Hobby は月 5 CPU時間・420 GB時間まで無料で、超えると作成が止まります。Pro は CPU 1時間 $0.128、メモリ 1GB時間 $0.0212（iad1）です。契約前に[最新の料金表](https://vercel.com/docs/sandbox/pricing)を確認してください。
画面の金額は見積もりです。1回の上限は1手ごとに確かめるため、最後の1手ぶんは超えることがあります。確実な上限は、AI Gateway や OpenAI 側の予算設定も併用してください。
`CODEX_AUTH_JSON` は本人のログイン情報そのものです。このアプリを他人と共有しないでください。

## 手元で試す（無料・偽モデル）

```bash
npm install
npm test
```

```bash
npm run build && npm run test:e2e
```

テストは**本物の Codex app-server（0.179.0）**を手元で動かし、モデルだけを決まった返答の偽物にします。外部のモデルやGitHubには接続しません。`test:e2e` には Playwright と Chromium が必要です。

## Vercel に置く（所有者の承認後）

**[作成画面を開く](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fsho-engineer%2Fsinglo%2Ftree%2Fphase4-7%2Fdevhub&project-name=singlo-devhub&repository-name=singlo-devhub&env=DEVHUB_ADMIN_USER,DEVHUB_PASSWORD,DEVHUB_SECRET,DEVHUB_REPOS,DEVHUB_GITHUB_TOKEN,CODEX_AUTH_JSON&envDescription=%E5%90%84%E9%A0%85%E7%9B%AE%E3%81%AE%E8%AA%AC%E6%98%8E%E3%81%AF%20README%20%E3%82%92%E8%A6%8B%E3%81%A6%E3%81%8F%E3%81%A0%E3%81%95%E3%81%84&envLink=https%3A%2F%2Fgithub.com%2Fsho-engineer%2Fsinglo%2Fblob%2Fphase4-7%2Fdevhub%2FREADME.md&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22upstash%22%2C%22productSlug%22%3A%22upstash-kv%22%2C%22protocol%22%3A%22storage%22%7D%5D)**

SINGLO とは別のプロジェクトと、非公開のリポジトリ `singlo-devhub` ができます。途中で Upstash Redis も作ります（**無料プラン**を選ぶ）。

| 項目 | 入れるもの |
|---|---|
| `DEVHUB_ADMIN_USER` | 好きな管理者名 |
| `DEVHUB_PASSWORD` | 12文字以上のパスワード |
| `DEVHUB_SECRET` | 32文字以上のでたらめな文字列（パスワード管理アプリで作る） |
| `DEVHUB_REPOS` | 操作を許可するリポジトリ。例 `owner/devhub-test` |
| `DEVHUB_GITHUB_TOKEN` | [GitHub の鍵](https://github.com/settings/personal-access-tokens/new)。対象は上のリポジトリだけ、権限は Contents と Pull requests の Read and write だけ |
| `CODEX_AUTH_JSON` | 下の手順で作った `auth.json` の中身すべて |

`DEVHUB_ALLOW_PAID` は入れないでください。入れなければ、従量課金の実行はすべて断られます。

### `auth.json` の作り方（PCで1回）

普段使っているログインと混ざらないよう、専用のフォルダーで作ります（Mac・Linux）。

```bash
mkdir -p ~/.codex-devhub && echo 'cli_auth_credentials_store = "file"' > ~/.codex-devhub/config.toml && CODEX_HOME=~/.codex-devhub npx @openai/codex login
```

ブラウザでログインが終わると `~/.codex-devhub/auth.json` ができます。パスワードと同じ扱いにし、チャットや GitHub には貼らないでください。OpenAI は、この使い方を[信頼できる非公開の自動化に限った方法](https://developers.openai.com/codex/auth/ci-cd-auth)として案内しています。

## 公式資料との違い

- 使用中のパッケージ: `@ai-sdk/harness` 2.0.11 / `harness-codex` 2.0.11 / `sandbox-vercel` 1.0.223 / `world-vercel` 5.13.2 / `next` 16.5.3。いずれのハーネスも公式に「実験的」とされています。
- Vercel の Codex ページは、いまは `durable-harness` という別のパッケージを例にしています。このアプリは指定どおり AI SDK の HarnessAgent V2 を使っています。

## 確認できていないこと

Vercel 上での実行、本物のモデル、本物の GitHub への書き込み、Vercel Sandbox、`world-vercel`、Upstash Redis、Claude Code の接続は、鍵と契約が必要なため未確認です。
