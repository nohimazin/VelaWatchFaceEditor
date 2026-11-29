# i18n Diagnostic Inventory — 第4部修正 1/6

**調査日時**: 2026-11-29  
**調査者**: 自動調査（Antigravity）  
**作業種別**: 調査のみ（ソースコード・翻訳辞書・テスト変更なし）

---

## 1. 調査対象ファイル

### Diagnosticコードを生成するファイル（実ソース）

| ファイル | 役割 |
|---|---|
| `src/app/core/validation.ts` | プロジェクト全体の検証ロジック（主要） |
| `src/app/core/xml.ts` | manifest.xml のパース処理 |
| `src/app/core/projectIO.ts` | プロジェクト読み込み・インポート |
| `src/app/core/semanticRules.ts` | semantic-rules.json ルールエンジン |
| `src/app/core/compiler/index.ts` | コンパイラ本体（`compile-error` 動的生成） |
| `src/app/core/compiler/png.ts` | PNG デコード（`unsupported-png`） |
| `src/app/components/dialogs/BuildBinDialog.tsx` | ビルドUI（`project-changed-during-build`, `build-or-write-failed`） |
| `src/app/App.tsx` | ディレクトリ操作（`directory-*` 系4種） |
| `src/app/format-definition/semantic-rules.json` | セマンティックルール定義（動的コード源） |

### 参照した辞書ファイル

- `src/app/i18n/locales/ja-JP.ts`（日本語・基準辞書）
- `src/app/i18n/locales/zh-CN.ts`（簡体字中国語）

### 参照したが Diagnostic コード生成なし

- `src/app/editor/resourceReferences.ts` — 参照インデックス構築のみ
- `src/app/core/compiler/resources.ts` — バイナリエンコードのみ
- `src/app/core/compiler/mappings.ts` — マッピングテーブルのみ
- `src/app/core/model.ts` — 型定義のみ
- `src/app/format-definition/manifestFormat.ts` — フォーマット定義のみ
- `src/app/editor/projectSave.ts` — 存在しない（`projectIO.ts` に統合済み）

---

## 2. Diagnosticコードの分類

### 2A. 実際のDiagnosticコード（静的コード = 翻訳対象）

`validation.ts` の `item()` 関数は `messageKey: \`diagnostics.${code}\`` を自動付与する。  
`xml.ts` の `diagnostic()` 関数は `messageKey` を設定しない。  
`projectIO.ts`・`App.tsx`・`BuildBinDialog.tsx` の Diagnostic は `messageKey` を設定しない。

