# 第4部 3G-F Git引き継ぎ監査レポート

- 監査日: 2026-12-06
- 対象: VelaWatchFaceEditor（ja-JP / zh-CN）
- 対応範囲: 第4部 3G-F（未コミット変更の最終 Git diff 監査・引き継ぎ）
- ブランチ: `main`
- HEAD: `24ec74b05b8c675a07953823e440f97e08d51fde`
- モード: **read-only**（`git add` / `commit` / `reset` / `checkout` / `restore` / `clean` / `stash` / push / PR は未実行。ファイル削除・既存レポート上書きも未実施）
- 監査開始時: tracked 変更 34 / untracked 11 / staged 0
- 監査終了時: 上記に本レポート 1 件のみ追加（tracked 34 / untracked 12 / staged 0）

---

## 1. 目的と監査範囲

本レポートは第4部 3G-F として、将来のコミット判断に必要な未コミット変更の全量を read-only で監査し、引き継ぐためのものである。

監査した内容:

1. Git 状態（ブランチ、HEAD、履歴、ahead/behind、stash、staged）の確認。
2. tracked 変更 34 ファイルの全量列挙と分類。
3. untracked 11 ファイルの全量列挙と分類（実装 / テスト / レポート / 一時 / 生成物 / 不明）。
4. 第1〜4部の作業対応関係の整理。
5. テストと実装の対応、および既存テスト結果の記録。
6. 既存レポートの保護確認と本レポートの位置付け。
7. 辞書キー数・名前空間・プレースホルダー・未使用/重複キー・日本語混入の整合性確認。
8. DialogManager 呼び出し回数（confirm 14 / prompt 3 / alert 38 = 55）の再確認。
9. 内部 ID（リソース種別・グループ・テーマ種別・データソース・JUMP_APP）と表示名の分離確認。
10. `@Translation` / `translationText()` / `watchfaceDisplayName()` と GUI i18n の分離確認。
11. 既知の残存事項・未検証事項の記録（修正は行わない）。
12. コミット候補の分類と依存関係、コミット前作業、最終 Git 状態の提示。

> 本監査は読み取り専用であり、コード・辞書・テスト・既存レポートへの修正は行っていない。本レポートの新規作成のみが唯一の書き込みである。

---

## 2. Git 状態

### 2-1. ブランチと HEAD

```
## main...origin/main
HEAD -> main, origin/main, origin/HEAD
24ec74b05b8c675a07953823e440f97e08d51fde
```

- ローカルブランチは `main` のみ。`origin/main` と同一コミット。
- ahead / behind: `0 / 0`（`git rev-list --left-right --count origin/main...HEAD`）。
- stash: なし（`git stash list` 空）。
- staged 変更: 0（`git diff --cached --name-only` 空）。

### 2-2. 直近の履歴

```
24ec74b feat(i18n): add translation inventory for VelaWatchFaceEditor dialogs and implement dialogManager integration
747e37e feat: add i18n diagnostic inventory and diagnostic messages files
84395e4 feat(i18n): integrate translation support across components and dialogs
8e9caee feat(i18n): add translation key types and useTranslation hook
976adec 添加 .specstory 到 .gitignore
d85509b 更新版本号
```

### 2-3. 差分規模

- `git diff --stat`: **34 files changed, 1895 insertions(+), 740 deletions(-)**
- `git diff --numstat` 合計: insertions 1895 / deletions 740（`--stat` と一致）。
- `git diff --check`: 終了コード 0（空白エラーなし）。
- `git diff` 実行時に複数ファイルで `LF will be replaced by CRLF` の警告が出るが、これは改行コード通知であり空白エラーではない（`diff --check` は 0）。

---

## 3. tracked 変更ファイル一覧（34）

分類: **C1** 辞書・基盤 / **C2** UI 適用 / **C3** エディタメタデータ・ID 分離 / **C4** テスト。

