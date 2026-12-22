# SINGLO

スマホ・PCで歌えるカラオケアプリです。実際の声を端末内で解析し、音程バー・同期歌詞・採点を表示します。

- **いまの状態**: 個人用の開発版です。市販曲の権利契約と本物の決済は、まだありません。
- **できること・できないこと**: [実装状況の一覧](docs/STATUS.md)

## はじめる

Node.js 22 以上が必要です。

```bash
npm ci
```

```bash
npm run build && npm start
```

http://localhost:3000 を開きます。設定は [.env.example](.env.example) を `.env` に写して変えます。

## 文書

| 文書 | 内容 |
|---|---|
| [STATUS](docs/STATUS.md) | Phase 1〜7と追加要件の状況、受入テスト、既知の問題 |
| [起動・公開・運用](docs/deploy.md) | 手元、Vercel、本番、控え |
| [構成](docs/architecture.md)・[API](docs/api.md)・[DB](docs/schema.sql) | 設計の理由と仕様 |
| [外部契約と費用](docs/costs.md) | 必要な契約と、その状態 |
| [権利](docs/licenses.md)・[YouTube](docs/youtube.md) | 収録曲、素材、規約 |
| [テスト結果](docs/test-results.md)・[負荷](docs/load-100.txt) | 最新の実行結果 |
| [devhub](devhub/README.md) | 管理者専用の Codex 開発管理アプリ |
| [変更の記録](docs/history.md) | 0.2〜1.1 の説明 |