| # | Diagnostic code | 生成元ファイル | 行 | severity | messageKey 自動付与 |
|---|---|---|---|---|---|
| 1 | `invalid-data-source` | validation.ts | 56 | error | ✓ (`diagnostics.invalid-data-source`) |
| 2 | `odd-length-data-source` | validation.ts | 59 | error | ✓ |
| 3 | `unknown-data-source` | validation.ts | 62 | error | ✓ |
| 4 | `unsupported-device-data-source` | validation.ts | 65 | error | ✓ |
| 5 | `invalid-reference-syntax` | validation.ts | 108 | error | ✓ |
| 6 | `missing-reference` | validation.ts | 112 | error | ✓ |
| 7 | `wrong-reference-type` | validation.ts | 117 | error | ✓ |
| 8 | `unknown-manifest-attribute` | validation.ts | 138 | error | ✓ |
| 9 | `unsupported-device-attribute` | validation.ts | 146 | error | ✓ |
| 10 | `unverified-manifest-value` | validation.ts | 149 | error | ✓ |
| 11 | `missing-attribute` | validation.ts | 152 | error | ✓ |
| 12 | `field-not-applicable` | validation.ts | 157 | error | ✓ |
| 13 | `invalid-number` | validation.ts | 162 | error | ✓ |
| 14 | `number-too-small` | validation.ts | 164 | error | ✓ |
| 15 | `number-too-large` | validation.ts | 165 | error | ✓ |
| 16 | `invalid-option` | validation.ts | 169 | error | ✓ |
| 17 | `invalid-boolean` | validation.ts | 172 | error | ✓ |
| 18 | `invalid-color` | validation.ts | 175 | error | ✓ |
| 19 | `invalid-pattern` | validation.ts | 184 | error | ✓ ※patternErrorCodeで上書き可 |
| 20 | `invalid-image-extension` | validation.ts | 202 | error | ✓ |
| 21 | `missing-asset` | validation.ts | 204, 276 | error | ✓ |
| 22 | `unknown-manifest-tag` | validation.ts | 235 | error | ✓ |
| 23 | `unknown-manifest-extension` | validation.ts | 374 | error | ✓ |
| 24 | `unsupported-device-resource` | validation.ts | 270 | error | ✓ |
| 25 | `missing-name` | validation.ts | 272 | error | ✓ |
| 26 | `image-array-size-mismatch` | validation.ts | 289 | error | ✓ |
| 27 | `indexed8-color-check` | validation.ts | 293 | info | ✓ |
| 28 | `insufficient-digit-images` | validation.ts | 298 | error | ✓ |
| 29 | `missing-decimal-image` | validation.ts | 299 | warning | ✓ |
| 30 | `unsorted-params` | validation.ts | 304 | warning | ✓ |
| 31 | `too-many-params` | validation.ts | 306 | error | ✓ |
| 32 | `missing-recolor-table` | validation.ts | 317, 327 | error | ✓ |
| 33 | `recolor-target-not-enabled` | validation.ts | 321 | warning | ✓ |
| 34 | `invalid-color-table` | validation.ts | 337 | error | ✓ |
| 35 | `duplicate-table-color` | validation.ts | 338 | error | ✓ |
| 36 | `cyclic-composite-reference` | validation.ts | 349 | error | ✓ |
| 37 | `device-width-mismatch` | validation.ts | 388 | error | ✓ |
| 38 | `device-height-mismatch` | validation.ts | 391 | error | ✓ |
| 39 | `invalid-canvas` | validation.ts | 396 | error | ✓ |
| 40 | `invalid-canvas-radius` | validation.ts | 397 | error | ✓ |
| 41 | `unknown-color-group` | validation.ts | 403 | error | ✓ |
| 42 | `missing-first-color-group` | validation.ts | 407 | error | ✓ |
| 43 | `duplicate-resource-name` | validation.ts | 413 | error | ✓ |
| 44 | `missing-normal-theme` | validation.ts | 421 | error | ✓ |
| 45 | `invalid-aod-count` | validation.ts | 422 | error | ✓ |
| 46 | `missing-theme-preview` | validation.ts | 433 | warning | ✓ |
| 47 | `unused-asset` | validation.ts | 442 | info | ✓ |
| 48 | `unsupported-attribute` | xml.ts | 67 | warning | ✗ （messageKey未設定） |
| 49 | `unsupported-resource` | xml.ts | 117 | warning | ✗ |
| 50 | `unsupported-child` | xml.ts | 139 | warning | ✗ |
| 51 | `unsupported-theme-child` | xml.ts | 182 | warning | ✗ |
| 52 | `unsupported-root-child` | xml.ts | 265 | warning | ✗ |
| 53 | `invalid-xml` | xml.ts | 212 | error | ✗ |
| 54 | `invalid-root` | xml.ts | 223 | error | ✗ |
| 55 | `duplicate-resources` | xml.ts | 243 | error | ✗ |
| 56 | `missing-resources` | xml.ts | 273 | error | ✗ |
| 57 | `manifest-count` | projectIO.ts | 250 | error | ✗ |
| 58 | `invalid-description` | projectIO.ts | 274 | error | ✗ |
| 59 | `unsupported-device` | projectIO.ts | 293 | error | ✗ |
| 60 | `missing-description` | projectIO.ts | 371 | warning | ✗ |
| 61 | `conflicting-color-tables` | semanticRules.ts (via JSON) | — | error | ✗ |
| 62 | `missing-text-source` | semanticRules.ts (via JSON) | — | error | ✗ |
| 63 | `missing-value-start` | semanticRules.ts (via JSON) | — | error | ✗ |
| 64 | `missing-value-range` | semanticRules.ts (via JSON) | — | error | ✗ |
| 65 | `invalid-decimal-digits` | semanticRules.ts (via JSON) | — | error | ✗ |
| 66 | `empty-image-array` | semanticRules.ts (via JSON) | — | error | ✗ |
| 67 | `empty-translation` | semanticRules.ts (via JSON) | — | error | ✗ |
| 68 | `duplicate-language` | semanticRules.ts (via JSON) | — | error | ✗ |
| 69 | `empty-widget-slot` | semanticRules.ts (via JSON) | — | error | ✗ |
| 70 | `project-changed-during-build` | BuildBinDialog.tsx | 83 | error | ✗ |
| 71 | `build-or-write-failed` | BuildBinDialog.tsx | 115 | error | ✗ |
| 72 | `unsupported-png` | compiler/png.ts | 41 | error | ✗ |
| 73 | `directory-restore-error` | App.tsx | 238 | warning | ✗ |
| 74 | `directory-open-error` | App.tsx | 300, 320, 334, 372 | error | ✗ |
| 75 | `directory-permission-denied` | App.tsx | 389 | warning | ✗ |
| 76 | `directory-resume-error` | App.tsx | 415 | error | ✗ |