| # | ファイル | +/− | 分類 |
|---:|---|---:|---|
| 1 | `src/index.html` | +3 / −3 | C1 |
| 2 | `src/app/i18n/locales/ja-JP.ts` | +359 / −1 | C1 |
| 3 | `src/app/i18n/locales/zh-CN.ts` | +358 / −0 | C1 |
| 4 | `src/app/i18n/dictionaries.test.ts` | +3 / −3 | C1 |
| 5 | `src/app/App.tsx` | +65 / −60 | C2 |
| 6 | `src/app/components/AddResourceDialog.tsx` | +12 / −6 | C2 |
| 7 | `src/app/components/AssetConflictDialog.tsx` | +19 / −13 | C2 |
| 8 | `src/app/components/AssetInspector.tsx` | +108 / −82 | C2 |
| 9 | `src/app/components/CanvasStage.tsx` | +85 / −77 | C2 |
| 10 | `src/app/components/FieldInput.tsx` | +56 / −101 | C2 |
| 11 | `src/app/components/FileOperationProgressDialog.tsx` | +6 / −4 | C2 |
| 12 | `src/app/components/Inspector.tsx` | +102 / −88 | C2 |
| 13 | `src/app/components/MetricsDrawer.tsx` | +29 / −30 | C2 |
| 14 | `src/app/components/PreviewBackgroundDropdown.tsx` | +11 / −8 | C2 |
| 15 | `src/app/components/ResourceRenderer.tsx` | +6 / −4 | C2 |
| 16 | `src/app/components/Sidebar.tsx` | +136 / −64 | C2 |
| 17 | `src/app/components/dialogs/BoundaryDialog.tsx` | +5 / −7 | C2 |
| 18 | `src/app/components/dialogs/BuildBinDialog.tsx` | +21 / −20 | C2 |
| 19 | `src/app/components/dialogs/CodeEditorDialog.tsx` | +39 / −39 | C2 |
| 20 | `src/app/components/dialogs/DeviceDeployDialog.tsx` | +89 / −67 | C2 |
| 21 | `src/app/components/drawers/DiagnosticsDrawer.tsx` | +4 / −4 | C2 |
| 22 | `src/app/components/editor/CodeMirrorEditor.tsx` | +4 / −2 | C2 |
| 23 | `src/app/components/gates/ProjectDirectoryGate.tsx` | +10 / −10 | C2 |
| 24 | `src/app/components/previewImages.tsx` | +7 / −6 | C2（残存あり） |
| 25 | `src/app/components/renderers/PointerRenderer.tsx` | +2 / −1 | C2 |
| 26 | `src/app/components/renderers/ProgressRenderer.tsx` | +3 / −2 | C2 |
| 27 | `src/app/components/renderers/TextAndNumberRenderer.tsx` | +3 / −2 | C2 |
| 28 | `src/app/components/renderers/common.tsx` | +3 / −2 | C2 |
| 29 | `src/app/core/adb.ts` | +5 / −4 | C2（残存あり） |
| 30 | `src/app/editor/manifestEditorMetadata.ts` | +252 / −20 | C3 |
| 31 | `src/app/editor/manifestEditorSchema.ts` | +6 / −2 | C3 |
| 32 | `src/app/editor/resourceReferences.ts` | +13 / −7 | C3 |
| 33 | `src/app/components/ModalDialogHost.test.ts` | +69 / −0 | C4 |
| 34 | `src/app/components/dialogConfirmI18n.test.ts` | +2 / −1 | C4 |

> C2 の `previewImages.tsx` と `adb.ts` は i18n 対応の一部だが、既知の残存（内部名・Rust ログ）を含むため注記付きとした。C3 は i18n 表示名と内部 ID の分離を担う。

---

## 4. untracked ファイル一覧（11 + 本レポート）

