# 起動・公開・運用

## 手元で動かす

Node.js 22 以上が必要です。

```bash
npm ci
```

```bash
npm run build
```

```bash
npm start
```

http://localhost:3000 を開きます。管理画面を使うときは、`.env` に `ADMIN_USERS=自分のユーザー名` を書いて起動し直します。

## テスト

```bash
npm run test:all
```

```bash
npm run load
```

`test:all` は一時的なDBを使うので、手元のデータには触れません。ポート3000を空けておいてください。Chromium の場所は `CHROME` で変えられます。

## どこで何が動くか

| 置き場所 | 動くもの |
|---|---|
| Vercel（いまの singlo.vercel.app） | 歌唱・採点・ログイン・同期・人気・YouTube検索 |
| Node サーバー（`server.js`） | 上に加えて、オンライン・ルーム・対戦・プラン・管理画面・録音保存 |
| devhub | 管理者専用の Codex 操作。[手順](../devhub/README.md) |

Phase 4〜7 のオンライン機能は、常に動く Node サーバーとディスク、WebSocket が必要です。Vercel だけでは使えず、画面には「サーバー未接続」と出ます。

## 本番サーバーへ置く（承認後）

1. `APP_ENV=staging` の環境を先に作り、`test:all` と実機確認を済ませる。
2. HTTPS のリバースプロキシを同じ機械に置き、`/` を3000番へ転送する。`Host` を保ち、WebSocket（`/api/live`・`/api/remote`）を通す。
3. 3000番は外に開けない。
4. `APP_ENV=production`・`PUBLIC_URL`・`ADMIN_USERS` を設定する。本番ではテスト決済は既定で止まる。
5. `/api/health` を外部の死活監視に登録する。
6. 控えを毎日とる。録音フォルダーも別に控える。

```bash
scripts/backup.sh data/production/singlo.sqlite /path/to/backups 14
```

戻すときはサーバーを止め、いまのDB（`-wal`・`-shm` も）を退避してから、控えを元の場所に置いて起動します。

## 公開前に人が確かめること

利用規約とプライバシーポリシーの法務確認、事業者の表示（特定商取引法）、音楽の権利、外部の侵入テスト、スマホ実機。