**小計（静的コード）: 76件**  
（`missing-asset` は同一コードで2か所・`missing-recolor-table` は2か所・`directory-open-error` は4か所から生成されるが、コードとしては1件）

### 2B. 動的に生成されるDiagnosticコード

| Diagnostic code | 生成元ファイル | 生成方法 |
|---|---|---|
| `compile-error` | compiler/index.ts (L95) | `compileFailure()` 内で動的生成。コンパイル失敗時に `Error.message` を添えて発行。コードは固定だが一般catch用 |
| `invalid-pattern` (patternErrorCode) | validation.ts (L184) | `field.patternErrorCode ?? "invalid-pattern"` — manifestFormat の各フィールド定義が動的に上書き可能 |

> [!NOTE]
> `compile-error` は `compiler/index.ts` L88-L95 の `diagnostic("compile-error", ...)` で生成される。  
> コード文字列は固定だが、エラーメッセージはエラー内容によって動的に変化する。

### 2C. Diagnosticコードではない識別子

以下はソース内で `code` フィールドに登場するが、Diagnosticコードではない。

| 識別子 | 場所 | 分類 |
|---|---|---|
| semantic-rules.json の `"id"` フィールド（例: `"root-color-table-exclusive"`） | semantic-rules.json | Semantic Rule ID（≠ Diagnostic code） |
| `ALIGN_CODES`, `RENDER_RULE_CODES` 等 | compiler/mappings.ts | バイナリエンコード用マッピング |
| `diagnostic.id` フィールド（例: `"manifest-count"`, `"directory-restore-error"`） | App.tsx L236 等 | Diagnostic の id フィールド（`id` と `code` が同値の場合もあるが別フィールド） |
| `copyCode` | ja-JP.ts, zh-CN.ts | UI ラベル文字列 |

---

## 3. 翻訳キーの対応状況

### 3.1 翻訳キーの仕組み

- `validation.ts` の `item()` は `messageKey: \`diagnostics.${code}\`` を**自動付与**する
- `xml.ts`, `projectIO.ts`, `BuildBinDialog.tsx`, `App.tsx`, `compiler/index.ts`, `compiler/png.ts`, `semanticRules.ts` の `diagnostic()` は `messageKey` を設定**しない**

### 3.2 翻訳キーがある Diagnostic コードの一覧

辞書キーは `diagnostics.${code}` 形式（例: `diagnostics["invalid-data-source"]`）。

