# PRJ-003 VLM Extractor

不定様式PDFからVLM (Vision Language Model) を使用してデータを抽出するWebアプリケーション。

## 技術スタック

| カテゴリ | 技術 | バージョン |
|---------|------|-----------|
| フレームワーク | Next.js (App Router) | 16.2.1 |
| 言語 | TypeScript | 5.x |
| UI | shadcn/ui + Tailwind CSS | 4.x |
| DB | Supabase (PostgreSQL) | - |
| AI | Vercel AI SDK | 6.x |
| テスト | Vitest | 4.x |
| 状態管理 | TanStack React Query | 5.x |
| ストレージ | S3互換 (AWS S3 / MinIO / R2) | - |

## ローカル開発

### 前提条件

- Node.js 20+
- npm 10+
- Supabaseプロジェクト (ローカルまたはクラウド)
- AIプロバイダーのAPIキー (OpenAI / Anthropic / Google のいずれか)

### セットアップ

```bash
# 依存関係のインストール
npm install

# 環境変数の設定
cp .env.local.example .env.local
# .env.local を編集して実際の値を設定

# 開発サーバー起動
npm run dev
```

[http://localhost:3000](http://localhost:3000) でアクセスできます。

### テスト

```bash
# 全テスト実行
npm run test

# ウォッチモード
npm run test:watch
```

### ビルド

```bash
npm run build
npm run start
```

## 本番デプロイ (Vercel)

### 1. Vercelプロジェクト作成

1. [Vercel](https://vercel.com) にログイン
2. "New Project" からGitHubリポジトリを接続
3. Framework Preset: "Next.js" を選択
4. Root Directory: `projects/PRJ-003/app` を指定

### 2. 環境変数の設定

Vercelダッシュボードの Settings > Environment Variables で以下を設定:

**必須:**
| 変数名 | 説明 |
|--------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase本番プロジェクトのURL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase本番のanon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase本番のservice role key |

**AIプロバイダー (少なくとも1つ):**
| 変数名 | 説明 |
|--------|------|
| `OPENAI_API_KEY` | OpenAI APIキー |
| `ANTHROPIC_API_KEY` | Anthropic APIキー |
| `GOOGLE_AI_API_KEY` | Google AI APIキー |

**オプション:**
| 変数名 | 説明 |
|--------|------|
| `NEXT_PUBLIC_APP_URL` | アプリケーションのURL (CSRF検証用) |
| `ALLOWED_ORIGINS` | 追加の許可オリジン (カンマ区切り) |

`.env.production.example` にテンプレートがあります。

### 3. Supabase本番設定

1. Supabaseで本番プロジェクトを作成
2. `supabase/migrations/` 内のマイグレーションを適用
3. RLSポリシーが有効であることを確認
4. 必要に応じてpgvector拡張を有効化

### 4. デプロイ

GitHubにpushすると自動デプロイされます。手動デプロイの場合:

```bash
npx vercel --prod
```

### 5. デプロイ後の確認

- ヘルスチェック: `GET /api/health` でDB接続を確認
- ログイン画面が表示されることを確認
- スキーマ作成 -> 抽出 -> 結果確認の一連フローを検証

## プロジェクト構成

```
src/
  app/
    (auth)/          # 認証ページ (ログイン/サインアップ)
    (dashboard)/     # メインダッシュボード
    api/             # APIルート
  components/        # UIコンポーネント
  lib/
    ai/              # AI抽出エンジン
    api/             # APIユーティリティ
    batch/           # バッチ処理
    export/          # CSV/Excelエクスポート
    extraction/      # 後処理パイプライン
    feedback/        # フィードバックループ
    monitoring/      # エラーレポート
    pdf/             # PDF処理・画像前処理
    presets/         # プリセットテンプレート
    security/        # セキュリティユーティリティ
    storage/         # S3連携
    supabase/        # Supabaseクライアント
    validators/      # Zodバリデーション
  hooks/             # カスタムフック
  __tests__/         # ユニットテスト
```

## ヘルスチェック

`GET /api/health` エンドポイントで以下を確認できます:

- データベース接続状態とレイテンシ
- 必須環境変数の設定状態
- アプリケーションバージョン

レスポンス例:
```json
{
  "status": "healthy",
  "timestamp": "2026-03-26T00:00:00.000Z",
  "version": "0.1.0",
  "checks": {
    "database": { "status": "ok", "latencyMs": 45 },
    "environment": { "status": "ok" }
  }
}
```
