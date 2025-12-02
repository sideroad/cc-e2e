# 認証手順

このドキュメントでは、E2Eテスト実行時に必要な認証手順を定義します。

## 認証情報

| 項目 | 値 |
|------|-----|
| ログインURL | `http://localhost:3000/login` |
| テストユーザー | `test@example.com` |
| パスワード | 環境変数 `TEST_USER_PASSWORD` を参照 |

> **注意**: 認証情報は環境変数または`.env.local`で管理し、リポジトリにコミットしないでください。

## 手動認証手順

1. ブラウザで開発サーバーにアクセス
2. ログインページに移動
3. テストユーザーの認証情報を入力
4. ログインボタンをクリック
5. ダッシュボードにリダイレクトされることを確認

## Playwright MCP での認証手順

Playwright MCPツールを使用して認証を行う場合:

```
# 1. ログインページに移動
mcp__playwright__browser_navigate: http://localhost:3000/login

# 2. 画面の状態を確認
mcp__playwright__browser_snapshot

# 3. メールアドレスを入力
mcp__playwright__browser_type:
  element: "メールアドレス入力欄"
  ref: [data-testid="email-input"]のref
  text: "test@example.com"

# 4. パスワードを入力
mcp__playwright__browser_type:
  element: "パスワード入力欄"
  ref: [data-testid="password-input"]のref
  text: [パスワード]

# 5. ログインボタンをクリック
mcp__playwright__browser_click:
  element: "ログインボタン"
  ref: [data-testid="login-button"]のref

# 6. 認証成功を確認
mcp__playwright__browser_snapshot
```

## 認証状態の保存

テスト実行前に認証状態を保存しておくことで、各テストで再認証を省略できます。

**保存先**: `playwright-tests/.auth/user.json`

### 認証状態の更新コマンド

```bash
# 認証状態を更新（プロジェクト固有のコマンドに置き換えてください）
pnpm refresh-auth
```

### refresh-auth スクリプトの実装例

`package.json` に以下のスクリプトを追加:

```json
{
  "scripts": {
    "refresh-auth": "npx playwright test --project=setup"
  }
}
```

`playwright-tests/auth.setup.ts` を作成:

```typescript
import { test as setup, expect } from '@playwright/test';

const authFile = 'playwright-tests/.auth/user.json';

setup('authenticate', async ({ page }) => {
  // ログインページに移動
  await page.goto('/login');

  // 認証情報を入力
  await page.getByTestId('email-input').fill(process.env.TEST_USER_EMAIL || 'test@example.com');
  await page.getByTestId('password-input').fill(process.env.TEST_USER_PASSWORD || '');

  // ログインボタンをクリック
  await page.getByTestId('login-button').click();

  // 認証成功を確認（ダッシュボードにリダイレクト）
  await expect(page).toHaveURL(/.*dashboard/);

  // 認証状態を保存
  await page.context().storageState({ path: authFile });
});
```

`playwright.config.ts` に setup プロジェクトを追加:

```typescript
export default defineConfig({
  projects: [
    // 認証セットアップ
    { name: 'setup', testMatch: /.*\.setup\.ts/ },

    // メインテスト（認証状態を使用）
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'playwright-tests/.auth/user.json',
      },
      dependencies: ['setup'],
    },
  ],
});
```

## 認証エラー時の対処

### 401エラー / 認証トークン期限切れ

```bash
# 認証状態を更新
pnpm refresh-auth
```

### 認証ファイルが存在しない

```bash
# 認証ディレクトリを作成
mkdir -p playwright-tests/.auth

# 認証状態を生成
pnpm refresh-auth
```

### 認証情報が無効

1. 環境変数 `TEST_USER_EMAIL` と `TEST_USER_PASSWORD` を確認
2. テストユーザーがアクティブか確認
3. ログインページのセレクタが変更されていないか確認

## セキュリティ注意事項

- 認証情報は環境変数で管理（`.env.local`）
- `.auth/user.json` は `.gitignore` に追加済み
- 本番環境の認証情報は使用しない
- テスト専用ユーザーを使用する

## カスタマイズ

このテンプレートはプロジェクトの認証方式に合わせてカスタマイズしてください:

- **OAuth/OIDC**: リダイレクトフローの処理を追加
- **2FA**: 追加の認証ステップを記載
- **SSO**: 外部プロバイダーの認証手順を記載
- **API Key認証**: ヘッダー設定方法を記載