| Diagnostic code | messageKey | ja-JP辞書 | zh-CN辞書 | Params概要 |
|---|---|---|---|---|
| `invalid-data-source` | `diagnostics.invalid-data-source` | ✓ | ✓ | {field} |
| `odd-length-data-source` | `diagnostics.odd-length-data-source` | ✓ | ✓ | {field} |
| `unknown-data-source` | `diagnostics.unknown-data-source` | ✓ | ✓ | {value} |
| `unsupported-device-data-source` | `diagnostics.unsupported-device-data-source` | ✓ | ✓ | {device}, {value} |
| `invalid-reference-syntax` | `diagnostics.invalid-reference-syntax` | ✓ | ✓ | {field} |
| `missing-reference` | `diagnostics.missing-reference` | ✓ | ✓ | {field}, {value} |
| `wrong-reference-type` | `diagnostics.wrong-reference-type` | ✓ | ✓ | {field}, {expected}, {actual} |
| `unknown-manifest-attribute` | `diagnostics.unknown-manifest-attribute` | ✓ | ✓ | {target}, {key} |
| `unknown-manifest-tag` | `diagnostics.unknown-manifest-tag` | ✓ | ✓ | {type}, {tag} |
| `unknown-manifest-extension` | `diagnostics.unknown-manifest-extension` | ✓ | ✓ | {xml} |
| `unsupported-device-attribute` | `diagnostics.unsupported-device-attribute` | ✓ | ✓ | {device}, {target}, {key} |
| `unverified-manifest-value` | `diagnostics.unverified-manifest-value` | ✓ | ✓ | {device}, {target}, {key}, {value} |
| `missing-attribute` | `diagnostics.missing-attribute` | ✓ | ✓ | {field} |
| `field-not-applicable` | `diagnostics.field-not-applicable` | ✓ | ✓ | {field}, {condition} |
| `invalid-number` | `diagnostics.invalid-number` | ✓ | ✓ | {field} |
| `number-too-small` | `diagnostics.number-too-small` | ✓ | ✓ | {field}, {min} |
| `number-too-large` | `diagnostics.number-too-large` | ✓ | ✓ | {field}, {max} |
| `invalid-option` | `diagnostics.invalid-option` | ✓ | ✓ | {field}, {value} |
| `invalid-boolean` | `diagnostics.invalid-boolean` | ✓ | ✓ | {field} |
| `invalid-color` | `diagnostics.invalid-color` | ✓ | ✓ | {field} |
| `invalid-pattern` | `diagnostics.invalid-pattern` | ✓ | ✓ | {field} |
| `invalid-image-extension` | `diagnostics.invalid-image-extension` | ✓ | ✓ | {path} |
| `missing-asset` | `diagnostics.missing-asset` | ✓ | ✓ | {path} |
| `unsupported-device-resource` | `diagnostics.unsupported-device-resource` | ✓ | ✓ | {device}, {type} |
| `missing-name` | `diagnostics.missing-name` | ✓ | ✓ | なし |
| `image-array-size-mismatch` | `diagnostics.image-array-size-mismatch` | ✓ | ✓ | なし |
| `indexed8-color-check` | `diagnostics.indexed8-color-check` | ✓ | ✓ | なし |
| `insufficient-digit-images` | `diagnostics.insufficient-digit-images` | ✓ | ✓ | なし |
| `missing-decimal-image` | `diagnostics.missing-decimal-image` | ✓ | ✓ | なし |
| `unsorted-params` | `diagnostics.unsorted-params` | ✓ | ✓ | なし |
| `too-many-params` | `diagnostics.too-many-params` | ✓ | ✓ | なし |
| `missing-recolor-table` | `diagnostics.missing-recolor-table` | ✓ | ✓ | なし |
| `recolor-target-not-enabled` | `diagnostics.recolor-target-not-enabled` | ✓ | ✓ | {ref} |
| `invalid-color-table` | `diagnostics.invalid-color-table` | ✓ | ✓ | {key} |
| `duplicate-table-color` | `diagnostics.duplicate-table-color` | ✓ | ✓ | {key} |
| `cyclic-composite-reference` | `diagnostics.cyclic-composite-reference` | ✓ | ✓ | {path} |
| `device-width-mismatch` | `diagnostics.device-width-mismatch` | ✓ | ✓ | {width} |
| `device-height-mismatch` | `diagnostics.device-height-mismatch` | ✓ | ✓ | {height} |
| `invalid-canvas` | `diagnostics.invalid-canvas` | ✓ | ✓ | なし |
| `invalid-canvas-radius` | `diagnostics.invalid-canvas-radius` | ✓ | ✓ | なし |
| `unknown-color-group` | `diagnostics.unknown-color-group` | ✓ | ✓ | {name} |
| `missing-first-color-group` | `diagnostics.missing-first-color-group` | ✓ | ✓ | {name}, {color} |
| `duplicate-resource-name` | `diagnostics.duplicate-resource-name` | ✓ | ✓ | {name} |
| `missing-normal-theme` | `diagnostics.missing-normal-theme` | ✓ | ✓ | なし |
| `invalid-aod-count` | `diagnostics.invalid-aod-count` | ✓ | ✓ | なし |
| `missing-theme-preview` | `diagnostics.missing-theme-preview` | ✓ | ✓ | なし |
| `unused-asset` | `diagnostics.unused-asset` | ✓ | ✓ | {path} |