| # | ファイル | サイズ | 分類 | 扱い |
|---:|---|---:|---|---|
| 1 | `i18n_part4_remaining_ui_audit.md` | 69,230 | レポート | 保護対象・保持 |
| 2 | `i18n_part4_remaining_ui_audit_2026-11-30.md` | 67,576 | レポート | 保護対象・保持 |
| 3 | `i18n_part4_final_validation_report.md` | 25,470 | レポート（3G-C） | 保護対象・保持 |
| 4 | `i18n_part4_runtime_validation_supplement.md` | 24,821 | レポート（3G-D） | 保護対象・保持 |
| 5 | `i18n_part4_environment_validation_supplement.md` | 25,814 | レポート（3G-E） | 保護対象・保持 |
| 6 | `src/app/editor/displayLabels.ts` | 3,137 | 実装（C3） | コミット候補 |
| 7 | `src/app/i18n/documentMeta.ts` | 480 | 実装（C1） | コミット候補 |
| 8 | `src/app/i18n/documentMeta.test.ts` | 1,091 | テスト（C4） | コミット候補 |
| 9 | `src/app/components/dialogAlertI18n.test.ts` | 4,497 | テスト（C4） | コミット候補 |
| 10 | `src/app/components/dialogPromptI18n.test.ts` | 3,850 | テスト（C4） | コミット候補 |
| 11 | `src/app/components/dialogs/DeviceDeployDialog.i18n.test.ts` | 4,223 | テスト（C4） | コミット候補 |
| 12 | `i18n_part4_git_handoff_report.md` | （本レポート） | レポート（3G-F） | 本監査で新規作成 |

- 一時ファイル・生成物・不明ファイルは untracked に含まれない。
- 既存 5 レポートは **削除・上書き・移動していない**。
- 実装 2 件（`displayLabels.ts` / `documentMeta.ts`）は tracked 側の C1/C3 から参照される前提の新規ファイルである。

---

## 5. 第1〜4部の対応関係

| 部 | 内容 | 主な成果物 | Git 状態 |
|---|---|---|---|
| 第1部 | 設計・棚卸し | `i18n_detailed_design_report_v2〜v5.md`、`i18n_diagnostic_inventory.md`、`i18n_dialog_inventory.md` | 一部 tracked（既コミット） |
| 第2部 | i18n 基盤実装 | `translationKeys.ts`、`types.ts`、`languageStore.ts`、`index.ts`、`useTranslation.ts`、初期辞書 | 既コミット（`8e9caee` / `84395e4` / `747e37e`） |
| 第3部 | 全 UI への適用 | 辞書 946 → 1292 キー、Dialog 55 呼び出し、Inspector メタデータ、`displayLabels.ts`、`documentMeta.ts`、`index.html` | **未コミット（本監査対象）** |
| 第4部 | 最終検証 | 3G-C 最終検証、3G-D ランタイム補足、3G-E 環境検証、3G-F 本 Git 引き継ぎ | 検証レポートは untracked、本レポート新規 |

- HEAD 時点の辞書は **946 キー / 19 名前空間**。作業ツリーは **1292 キー / 22 名前空間**（+346 キー / +3 名前空間: `jumpApp` / `editor` / `codeEditor`）。
- 第3部の変更は「辞書拡張」「UI 適用」「メタデータ/ID 分離」の 3 層に分かれており、相互依存がある（第12節参照）。

---

## 6. テストと実装の対応

### 6-1. テストファイル対応表

| テスト | 対象実装 | 検証内容 |
|---|---|---|
| `src/app/i18n/dictionaries.test.ts` | `locales/ja-JP.ts` / `locales/zh-CN.ts` | 1292 キー、22 名前空間、dataSource 166、diagnostics 87（コード 77）、プレースホルダー一致、簡体字専用字・仮名・未翻訳マーカー混入なし |
| `src/app/i18n/documentMeta.test.ts`（新規） | `src/app/i18n/documentMeta.ts`（新規） | 既存 meta description の更新 / 無い場合の新規作成 |
| `src/app/components/dialogAlertI18n.test.ts`（新規） | `App.tsx` / `CanvasStage.tsx` / `AssetInspector.tsx` / `Sidebar.tsx` / `CodeEditorDialog.tsx` の alert | 全 alert 呼び出しの `titleKey` / `messageKey` / params とフォールバック |
| `src/app/components/dialogPromptI18n.test.ts`（新規） | `Sidebar.tsx` の prompt 3 件 | `titleKey` / `messageKey` / `placeholderKey` / validation キー |
| `src/app/components/dialogConfirmI18n.test.ts`（変更） | `App` / `CanvasStage` / `AssetInspector` / `Inspector` / `Sidebar` の confirm | 14 呼び出しすべてのキー・フォールバック・params |
| `src/app/components/ModalDialogHost.test.ts`（変更） | `ModalDialogHost.tsx` / `core/dialog.ts` | キー表示、フォールバック、空文字翻訳の扱い |
| `src/app/components/dialogs/DeviceDeployDialog.i18n.test.ts`（新規） | `DeviceDeployDialog.tsx` | 言語切替時の status / フロントログ再翻訳、Rust 生ログ保持、Tauri 引数 |

