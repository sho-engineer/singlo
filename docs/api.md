# API 仕様（/api/v1）

この一覧は `node tests/security.test.js --write` が、実際に登録されているルートを呼び出した結果から作っています。

- 形式は JSON。書き込みは同じサイトの画面からだけ受け付けます（`Sec-Fetch-Site: same-origin`）。
- エラーは `{ "error": "説明", "need"?: "login | plus | pro | family" }`。`need` は、使うために必要な段階です。
- 401 = ログインが必要、402 = プランか回数の上限、403 = 権限なし、409 = 状態が合わない、429 = 回数制限。
- 曲・プランごとの制限は、必要な権限とは別にサーバーで確かめます（`server/access.js`）。

## config

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/config` | 公開 |

## guest

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/guest` | 公開 |
| POST | `/api/v1/guest/ticket` | ログイン |
| POST | `/api/v1/guest/claim` | ログイン |

## me

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/me` | 公開 |
| PUT | `/api/v1/me/profile` | ログイン |
| POST | `/api/v1/me/consent` | ログイン |
| GET | `/api/v1/me/export` | ログイン |
| DELETE | `/api/v1/me` | ログイン |

## legal

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/legal` | 公開 |

## users

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/users/:name` | 公開 |

## friends

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/friends` | ログイン |
| POST | `/api/v1/friends/request` | ログイン |
| POST | `/api/v1/friends/accept` | ログイン |
| POST | `/api/v1/friends/remove` | ログイン |

## blocks

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/blocks` | ログイン |
| POST | `/api/v1/blocks` | ログイン |
| DELETE | `/api/v1/blocks/:name` | ログイン |

## playlists

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/playlists` | ログイン |
| PUT | `/api/v1/playlists/:id` | ログイン |
| DELETE | `/api/v1/playlists/:id` | ログイン |
| GET | `/api/v1/playlists/shared/:token` | 公開 |

## reports

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/reports` | ログイン |

## family

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/family/add` | ログイン |
| GET | `/api/v1/family` | ログイン |
| POST | `/api/v1/family/profiles` | ログイン |
| DELETE | `/api/v1/family/profiles/:id` | ログイン |
| GET | `/api/v1/family/growth` | ログイン |
| POST | `/api/v1/family/battles` | ログイン |
| GET | `/api/v1/family/battles` | ログイン |

## runs

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/runs` | ログイン |

## scores

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/scores` | ログイン |
| GET | `/api/v1/scores/mine` | ログイン |
| PUT | `/api/v1/scores/:id` | ログイン |

## rankings

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/rankings` | 公開 |

## battles

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/battles` | ログイン |
| GET | `/api/v1/battles` | ログイン |
| GET | `/api/v1/battles/:id` | 公開 |
| POST | `/api/v1/battles/:id/answer` | ログイン |

## tournaments

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/tournaments` | 公開 |

## game

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/game` | ログイン |
| POST | `/api/v1/game/outfit` | ログイン |
| PUT | `/api/v1/game/difficulty` | ログイン |

## guilds

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/guilds` | ログイン |
| POST | `/api/v1/guilds/:id/join` | ログイン |
| POST | `/api/v1/guilds/leave` | ログイン |
| GET | `/api/v1/guilds/mine` | ログイン |
| GET | `/api/v1/guilds` | 公開 |

## media

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/media` | ログイン |
| GET | `/api/v1/media` | ログイン |
| PUT | `/api/v1/media/:id` | ログイン |
| DELETE | `/api/v1/media/:id` | ログイン |
| GET | `/api/v1/media/:id/audio` | 公開 |

## duets

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/duets` | ログイン |
| GET | `/api/v1/duets` | 公開 |
| GET | `/api/v1/duets/:token` | 公開 |
| POST | `/api/v1/duets/:token/join` | ログイン |

## jobs

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/jobs` | ログイン |
| GET | `/api/v1/jobs` | ログイン |
| GET | `/api/v1/jobs/:id` | ログイン |
| POST | `/api/v1/jobs/:id/retry` | ログイン |
| GET | `/api/v1/jobs/:id/download` | 公開 |

## catalog

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/catalog` | 公開 |

## plans

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/plans` | 公開 |

## billing

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/billing/checkout` | ログイン |
| POST | `/api/v1/billing/test/complete` | ログイン |
| POST | `/api/v1/billing/cancel` | ログイン |
| POST | `/api/v1/billing/webhook/:provider` | 署名 |

## access

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/access` | 公開 |

## songs

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/songs/:id/chart` | 公開 |

## features

| メソッド | パス | 必要な権限 |
|---|---|---|
| POST | `/api/v1/features/:key/use` | ログイン |

## admin

| メソッド | パス | 必要な権限 |
|---|---|---|
| GET | `/api/v1/admin/access` | 管理者 |
| PUT | `/api/v1/admin/guest-songs` | 管理者 |
| PUT | `/api/v1/admin/plans/:id` | 管理者 |
| GET | `/api/v1/admin/overview` | 管理者 |
| GET | `/api/v1/admin/users` | 管理者 |
| POST | `/api/v1/admin/users/:id/ban` | 管理者 |
| GET | `/api/v1/admin/reports` | 管理者 |
| POST | `/api/v1/admin/reports/:id/resolve` | 管理者 |
| GET | `/api/v1/admin/scores` | 管理者 |
| POST | `/api/v1/admin/scores/:id` | 管理者 |
| GET | `/api/v1/admin/catalog` | 管理者 |
| PUT | `/api/v1/admin/catalog/:key` | 管理者 |
| POST | `/api/v1/admin/tournaments` | 管理者 |
| GET | `/api/v1/admin/costs` | 管理者 |
| PUT | `/api/v1/admin/costs` | 管理者 |
| GET | `/api/v1/admin/audit` | 管理者 |
| GET | `/api/v1/admin/jobs` | 管理者 |
| GET | `/api/v1/admin/errors` | 管理者 |
| POST | `/api/v1/admin/backup` | 管理者 |

## /api/v1 以外

| メソッド | パス | 内容 |
|---|---|---|
| GET | `/api/health` | 死活監視 |
| GET/POST/PUT/DELETE | `/api/auth/*` | 登録・ログイン・Google ログイン・同期データ・退会 |
| GET/POST | `/api/rank` | みんなの人気（回数だけ。個人は保存しない） |
| GET | `/api/youtube?q=` | YouTube Data API の検索 |
| POST | `/api/coach` | AI相談（Pro。既定は無効で503） |
| WS | `/api/live` ほか | ルーム・スマホマイク・リアルタイム対戦（`server/live.js`） |
| GET | `/api/songs?id=` | Vercel 用。曲の譜面（ゲストは指定曲だけ） |