**validation.ts 生成分: 47件すべてが両辞書に存在する。**

---

## 4. 翻訳キーが未設定のDiagnosticコード一覧

> [!IMPORTANT]
> 以下のコードは Diagnostic.code として実際に使用されるが、`messageKey` フィールドが設定されない。  
> ただし、両辞書の `diagnostics.*` セクションにキーが存在し、表示側で処理できれば翻訳可能。

### 辞書に翻訳キーが存在するが messageKey が設定されていないコード（29件）

| # | Diagnostic code | 生成元 | ja-JP辞書 | zh-CN辞書 | 注記 |
|---|---|---|---|---|---|
| 1 | `unsupported-attribute` | xml.ts | ✓ | ✓ | messageKey未設定 |
| 2 | `unsupported-resource` | xml.ts | ✓ | ✓ | messageKey未設定 |
| 3 | `unsupported-child` | xml.ts | ✓ | ✓ | messageKey未設定 |
| 4 | `unsupported-theme-child` | xml.ts | ✓ | ✓ | messageKey未設定 |
| 5 | `unsupported-root-child` | xml.ts | ✓ | ✓ | messageKey未設定 |
| 6 | `invalid-xml` | xml.ts | ✓ | ✓ | messageKey未設定 |
| 7 | `invalid-root` | xml.ts | ✓ | ✓ | messageKey未設定 |
| 8 | `duplicate-resources` | xml.ts | ✓ | ✓ | messageKey未設定 |
| 9 | `missing-resources` | xml.ts | ✓ | ✓ | messageKey未設定 |
| 10 | `manifest-count` | projectIO.ts | ✓ | ✓ | messageKey未設定 |
| 11 | `invalid-description` | projectIO.ts | ✓ | ✓ | messageKey未設定 |
| 12 | `unsupported-device` | projectIO.ts | ✓ | ✓ | messageKey未設定 |
| 13 | `missing-description` | projectIO.ts | ✓ | ✓ | messageKey未設定 |
| 14 | `conflicting-color-tables` | semanticRules.ts | ✓ | ✓ | messageKey未設定 |
| 15 | `missing-text-source` | semanticRules.ts | ✓ | ✓ | messageKey未設定 |
| 16 | `missing-value-start` | semanticRules.ts | ✓ | ✓ | messageKey未設定 |
| 17 | `missing-value-range` | semanticRules.ts | ✓ | ✓ | messageKey未設定 |
| 18 | `invalid-decimal-digits` | semanticRules.ts | ✓ | ✓ | messageKey未設定 |
| 19 | `empty-image-array` | semanticRules.ts | ✓ | ✓ | messageKey未設定 |
| 20 | `empty-translation` | semanticRules.ts | ✓ | ✓ | messageKey未設定 |
| 21 | `duplicate-language` | semanticRules.ts | ✓ | ✓ | {value} Params |
| 22 | `empty-widget-slot` | semanticRules.ts | ✓ | ✓ | messageKey未設定 |
| 23 | `project-changed-during-build` | BuildBinDialog.tsx | ✓ | ✓ | messageKey未設定 |
| 24 | `build-or-write-failed` | BuildBinDialog.tsx | ✓ | ✓ | messageKey未設定 |
| 25 | `unsupported-png` | compiler/png.ts | ✓ | ✓ | messageKey未設定 |
| 26 | `directory-restore-error` | App.tsx | ✓ | ✓ | messageKey未設定 |
| 27 | `directory-open-error` | App.tsx | ✓ | ✓ | messageKey未設定 |
| 28 | `directory-permission-denied` | App.tsx | ✓ | ✓ | messageKey未設定 |
| 29 | `directory-resume-error` | App.tsx | ✓ | ✓ | messageKey未設定 |