- Vitest の対象は `app/**/*.test.ts`。React テストは `createElement` を使用（`.tsx` テストは未対応）。
- `npm test` は pretest で `version:sync` を実行しファイルを変更し得るため、本監査では直接 `npx vitest run` を使用した。

### 6-2. テスト結果

| 実施 | 結果 |
|---|---|
| 本監査（2026-12-06）: `npx vitest run` 対象 7 ファイル | **7 files / 42 tests passed** |
| 3G-E 記録（既存）: typecheck | 成功 |
| 3G-E 記録（既存）: 全テスト | 33 files / 231 tests passed |
| 3G-E 記録（既存）: build | 成功 |
| 3G-E 記録（既存）: `git diff --check` | 終了コード 0 |

> 3G-F では全量テストを再実行していない。辞書・ダイアログ・documentMeta・DeviceDeployDialog の関連 42 テストのみ再実行し、すべて成功した。既知の残存に対する追加修正は行っていない。

---

## 7. レポート一覧と保護対象

### 7-1. 保護対象（既存・変更禁止）

| レポート | 日付 | 内容 |
|---|---|---|
| `i18n_part4_remaining_ui_audit.md` | 2026-11-30 | 3G-A 残存 UI 棚卸し |
| `i18n_part4_remaining_ui_audit_2026-11-30.md` | 2026-11-30 22:33 JST | 3G-A 再監査 |
| `i18n_part4_final_validation_report.md` | 2026-12-05 | 3G-C 最終検証（辞書 1291→1292 の記録を含む） |
| `i18n_part4_runtime_validation_supplement.md` | 2026-12-05 | 3G-D ランタイム補足 |
| `i18n_part4_environment_validation_supplement.md` | 2026-12-06 | 3G-E 環境・ネイティブ機能 追加検証 |

### 7-2. 既存 tracked レポート

- `i18n_part4_completion_audit.md`（2026-11-28、第4部完了監査）
- `i18n_dialog_inventory.md`（2026-11-29、Dialog 棚卸し）
- `i18n_detailed_design_report_v2.md` 〜 `v5.md`
- `i18n_diagnostic_inventory.md` / `i18n_v4_review_extract.md`

### 7-3. 本レポート

- `i18n_part4_git_handoff_report.md`（2026-12-06、3G-F）
- 既存レポートが存在した場合は日付サフィックス名を使用する指示だったが、本ファイルは未存在だったため新規作成した。

---

## 8. 辞書・API 整合性

### 8-1. 辞書キー数

| 項目 | 値 |
|---|---:|
| 指示上の想定キー数 | 1,291 |
| **実測キー数（ja-JP / zh-CN）** | **1,292** |
| HEAD 時点 | 946 |
| 第3部での純増 | 346 |
| 名前空間数 | 22（HEAD 19、+3: `jumpApp` / `editor` / `codeEditor`） |

**差分 +1 の原因**: 3G-C で `app.metaDescription` を追加したため。`i18n_part4_final_validation_report.md` にも「葉数期待値を 1291 → 1292 へ更新」と記録されている。指示上の 1,291 は `app.metaDescription` 追加前の値であり、**欠落や不整合ではない**。`dictionaries.test.ts` は 1292 を期待値として保持している。

### 8-2. 構造・プレースホルダー

- ja-JP と zh-CN のフラットキー集合は完全一致（1292 / 1292、順序比較も一致）。
- `satisfies DictionaryShape<typeof jaJP>` により zh-CN のキー構造を型検査。
- 全キーで `{...}` プレースホルダー名が ja / zh で一致（テスト済み）。
- 空文字は `common.emptyText` のみ（意図的）。
- zh-CN の値に仮名なし（コメント行の日本語は値ではない）。
- ja-JP の値に簡体字専用字なし。
- `TODO` / `FIXME` / `仮訳` / `未翻訳` / `待翻译` の混入なし。

### 8-3. 未使用・重複キー