### 辞書に翻訳キーが存在し messageKey も設定されていないが実際に翻訳表示されるコード（動的）

| # | Diagnostic code | 生成元 | ja-JP辞書 | zh-CN辞書 | 注記 |
|---|---|---|---|---|---|
| 30 | `compile-error` | compiler/index.ts | ✓ | ✓ | messageKey未設定。compileFailure()でcatch時に動的生成 |

---

## 5. 77件と70件の差分分析

### 5.1 現在の実Diagnosticコード総数

| 分類 | 件数 |
|---|---|
| **A. 静的Diagnosticコード（翻訳対象）** | **76件** |
| &emsp;└ validation.ts 生成（messageKey自動付与） | 47件 |
| &emsp;└ xml.ts 生成（messageKey未設定） | 9件 |
| &emsp;└ projectIO.ts 生成（messageKey未設定） | 4件 |
| &emsp;└ semanticRules.ts 経由（messageKey未設定） | 9件 |
| &emsp;└ BuildBinDialog.tsx 生成（messageKey未設定） | 2件 |
| &emsp;└ compiler/png.ts 生成（messageKey未設定） | 1件 |
| &emsp;└ App.tsx 生成（messageKey未設定） | 4件 |
| **B. 動的Diagnosticコード** | **1件** |
| &emsp;└ `compile-error`（compiler/index.ts, compileFailure関数） | 1件 |
| **合計** | **77件** |

### 5.2 第3部の77件と第4部の70件の差分

**差分の原因: 7件**

第4部の監査で70件と報告された理由として以下が考えられる。

| 差分候補 | 説明 |
|---|---|
| `compile-error` (1件) | 動的コードのため静的 `code:` パターンでは検出困難。`compileFailure("compile-error", ...)` として渡される |
| App.tsx の `directory-*` 系 (4件) | App.tsx が調査対象外だった場合、またはコードの重複カウント（同一コード `directory-open-error` が4行に登場） |
| `unsupported-png` (1件) | compiler/png.ts が調査対象外の場合 |
| `project-changed-during-build` or `build-or-write-failed` (1件) | BuildBinDialog.tsx が調査対象外の場合 |

> [!NOTE]
> 本調査では **76件（静的）+ 1件（動的）= 77件** が確認された。  
> 第4部の「70件」との差は +7件であり、調査範囲の違いまたは同一コードの複数行出現を1件と数えたことで説明できる。

### 5.3 第3部の報告77件との照合結果

本調査で検出した77件（`compile-error` を含む）は第3部の報告件数と一致する。  
第4部の70件は**調査対象ファイルの範囲が狭かった**ことが主因と判断する。

---

## 6. 動的コードの調査結果

### `compile-error`

```typescript
// compiler/index.ts L88-L95
function diagnostic(code: string, message: string, location: string): Diagnostic {
  return { id: createId("compile"), severity: "error", code, message, location };
}

function compileFailure(error: unknown, location = "编译"): WatchfaceCompileError {
  if (error instanceof WatchfaceCompileError) return error;
  const message = error instanceof Error ? error.message : "表盘编译失败";
  return new WatchfaceCompileError(message, [diagnostic("compile-error", message, location)]);
}
```