- **未使用キー 1 件**: `deploy.executionError`。locale 定義のみで参照なし（`DeviceDeployDialog` は `deploy.statusException` を使用）。HEAD には存在しない追加キー。**本監査では削除しない**（コミット前の判断事項として記録）。
- **重複キー**: 型検査（3G-E typecheck 成功）とフラットキー数 1292 の一致により、オブジェクトリテラルの重複プロパティは検出されていない。

### 8-4. API 整合性

- `TranslationKey` は `jaJP` から `DeepKeys` で導出（`translationKeys.ts`）。
- `t(key, params)` は現在言語の辞書を引き、未定義時は `[key]` を返し DEV 時のみ警告。
- `translateOr(key, fallback, params)` はキー未定義時に fallback、空文字翻訳は有効値として返す。
- `interpolate` は `{name}` を置換し、未指定プレースホルダーは残す。
- `translateDataSource` / `translateDataSourceUnknown` / `translateCategory` は辞書キー経由。`translateCategory` の `metrics.category.${id}` は `CategoryId`（health/time/weather/system）4 件と一致。
- `documentMeta.applyMetaDescription` は meta description のみ更新し、識別子には触れない。

---

## 9. DialogManager 呼び出し（confirm 14 / prompt 3 / alert 38 = 55）

| ファイル | confirm | prompt | alert | 合計 |
|---|---:|---:|---:|---:|
| `src/app/App.tsx` | 3 | 0 | 2 | 5 |
| `src/app/components/CanvasStage.tsx` | 1 | 0 | 2 | 3 |
| `src/app/components/AssetInspector.tsx` | 1 | 0 | 2 | 3 |
| `src/app/components/Inspector.tsx` | 7 | 0 | 0 | 7 |
| `src/app/components/Sidebar.tsx` | 2 | 3 | 31 | 36 |
| `src/app/components/dialogs/CodeEditorDialog.tsx` | 0 | 0 | 1 | 1 |
| **合計** | **14** | **3** | **38** | **55** |

- 3G-E の記録（14 / 3 / 38 = 55）と一致。
- confirm 14 件は `dialogConfirmI18n.test.ts`、alert 38 件は `dialogAlertI18n.test.ts`（5 ファイル）、prompt 3 件は `dialogPromptI18n.test.ts` で検証され、本監査の 42 テスト内ですべて成功。
- `core/dialog.ts` は `titleKey` / `messageKey` / `confirmTextKey` / `cancelTextKey` / `placeholderKey` / `validate` を保持し、`ModalDialogHost` は `translateOr` で表示する。
- 各呼び出しは中国語の `title` / `message` 等を **フォールバックとして保持**しつつ、キーを併設している（キー優先）。これは設計どおりで、残存ではなく意図的なフェイルセーフ。

---

## 10. 内部 ID と表示名の分離

### 10-1. リソース種別・グループ

- `ResourceType`（`Image` / `ImageArray` / `Sprite` / `File` / `Translation` / `DataItem*` / `Slot` / `Widget`）は不変。
- `displayLabels.ts` は `ResourceType → TranslationKey` の純粋マップ。ID を書き換えない。
- リソースグループは `"基礎" | "データ" | "組合"` から **`ResourceGroupId = "base" | "data" | "composite"`** に変更。`groupKey` を追加し、表示は `resourceGroupLabelKey()` 経由。
- `Sidebar.tsx` の `RESOURCE_GROUP_ORDER` は `["base", "data", "composite"]`、`AddResourceDialog.tsx` も `ResourceGroupId[]` を使用。中国語グループ文字列での比較は残っていない。
- `manifestEditorMetadata.ts` は `"group": "base" | "data" | "composite"` と `"groupKey": "resource.group*"` を併設。

### 10-2. テーマ種別・データソース・JUMP_APP

- テーマ種別 `normal` / `AOD` は内部 ID のまま。表示は `themeTypeLabelKey()`。
- データソース ID は不変。表示は `translateDataSource()` / `translateDataSourceUnknown()`。未知 ID はそのまま返す。
- JUMP_APP ID（`pressure` / `breath` / `heartrate` 等）は不変。表示は `jumpAppLabelKey()`。未知 ID は元の値を表示。
- `MetricsDrawer` のカテゴリは `health` / `time` / `weather` / `system` の ID を保持し、表示のみ `t("metrics.category.*")`。