- コード文字列 `"compile-error"` は固定
- メッセージは Error インスタンスの message または固定文字列
- `messageKey` は設定されない（通常の WatchfaceCompileError は診断配列をそのまま使用）

### `invalid-pattern` の patternErrorCode 上書き

```typescript
// validation.ts L183-L185
if (field.pattern && !new RegExp(field.pattern).test(value)) {
  diagnostics.push(item("error", field.patternErrorCode ?? "invalid-pattern", ...));
}
```

各フォーマットフィールド定義に `patternErrorCode` が設定されていれば異なるコードになりうる。  
現在の `manifest-spec.json` にて `patternErrorCode` が設定されているフィールドを確認する必要がある（本調査では manifest-spec.json の全フィールドを精査していないが、辞書に `invalid-pattern` しか存在しないことから現時点では上書きコードは使用されていないと推定する）。

---

## 7. 翻訳キー設定状況のサマリー

| 状況 | 件数 |
|---|---|
| messageKey自動付与 + 両辞書に存在 | **47件** |
| messageKey未設定 + 両辞書にキーは存在する | **29件** |
| 動的コード（messageKey未設定 + 辞書にキーあり） | **1件** |
| **翻訳キー (messageKey) が設定されていないコード合計** | **30件** |

> [!IMPORTANT]
> 辞書には全77件のコードに対応するキーが存在する（`diagnostics.*` セクション）。  
> しかし messageKey フィールドを設定していないコードは30件あり、表示側でコードから翻訳キーを参照する仕組みがなければ翻訳されない。  
> 第4部の「翻訳キー未設定：23件」は、おそらく xml.ts (9) + projectIO.ts (4) + semanticRules.ts (9) + compile-error (1) の **23件** を指す（BuildBinDialog・App.tsx・png.ts の7件を除外した可能性がある）。

---

## 8. 次工程で修正すべき箇所

### 優先度 高（翻訳が実質機能しない箇所）

1. **`xml.ts` の `diagnostic()` 関数**  
   `messageKey: \`diagnostics.${code}\`` を設定する必要がある（9コード対象）

2. **`semanticRules.ts` の `diagnostic()` 関数**  
   同様に `messageKey` を設定する必要がある（9コード対象）

3. **`projectIO.ts` の Diagnostic リテラル（4箇所）**  
   `messageKey` フィールドを追加する必要がある

### 優先度 中

4. **`BuildBinDialog.tsx` の2箇所**  
   `messageKey` フィールドを追加する必要がある

5. **`compiler/png.ts` の `diagnostic()` 関数**  
   `messageKey` フィールドを追加する必要がある

6. **`compiler/index.ts` の `compile-error`**  
   `messageKey: "diagnostics.compile-error"` を設定する必要がある

### 優先度 低（確認のみ）

7. **`App.tsx` の4種ディレクトリ系コード**  
   これらは起動画面（プロジェクト未ロード時）に表示されるため、翻訳の必要性は相対的に低いが統一のために設定を推奨する

8. **`manifest-spec.json` の `patternErrorCode` フィールド確認**  
   現在使用されているか精査が必要

---

## 9. 完了報告

| 項目 | 結果 |
|---|---|
| **実Diagnosticコード総数** | **77件**（静的76件 + 動的1件） |
| 静的コード数 | 76件 |
| 動的コード数 | 1件（`compile-error`） |
| 日本語辞書対応数 | **77件**（全件、辞書キーは存在） |
| 中国語辞書対応数 | **77件**（全件、辞書キーは存在） |
| `messageKey` が設定されたコード数 | **47件**（validation.ts生成分のみ） |
| `messageKey` が設定されていないコード数 | **30件** |
| 77件と70件の差分理由 | 調査範囲の違い（App.tsx, BuildBinDialog.tsx, compiler/png.ts が未調査だった可能性） |
| ソースコード変更 | **なし**（調査のみ） |
| 翻訳辞書変更 | **なし** |
| テスト変更 | **なし** |

**作成したレポートのパス**: `c:\Local_Network_Sharing\VSCode\Repository\VelaWatchFaceEditor\i18n_diagnostic_inventory.md`