### 10-3. `@Translation` / `translationText()` / `watchfaceDisplayName()`

- `@Translation` は **リソース種別の 1 つ**（`resource.typeTranslation` で表示）であり、GUI i18n の `TranslationKey` とは別概念。
- `translationText()` はモデル内の多言語テキスト解決、`watchfaceDisplayName()` は表盤表示名の解決であり、GUI 文言の i18n とは分離されている。
- `DeviceDeployDialog` は `watchfaceDisplayName(project)` を表示に使い、保存済みの表盤名を翻訳・改変しない（未設定時のみ `t("project.untitled")`）。

### 10-4. メタデータと参照

- `manifestEditorMetadata.ts` は canonical な `key` / `type` と中国語 `label` / `help` / `description` をフォールバックとして保持し、`labelKey` / `helpKey` / `descriptionKey` を追加。内部キーは不変。
- `resourceReferences.ts` は `ResourceReference` に任意の `fieldLabelKey` / `resourceTypeKey` を追加。`themeId` / `layoutId` / `resourceId` / `childIndex` / `resourceName` は不変。
- 未命名時のフォールバックは中国語文字列から空文字へ変更し、表示側でキー翻訳する形に整理（内部 ID への影響なし）。
- `projectName` / `packageId` / Tauri identifier / installer・OS 識別子 / productName は変更していない。

---

## 11. 残存事項・未検証事項（修正は行わない）

### 11-1. 既知の残存（非ブロッキング）

1. **Dialog の中国語フォールバック**: `title` / `message` / `confirmText` 等に中国語が残るが、キー併設により通常は翻訳が優先される。意図的フェイルセーフ。
2. **`previewImages.tsx` の内部名**: `"息屏"` / `主題${n}` など内部テーマ名フォールバックが残る。GUI 文言ではなく内部識別用。
3. **`previewImages.tsx` のモジュールレベル `t()`**: 言語切替時に既存エラー文字列が即時再描画されない既知残存。
4. **`manifestEditorMetadata.ts` の中国語 label/help/description**: キー併設のフォールバックとして保持。
5. **`manifestEditorSchema.ts` の中国語バリデーション例外**: 内部エラー文言であり GUI 翻訳対象外。
6. **中国語コンソールログ**: `adb.ts` / `App.tsx` / `Sidebar.tsx` に残る（Rust 側 ADB ログも中国語のまま）。
7. **`DeviceDeployDialog` のログ色判定**: `"失敗"` / `"成功"` の中国語部分一致で色分けしており、日本語翻訳ログは灰色になる。表示自体は翻訳される。
8. **`deploy.executionError`**: 未参照キー 1 件。
9. **`Inspector.tsx` の削除確認**: 中国語フォールバックを保持するが `messageKey` / `messageParams` を併設済み（許容）。

### 11-2. 未検証（環境制約）

- 実 Tauri アプリでの ADB 実機/エミュレータ動作は未検証（3G-D/E の制約を継承）。
- ネイティブフォルダピッカーは未検証。
- Tauri IPC はブラウザテストでシミュレートした範囲のみ。
- `BoundaryDialog` は通常ルートが到達不能で、境界ルートのみ検証済み。
- Rust 側 ADB ログは意図的に未翻訳。
- 3G-F ではブラウザでの二言語ビジュアル回帰・全量テストを再実行していない。

---

## 12. コミット候補の分類と依存関係

### 12-1. 分類

| グループ | 内容 | 対象 |
|---|---|---|
| **C1 辞書・基盤** | 辞書本体、キー検証、document meta、初期 HTML | `ja-JP.ts` / `zh-CN.ts` / `dictionaries.test.ts` / `index.html` / `documentMeta.ts`（新規） |
| **C2 UI 適用** | 画面・ダイアログ・レンダラー・ADB 表示 | App、各 Dialog、Sidebar、Inspector、CanvasStage、FieldInput、MetricsDrawer、renderers、`adb.ts` 等 25 ファイル |
| **C3 メタデータ・ID 分離** | エディタメタデータ、グループ ID、参照キー、表示ラベル | `manifestEditorMetadata.ts` / `manifestEditorSchema.ts` / `resourceReferences.ts` / `displayLabels.ts`（新規） |
| **C4 テスト** | 回帰テスト | `ModalDialogHost.test.ts` / `dialogConfirmI18n.test.ts` / `dialogAlertI18n.test.ts` / `dialogPromptI18n.test.ts` / `DeviceDeployDialog.i18n.test.ts` / `documentMeta.test.ts` |
| **C5 レポート** | 検証・監査レポート | 既存 5 レポート + 本レポート |

### 12-2. 依存関係

```
C1（辞書・TranslationKey）
  ├─> C3（metadata/displayLabels が TranslationKey を参照）
  └─> C2（t()/translateOr() のキーを使用）
        └─> C4（C1〜C3 の呼び出し形を検証）
C5 は独立（ドキュメントのみ）
```

- C1 を最初にコミットしないと、C2/C3/C4 は型・テストが成立しない。
- C3 の `displayLabels.ts` は C2 の Sidebar / FieldInput / AssetInspector から参照されるため、C2 と同時または C3 先行が安全。
- C4 は C1〜C3 の後に実行・コミットする。
- C5 はコードに依存しない。コミットする場合は履歴を分ける。

### 12-3. 推奨コミット単位（将来）

1. `feat(i18n): expand dictionaries and add document meta sync`（C1）
2. `feat(i18n): apply translations to remaining UI and dialogs`（C2 + C3）
3. `test(i18n): add dialog/deploy/document meta regression tests`（C4）
4. （任意）`docs(i18n): add part4 validation and handoff reports`（C5）

> 1 コミットにまとめることも可能だが、レビュー容易性と revert 単位を考えると上記 3〜4 分割が望ましい。

---

## 13. コミット前の作業

1. **ステージング確認**: 現時点で staged 0。`git add` 後に対象 34 + 新規 6（実装 2 / テスト 4）のみがステージされていることを確認する。
2. **レポートの扱いを決定**: untracked の既存 5 レポート + 本レポートをコミットするか、ローカル保持するかを決める（本監査では変更・削除しない）。
3. **`deploy.executionError` の扱い**: 未参照キーを削除するか、将来用として残すかを決定する。
4. **改行コード**: `LF will be replaced by CRLF` 警告が出るファイルがある。`core.autocrlf` / `.gitattributes` の方針を確認し、意図しない全行差分を避ける。
5. **全量検証**: コミット前に以下を実行する。
   - `npm run typecheck`
   - `npx vitest run`（全量）
   - `npm run build`
   - `git diff --check`
6. **残存の受容確認**: 第11節の残存を既知として受け入れるか、別タスクで修正するかを明示する。
7. **混入防止**: `node_modules` / `dist` / 一時ファイル / 環境ファイル / 生成物がステージに含まれないことを確認する。
8. **コミットメッセージ**: 上記の分割に合わせ、i18n の範囲（辞書・UI・テスト）を明示する。

---

## 14. 最終 Git 状態と結論

### 14-1. 最終状態（本レポート作成後）

```
## main...origin/main
HEAD: 24ec74b05b8c675a07953823e440f97e08d51fde
tracked 変更: 34
untracked: 12（既存 11 + 本レポート 1）
staged: 0
```

- 監査による tracked 変更・削除・stash・commit・push はなし。
- 既存レポート 5 件は無変更で保持。
- 本レポート `i18n_part4_git_handoff_report.md` のみ追加。

### 14-2. 結論

- 未コミット変更は **i18n 第3部の適用 + 第4部の検証資産** で構成され、内部 ID と表示名の分離は維持されている。
- 辞書は **1292 キー / 22 名前空間**で ja-JP / zh-CN が構造・プレースホルダーともに一致。指示上の 1,291 との差は `app.metaDescription` 追加による **+1** で、不整合ではない。
- DialogManager は **confirm 14 / prompt 3 / alert 38 = 55** で、関連テスト 42 件が成功。
- 既知の残存（中国語フォールバック、内部名、Rust ログ、Tauri 実機未検証等）は本監査では修正していない。
- **将来のコミット準備は完了**。第13節のコミット前作業（全量検証・ステージ確認・レポート方針決定）を経てコミット可能な状態である。
