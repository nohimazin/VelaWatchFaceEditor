# 第4部 i18n実装完了監査レポート

監査日: 2026-11-28  
監査対象: ローカル `VelaWatchFaceEditor` worktree  
監査方式: ソース・辞書・テストの読み取り専用確認。変更は本レポートの作成のみ。

## 1. 調査環境・Git状態

| 項目 | 結果 |
|---|---|
| ブランチ | `main` |
| HEAD | `8e9caee54852267a41f1b3a675abcdb229b8a37f` |
| origin | `nohimazin/VelaWatchFaceEditor` |
| upstream | `YULIANGMAX/VelaWatchFaceEditor` |
| 対象指定との差 | ユーザー指定の upstream は設定済み。監査したのは上記HEADのローカルcheckoutで、upstreamとの同期・差分取得は行っていない |
| 監査開始時の状態 | 16 tracked files modified、1 untracked file (`LanguageSwitcher.tsx`) |
| 監査開始時の `git diff --stat` | 14 files changed, 106 insertions(+), 36 deletions(-)。locale 2 filesは `git status` でMだが、監査時の `git diff` / `git diff --raw` は内容差分を返さなかった。状態を変更せず保護 |
| 監査によるソース変更 | なし。既存の変更は上書き・破棄していない |

開始時に存在した変更ファイル:

`src/app/App.tsx`, `src/app/components/FieldInput.tsx`, `src/app/components/Inspector.tsx`, `src/app/components/MetricsDrawer.tsx`, `src/app/components/ModalDialogHost.tsx`, `src/app/components/drawers/DiagnosticsDrawer.tsx`, `src/app/core/dialog.ts`, `src/app/core/metrics.ts`, `src/app/core/model.ts`, `src/app/core/validation.ts`, `src/app/editor/manifestEditorSchema.ts`, `src/app/i18n/index.ts`, `src/app/i18n/locales/ja-JP.ts`, `src/app/i18n/locales/zh-CN.ts`, `src/app/main.tsx`, `src/app/store/editorStore.ts`, `src/app/components/LanguageSwitcher.tsx`。

## 2. 結論要約

**第4部: 未完了**

型・辞書・起動初期化・言語保存基盤には接続がある一方、主要UIの表示文言は大半が中国語ハードコードのままです。Inspectorのメタデータキーは定義側で未設定、Dialogのキーは呼び出し側で未使用、Diagnosticは全70コード中23コードでキーが付かず、キー付き47コードも補間パラメーターを設定していません。さらに、言語切替時の `document.title` は既存プロジェクト名付きタイトルを上書きします。

| 主要評価値 | 結果 |
|---|---:|
| 主なUIコンポーネントの完全な翻訳適用 | 0 / 10 と判定 |
| 翻訳APIが一部でも呼ばれる主要コンポーネント | 6 / 10（部分適用。完全翻訳を意味しない） |
| 直接JSXテキスト・属性検索の中国語候補 | 292 regex matches（重複を含む一致数。固有文字列数ではない） |
| 実際のDiagnostic code | 70 |
| Diagnostic messageKeyが付くcode | 47 / 70 |
| Dialog呼び出し | confirm 14、prompt 3、alert 38。呼び出し側の翻訳キー指定は0 |
| UIの `DATA_SOURCE_LABELS` 旧直接表示 | 0 |
| 全件テスト | 26 files / 207 tests passed |
| 実ブラウザー確認 | 起動ゲートのみ。編集画面・言語切替は未検証 |

## 3. UIコンポーネント翻訳監査

「翻訳対象数」は静的な一括抽出で正確に定義できないため、要求どおり未集計としました。残存候補数は下表とは別に、5章の限定的なregex検索値として記載しています。

| コンポーネント | 翻訳対象数 | 移行済み | 未移行 | 判定 |
|---|---:|---|---|---|
| App | 未集計 | `document.title` の一部、言語切替UI | ツールバー、進捗、エラー、ダイアログ文言多数 | 未完了 |
| Sidebar | 未集計 | なし | メニュー、ファイル操作、空状態、確認・エラーDialog | 未完了 |
| CanvasStage | 未集計 | なし | テーマ、配色、温度単位、Zoom、操作説明、空状態など | 未完了 |
| Inspector | 未集計 | `FieldInput` 呼び出しに対するデータソース表示、Field labelのtranslateOr経路 | labelKey未設定、help/resource/group、各見出し・ツールチップ・操作文言 | 未完了 |
| FieldInput | 未集計 | データソース名のみ | placeholder、選択肢、補助説明、エラー、aria-label等 | 未完了 |
| AssetInspector | 未集計 | なし | ファイル情報・操作・空状態・変換・削除文言 | 未完了 |
| MetricsDrawer | 未集計 | データソース名・カテゴリー名の翻訳関数 | Drawer内のタイトル・ボタン・検索・空状態・操作説明 | 未完了 |
| DiagnosticsDrawer | 未集計 | 見出し、severity、Diagnosticの翻訳表示経路 | jump title、空状態、23 code fallback、params未補間 | 未完了 |
| ModalDialogHost | 未集計 | 一般見出し・標準ボタンの既定値 | 呼び出し側が渡す title/message/button/placeholder の大半 | 未完了 |
| PreviewBackgroundDropdown | 未集計 | なし | ボタン名、title、listbox aria-label、項目名 | 未完了 |
| その他のDialog・Editor・Gate | 未集計 | なし | Resource追加、Boundary、Build、Deploy、CodeEditor、進捗、ContextMenu等 | 未完了 |

主要10コンポーネント中、翻訳APIの実使用が見つかったのはApp、Inspector、FieldInput、MetricsDrawer、DiagnosticsDrawer、ModalDialogHostの6つです。ただし、ほとんどは限定的な呼び出しに留まり、全表示文字列の切替を示しません。たとえば [Sidebar.tsx](src/app/components/Sidebar.tsx)、[CanvasStage.tsx](src/app/components/CanvasStage.tsx)、[AssetInspector.tsx](src/app/components/AssetInspector.tsx)、[PreviewBackgroundDropdown.tsx](src/app/components/PreviewBackgroundDropdown.tsx) は翻訳APIを使用していません。

## 4. 中国語ハードコード文字列の残存

以下は直接のJSXテキストまたは `title` / `placeholder` / `aria-label` 等の文字列を探すregexによる候補一覧です。**292件は一致数で、重複行・式中の候補を含み、固有文言数や全UI文字列の総数ではありません。** Dialog options、進捗オブジェクト、構築文字列など同検索で拾わない文言も残っています。全対象のユニークな表示文字列数は未集計です。

| ファイル | 行番号 | 文字列・用途の例 | 翻訳対象か | 判定理由 |
|---|---:|---|---|---|
| [App.tsx](src/app/App.tsx) | 252–254 | 新規作成確認Dialogのタイトル・本文・ボタン | はい | Dialog optionsに直接中国語を指定。キー指定なし |
| [App.tsx](src/app/App.tsx) | 667–699 | XML編集、保存、BINコンパイルのラベル・title | はい | 編集画面の主要操作 |
| [App.tsx](src/app/App.tsx) | 749–789 | Deploy、Metrics、診断ラベル・title | はい | 編集画面の主要操作 |
| [AddResourceDialog.tsx](src/app/components/AddResourceDialog.tsx) | 20–21 | 「添加资源」、閉じるaria-label | はい | 表示文字列・アクセシビリティ文言 |
| [AssetConflictDialog.tsx](src/app/components/AssetConflictDialog.tsx) | 57–67 | 既存ファイルの競合説明・選択ボタン | はい | ユーザー操作Dialog |
| [AssetInspector.tsx](src/app/components/AssetInspector.tsx) | 455、590–620 | ファイルなし、コード編集、Loading/Empty | はい | Inspectorの状態表示と操作 |
| [AssetInspector.tsx](src/app/components/AssetInspector.tsx) | 733–799 | ファイル情報・削除操作 | はい | ユーザー向けラベル・ボタン |
| [CanvasStage.tsx](src/app/components/CanvasStage.tsx) | 793–809 | テーマなし、切替title、テーマ名 | はい | Canvas操作・空状態 |
| [CanvasStage.tsx](src/app/components/CanvasStage.tsx) | 985–1081 | 新規テーマ、説明、配色、単位切替 | はい | 操作説明とフォーム |
| [CanvasStage.tsx](src/app/components/CanvasStage.tsx) | 1196–1235 | Canvas工具、Zoom、Previewのaria/title | はい | 操作・アクセシビリティ文言 |
| [FieldInput.tsx](src/app/components/FieldInput.tsx) | 164–192 | 入力クリア、選択肢なし | はい | 入力UIのaria/title/empty state |
| [FieldInput.tsx](src/app/components/FieldInput.tsx) | 410–466 | ファイル選択、検索、空状態 | はい | ユーザー向け入力文言 |
| [FieldInput.tsx](src/app/components/FieldInput.tsx) | 804–857 | サイズ計算、ID生成、エラー表示 | はい | 操作と検証結果 |
| [Inspector.tsx](src/app/components/Inspector.tsx) | 1063 | `field.label` をtranslateOr経由で表示 | はい | 翻訳経路はあるが、メタデータにlabelKey設定が確認できない |
| [Inspector.tsx](src/app/components/Inspector.tsx) | 1161–1181、1279–1300 | ナビゲーション・見出し・フィールドラベル | はい | Inspectorの操作・フォーム |
| [MetricsDrawer.tsx](src/app/components/MetricsDrawer.tsx) | 88–160 | title、検索、タブ、空状態、リセット | はい | データソース/カテゴリー以外の表示はハードコード |
| [PreviewBackgroundDropdown.tsx](src/app/components/PreviewBackgroundDropdown.tsx) | 88–103 | 背景名、説明、listbox aria-label | はい | 言語変更に追従するAPIなし |
| [DiagnosticsDrawer.tsx](src/app/components/drawers/DiagnosticsDrawer.tsx) | 130、151–156 | jump title、検証成功・空状態 | はい | これらの文字列は直接表示 |
| [BoundaryDialog.tsx](src/app/components/dialogs/BoundaryDialog.tsx) | 18–20 | 未読込見出し・閉じるラベル | はい | 操作Dialog |
| [BuildBinDialog.tsx](src/app/components/dialogs/BuildBinDialog.tsx) | 166、209 | ビルド成功・Deploy操作 | はい | 成功状態・操作文言 |
| [CodeEditorDialog.tsx](src/app/components/dialogs/CodeEditorDialog.tsx) | 192–268、293–407 | 編集、保存、Undo/Redo、診断・未保存確認 | はい | Editorの主要UI。Dialog optionsも独自に表示 |
| [DeviceDeployDialog.tsx](src/app/components/dialogs/DeviceDeployDialog.tsx) | 255–308、351–362、427–557 | Deploy・ID・Simulator・成功/失敗 | はい | Deploy UIと状態表示 |
| [FileOperationProgressDialog.tsx](src/app/components/FileOperationProgressDialog.tsx) | 54、66 | aria-label、進捗中の注意 | はい | 操作中の表示・アクセシビリティ |
| [ProjectDirectoryGate.tsx](src/app/components/gates/ProjectDirectoryGate.tsx) | 1–9 | 起動時のプロジェクト選択・最近使った項目 | はい | 実ブラウザーで表示確認。言語切替UIは存在しない |
| [AssetConflictDialog.tsx](src/app/components/AssetConflictDialog.tsx) | 31 | `toLocaleString("zh-CN")` | はい（表示形式） | ロケールが中国語に固定 |

### 翻訳対象外として区別

- ユーザーが付けたプロジェクト名、リソース名、ファイル名、入力値、パス、表示されるIDは自動翻訳対象外。
- XML要素名、manifest属性名、内部コード値、ファームウェア識別子は仕様値として翻訳しない。
- コメント・テストデータ・開発者向けログはUI候補数に加えていない。
- ただし、UI上の固定説明・ステータス・ボタン・アクセシビリティ文字列は翻訳対象であり、上表の未移行項目に含める。

## 5. Inspectorメタデータ監査

| 項目 | 実装状況 | テスト状況 | 未対応箇所 |
|---|---|---|---|
| `EditorFieldDefinition` | `labelKey`, `helpKey`, `descriptionKey`, `groupKey` optionalを追加 ([manifestEditorSchema.ts:17](src/app/editor/manifestEditorSchema.ts)) | 型チェックのみ。伝搬テストなし | `manifestEditorMetadata.ts` にキー割当なし |
| `FieldDefinition` | 同4キーが定義される ([manifestEditorSchema.ts:33](src/app/editor/manifestEditorSchema.ts)) | mergeFields専用テストなし | Field Help/Description/Groupの表示側利用なし |
| `EditorResourceDefinition` | labelKey・descriptionKeyはある | テストなし | groupKeyが型にない。helpKeyはresource概念として存在しない |
| `ResourceDefinition` | labelKey・descriptionKeyはある | テストなし | groupKeyが型にない。Resource label/description表示は未翻訳 |
| `mergeFields()` | labelとlabelKey、helpとhelpKey、descriptionKey、groupKeyをコピー。label/help原文も保持 ([manifestEditorSchema.ts:96–132](src/app/editor/manifestEditorSchema.ts)) | 翻訳キー伝搬テストなし | 伝搬されたhelpKey等の利用箇所なし |
| Resource生成 | labelKey・descriptionKeyはコピー ([manifestEditorSchema.ts:149–162](src/app/editor/manifestEditorSchema.ts)) | テストなし | groupは既存中国語のままコピーし、groupKeyはない |
| Inspector表示 | Field labelだけtranslateOr呼び出しあり ([Inspector.tsx:1063](src/app/components/Inspector.tsx)) | 言語変更を含むUIテストなし | 現在のメタデータはキー未設定なので既存中国語ラベルを表示。help、resource、group、descriptionは未移行 |

`labelKey` 等の型拡張は「翻訳済みメタデータ」を意味しません。実際の [manifestEditorMetadata.ts](src/app/editor/manifestEditorMetadata.ts) には4キーが現れず、`RESOURCE_DEFINITIONS` の既存ラベル・グループ・説明が中国語文字列です。

## 6. Diagnosticコード翻訳監査

集計方法: `src/app` 内のDiagnostic生成箇所を検索し、validationの `invalid-pattern` fallbackと `semantic-rules.json` の規則コードを加算。テストコードは除外。静的ソースコードは69件、validationの動的fallback `invalid-pattern` を加えて**70件**。診断生成の動的コードが将来追加される場合は再集計が必要です。

| 集計 | 件数 |
|---|---:|
| 実コード数 | 70 |
| 日本語辞書に存在 | 70 |
| 簡体字中国語辞書に存在 | 70 |
| `messageKey` が設定される（validation `item()` 経由） | 47 |
| `messageKey` がない。元messageへfallback | 23 |
| `messageParams` を診断生成時に設定する箇所 | 0 |
| 診断Drawerで `translateOr` を呼ぶ表示経路 | 1 |

全70件は両localeの `diagnostics.<code>` エントリーに対応します。ただし、コードにキーがあることと、生成時にそのキーが設定されることは別です。`validation.ts` の `item()` は文字列組み立て後に ``diagnostics.${code}` as TranslationKey `` を無条件に設定します ([validation.ts:72–82](src/app/core/validation.ts))。一方、XML、projectIO、semantic rules、compilerの生成関数では `messageKey` を付けません。表示側は `translateOr(entry.messageKey, entry.message, entry.messageParams)` を呼びます ([DiagnosticsDrawer.tsx:143](src/app/components/drawers/DiagnosticsDrawer.tsx))。

`messageParams` の設定箇所がないため、47件の翻訳キー経路でも `{field}`、`{value}`、`{path}` などの辞書補間は実行時に置換されず、そのまま表示される可能性があります。`diagnostic.message` 自体は上書きされていません。キーなし23件は元messageを表示するので詳細は保持されますが、その文言の言語切替はできません。特に `unsupported-png` はエラーごとの詳細messageが維持される反面、翻訳されません。

| Diagnostic code | messageKey | ja辞書 | zh辞書 | 表示経路 |
|---|---|---|---|---|
| `conflicting-color-tables` | なし | 有 | 有 | fallback |
| `cyclic-composite-reference` | `diagnostics.cyclic-composite-reference` | 有 | 有 | keyあり、paramsなし |
| `device-height-mismatch` | `diagnostics.device-height-mismatch` | 有 | 有 | keyあり、paramsなし |
| `device-width-mismatch` | `diagnostics.device-width-mismatch` | 有 | 有 | keyあり、paramsなし |
| `duplicate-language` | なし | 有 | 有 | fallback |
| `duplicate-resource-name` | `diagnostics.duplicate-resource-name` | 有 | 有 | keyあり、paramsなし |
| `duplicate-resources` | なし | 有 | 有 | fallback |
| `duplicate-table-color` | `diagnostics.duplicate-table-color` | 有 | 有 | keyあり、paramsなし |
| `empty-image-array` | なし | 有 | 有 | fallback |
| `empty-translation` | なし | 有 | 有 | fallback |
| `empty-widget-slot` | なし | 有 | 有 | fallback |
| `field-not-applicable` | `diagnostics.field-not-applicable` | 有 | 有 | keyあり、paramsなし |
| `image-array-size-mismatch` | `diagnostics.image-array-size-mismatch` | 有 | 有 | keyあり、paramsなし |
| `indexed8-color-check` | `diagnostics.indexed8-color-check` | 有 | 有 | keyあり |
| `insufficient-digit-images` | `diagnostics.insufficient-digit-images` | 有 | 有 | keyあり |
| `invalid-aod-count` | `diagnostics.invalid-aod-count` | 有 | 有 | keyあり |
| `invalid-boolean` | `diagnostics.invalid-boolean` | 有 | 有 | keyあり、paramsなし |
| `invalid-canvas` | `diagnostics.invalid-canvas` | 有 | 有 | keyあり |
| `invalid-canvas-radius` | `diagnostics.invalid-canvas-radius` | 有 | 有 | keyあり |
| `invalid-color` | `diagnostics.invalid-color` | 有 | 有 | keyあり、paramsなし |
| `invalid-color-table` | `diagnostics.invalid-color-table` | 有 | 有 | keyあり、paramsなし |
| `invalid-data-source` | `diagnostics.invalid-data-source` | 有 | 有 | keyあり、paramsなし |
| `invalid-decimal-digits` | なし | 有 | 有 | fallback |
| `invalid-description` | なし | 有 | 有 | fallback |
| `invalid-image-extension` | `diagnostics.invalid-image-extension` | 有 | 有 | keyあり、paramsなし |
| `invalid-number` | `diagnostics.invalid-number` | 有 | 有 | keyあり、paramsなし |
| `invalid-option` | `diagnostics.invalid-option` | 有 | 有 | keyあり、paramsなし |
| `invalid-pattern` | `diagnostics.invalid-pattern` | 有 | 有 | keyあり、paramsなし |
| `invalid-reference-syntax` | `diagnostics.invalid-reference-syntax` | 有 | 有 | keyあり、paramsなし |
| `invalid-root` | なし | 有 | 有 | fallback |
| `invalid-xml` | なし | 有 | 有 | fallback |
| `manifest-count` | なし | 有 | 有 | fallback |
| `missing-asset` | `diagnostics.missing-asset` | 有 | 有 | keyあり、paramsなし |
| `missing-attribute` | `diagnostics.missing-attribute` | 有 | 有 | keyあり、paramsなし |
| `missing-decimal-image` | `diagnostics.missing-decimal-image` | 有 | 有 | keyあり |
| `missing-description` | なし | 有 | 有 | fallback |
| `missing-first-color-group` | `diagnostics.missing-first-color-group` | 有 | 有 | keyあり、paramsなし |
| `missing-name` | `diagnostics.missing-name` | 有 | 有 | keyあり |
| `missing-normal-theme` | `diagnostics.missing-normal-theme` | 有 | 有 | keyあり |
| `missing-recolor-table` | `diagnostics.missing-recolor-table` | 有 | 有 | keyあり |
| `missing-reference` | `diagnostics.missing-reference` | 有 | 有 | keyあり、paramsなし |
| `missing-resources` | なし | 有 | 有 | fallback |
| `missing-text-source` | なし | 有 | 有 | fallback |
| `missing-theme-preview` | `diagnostics.missing-theme-preview` | 有 | 有 | keyあり |
| `missing-value-range` | なし | 有 | 有 | fallback |
| `missing-value-start` | なし | 有 | 有 | fallback |
| `number-too-large` | `diagnostics.number-too-large` | 有 | 有 | keyあり、paramsなし |
| `number-too-small` | `diagnostics.number-too-small` | 有 | 有 | keyあり、paramsなし |
| `odd-length-data-source` | `diagnostics.odd-length-data-source` | 有 | 有 | keyあり、paramsなし |
| `recolor-target-not-enabled` | `diagnostics.recolor-target-not-enabled` | 有 | 有 | keyあり、paramsなし |
| `too-many-params` | `diagnostics.too-many-params` | 有 | 有 | keyあり |
| `unknown-color-group` | `diagnostics.unknown-color-group` | 有 | 有 | keyあり、paramsなし |
| `unknown-data-source` | `diagnostics.unknown-data-source` | 有 | 有 | keyあり、paramsなし |
| `unknown-manifest-attribute` | `diagnostics.unknown-manifest-attribute` | 有 | 有 | keyあり、paramsなし |
| `unknown-manifest-extension` | `diagnostics.unknown-manifest-extension` | 有 | 有 | keyあり、paramsなし |
| `unknown-manifest-tag` | `diagnostics.unknown-manifest-tag` | 有 | 有 | keyあり、paramsなし |
| `unsorted-params` | `diagnostics.unsorted-params` | 有 | 有 | keyあり |
| `unsupported-attribute` | なし | 有 | 有 | fallback |
| `unsupported-child` | なし | 有 | 有 | fallback |
| `unsupported-device` | なし | 有 | 有 | fallback |
| `unsupported-device-attribute` | `diagnostics.unsupported-device-attribute` | 有 | 有 | keyあり、paramsなし |
| `unsupported-device-data-source` | `diagnostics.unsupported-device-data-source` | 有 | 有 | keyあり、paramsなし |
| `unsupported-device-resource` | `diagnostics.unsupported-device-resource` | 有 | 有 | keyあり、paramsなし |
| `unsupported-png` | なし | 有 | 有 | fallback。詳細message保持 |
| `unsupported-resource` | なし | 有 | 有 | fallback |
| `unsupported-root-child` | なし | 有 | 有 | fallback |
| `unsupported-theme-child` | なし | 有 | 有 | fallback |
| `unused-asset` | `diagnostics.unused-asset` | 有 | 有 | keyあり、paramsなし |
| `unverified-manifest-value` | `diagnostics.unverified-manifest-value` | 有 | 有 | keyあり、paramsなし |
| `wrong-reference-type` | `diagnostics.wrong-reference-type` | 有 | 有 | keyあり、paramsなし |

キー未設定の23件は、すべて `xml.ts`、`projectIO.ts` または `semanticRules.ts` の生成経路です。現在 `manifestFormat.ts` / `manifestEditorMetadata.ts` で `patternErrorCode` を具体的に設定する定義は検索で見つかりませんでした。validation fallbackの `invalid-pattern` は上表のとおりキー付きです。

辞書には実ソースで検出されなかった追加の診断キー7件もあります: `build-or-write-failed`, `compile-error`, `directory-open-error`, `directory-permission-denied`, `directory-restore-error`, `directory-resume-error`, `project-changed-during-build`。静的検索で生成元が特定できないため、到達性は未確認です。

## 7. DialogManager監査

実APIは `dialogManager.confirm`, `.prompt`, `.alert` で、各APIとも既存の呼び出し互換性を保っています ([dialog.ts:81–119](src/app/core/dialog.ts))。

| 種類 | 呼び出し数 | APIの翻訳フィールド | 呼び出し側でtitleKey/messageKey設定 | Host表示 | 結果 |
|---|---:|---|---:|---|---|
| confirm | 14 | titleKey/messageKey/params追加 | 0 | Hookで再描画。独自title/message/confirmText/cancelTextがあればそのまま表示 | 部分対応 |
| prompt | 3 | titleKey/messageKey/params追加。placeholderに翻訳キーなし | 0 | Hookで再描画。独自title/message/placeholder/button文言はそのまま | 部分対応 |
| alert | 38 | titleKey/messageKey/params追加 | 0 | Hookで再描画。独自title/message/confirmTextはそのまま | 部分対応 |

`ModalDialogHost` は `useTranslation()` を購読し、一般タイトル、既定の「取消/確定/了解しました」、閉じるtitleを翻訳します ([ModalDialogHost.tsx:6–8, 70–145](src/app/components/ModalDialogHost.tsx))。しかし検索上、利用側で `titleKey` / `messageKey` / paramsを渡す呼び出しはありません。既存呼び出しは中国語のtitle、message、confirmText等を直接渡すため、表示中の言語を変えてもそれらの文章は切り替わりません。入力placeholderおよびvalidate関数が返すエラーも同様です。

## 8. データソース翻訳監査

全リポジトリ検索で、UIの旧方式 `DATA_SOURCE_LABELS[id]` 表示は残っていません。現在のUIでの `DATA_SOURCE_LABELS` 直接参照は [MetricsDrawer.tsx:17,63](src/app/components/MetricsDrawer.tsx) のID列挙であり、表示labelは同じ箇所で `translateDataSourceUnknown()` に通しています。

| 参照箇所 | 内容 | 現在の方式 | 移行状況 |
|---|---|---|---|
| [device-definition/dataSourceLabels.ts:183](src/app/device-definition/dataSourceLabels.ts) | 既存ID/中国語labelの定義・互換API | IDとfallback辞書 | データ内部定義。UI直接表示ではない |
| [i18n/index.ts:97–106](src/app/i18n/index.ts) | 翻訳関数と未知IDガード | `translateDataSource`, `translateDataSourceUnknown` | API本体 |
| [FieldInput.tsx:722](src/app/components/FieldInput.tsx) | データソース選択肢 | `translateDataSourceUnknown(name)` | 移行済み |
| [Inspector.tsx:959](src/app/components/Inspector.tsx) | データソース選択肢 | `translateDataSourceUnknown(name)` | 移行済み |
| [MetricsDrawer.tsx:63–65](src/app/components/MetricsDrawer.tsx) | 全IDの列挙・label | `translateDataSourceUnknown(source)` | 移行済み |
| [core/metrics.ts:38](src/app/core/metrics.ts) | 使用中データソース一覧 | `translateDataSourceUnknown(source)` | 移行済み |
| [MetricsDrawer.tsx:176](src/app/components/MetricsDrawer.tsx) | カテゴリー表示 | `translateCategory(cat.id)` | 移行済み |

| 指標 | 結果 |
|---|---:|
| `DATA_SOURCE_LABELS` のUI直接表示 | 0 |
| `DATA_SOURCE_LABELS` をID列挙目的で直接利用するUI箇所 | 1 |
| 専用データソース翻訳関数による表示箇所 | 4 |
| カテゴリー直接表示 | 0 |
| カテゴリー翻訳関数の表示箇所 | 1 |
| 翻訳辞書のID数 / カテゴリー数 | 166 / 4 |

未知IDは元IDへfallbackする実装とテストがあります。見つかったUI利用箇所では表示時にのみ翻訳し、保存値・内部IDは既存の `name` / `source` を使い続けています。全ID維持は `dictionaries.test.ts` で検証されています。

## 9. 言語切替・初期化・永続化

| 条件 | 実装確認 | 判定 |
|---|---|---|
| 選択肢 | `LanguageSwitcher` に `ja-JP` / `zh-CN` を表示 ([LanguageSwitcher.tsx:3–19](src/app/components/LanguageSwitcher.tsx)) | 実装あり |
| 現在値・disabled | controlled select。`initialized` false時disabled | 実装あり |
| 言語変更 | `setLanguage` を直接利用。画面全体のReact state reset処理なし | コード上は即時store更新 |
| 永続化 | `ui-language` と既存workspace API、直列save queue、失敗時ログあり ([languageStore.ts:13,20–22,81–149](src/app/i18n/languageStore.ts)) | 実装あり。既存storeテストあり |
| 初期化 | React root生成前に `initializeI18n()` をawait ([main.tsx:10–20](src/app/main.tsx)) | 初期化ゲートあり |
| 初期化失敗 | store `finally` で `initialized: true` にしてfallback言語へ進む | 永久待機しない |
| document.documentElement.lang | 言語変更・初期化で同期 | 実装あり |
| ブラウザー再起動復元 | storeのread処理・ユニットテストあり | テストあり、実ブラウザー再起動は未実施 |
| 言語切替UIの配置 | Appの編集用topbar内 | ProjectDirectoryGateには存在しない |

## 10. document.title監査

`App.tsx:91–96` の言語依存effectは `t("app.title")` を設定します。一方、既存の別effect `App.tsx:556–564` は製品名をハードコードし、active project時は既存project名も含めたタイトルを設定します。両effectの実行順と依存関係により、初回mountでは後者が前者を上書きします。言語切替時は前者だけが再実行され、**project名付きタイトルが翻訳済みの製品タイトルで置き換わる**ため、`document.title` の追従・プロジェクト名保持とも不完全です。後者はversionも付与しますが、`t("app.title")` はversionを含みません。

実ブラウザーで表示されたtitleは `Vela 表盘编辑器 v0.3.0`。言語切替・プロジェクト名付き状態は検証できていません。

## 11. 新規プロジェクト名・既存データ保護

| 経路 | 確認結果 |
|---|---|
| `App.tsx:267` 新規作成 | `createBlankProject(project.device, t("project.untitled"))` で言語を渡す |
| `editorStore.ts:407–408` reset | 呼び出し時に `t("project.untitled")` を渡す |
| `editorStore.ts:358` 初期状態 | モジュール評価時に `t()` を実行。`main.tsx` の `initializeI18n()` より先にStoreがimportされるため、初期値は初期store言語（zh-CN）の文字列となる |
| `projectIO.ts:349` manifestのないproject | `createBlankProject(resolvedDevice)` のデフォルト「未命名表盘」。翻訳名が渡されない新規project経路 |
| `xml.ts:229` XML parse | `createBlankProject(device)` のデフォルト値を利用。既存プロジェクトの未指定項目fallbackとして扱われ、元のXML値は別処理で読む |
| 既存projectの自動翻訳 | 言語Store更新時にproject nameを書き換える処理は見つからず |
| UI言語の保存領域 | workspace `ui-language`。projectのmanifest/description/assetには書き込まない実装 |
| XML/JSON/Undo/Redo/BIN実測 | 自動テスト・実ブラウザーでの出力比較は未実施。Store分離からの静的確認のみ |

したがって「新規名は全作成経路で現在言語に一致」は未達です。一方、GUI言語変更で既存project名を自動翻訳するコードは確認されませんでした。

## 12. 翻訳辞書の整合性・テスト

| 項目 | 結果 |
|---|---:|
| 日本語辞書leaf key数 | 920 |
| 簡体字辞書leaf key数 | 920 |
| `ja-JP` / `zh-CN` key集合 | TypeScript `DictionaryShape` と辞書テストの検査あり。locale構造差なし |
| データソース | 166 |
| カテゴリー | 4 |
| Diagnostic辞書エントリー | 77 / locale（実コード70件、辞書だけの追加key 7件） |
| 空文字 | `common.emptyText` が各localeに1つ。意図的な空値として扱われる |
| TODO/FIXME/未翻訳マーカー | locale内検索で該当なし |
| UI統合テスト | i18nのdictionary/store/hookテストはある。主要コンポーネントの言語切替統合テストは見つからず |

キー数・集合は既存の構造型・辞書テストおよび今回の静的カウントに基づきます。辞書が整合していることは、全UIから使われることの証明ではありません。

## 13. 実ブラウザー表示確認

一時的なVite開発サーバーでChromeを開き、起動直後のProjectDirectoryGateを確認しました。画面は「プロジェクトを開く」「最近のプロジェクト」「最近の項目なし」のstart screenで、`select` 要素は0件でした。よって、**言語選択UIはprojectを開く/作成するまで利用できません**。起動時に英語・日本語・簡体字中国語が混在するGate文言も確認されました。

プロジェクトディレクトリをユーザーから提供されていないため、projectを開かず、編集画面、Canvas、Inspector、各Drawer、Dialog、二言語切替後のレイアウト・state維持は未検証です。サーバーおよび監査用browser tabは確認後停止・閉鎖済みです。

## 14. テスト・ビルド

package scriptsは `src/package.json` を確認。監査時はnpm lifecycle scriptによる補助変更を避けるため、ローカルbinを直接実行しました。

| 検証 | コマンド | 結果 |
|---|---|---|
| TypeScript | `node_modules\.bin\tsc.cmd -b --pretty false`（`src`から実行） | 成功、exit 0 |
| Vitest | `node_modules\.bin\vitest.cmd run`（`src`から実行） | 成功、26 files / 207 tests |
| Vite build | `node_modules\.bin\vite.cmd build`（`src`から実行） | 成功 |
| Build warning | minified JS chunkが500 kB超 | 警告あり。ビルド失敗ではない |
| Tauri build | 未実施 | 未検証 |

## 15. 総合監査表

「対象数」はUI文字列総数が正確に抽出できないため未集計です。Diagnosticとデータソースは定義数・表示呼出数で集計しています。

| 監査項目 | 対象数 | 完了数 | 未対応数 | 判定 |
|---|---:|---:|---:|---|
| App・共通UI | 未集計 | 一部title等 | 多数 | 未完了 |
| Sidebar | 未集計 | 0 | 多数 | 未完了 |
| Canvas | 未集計 | 0 | 多数 | 未完了 |
| Inspector | 未集計 | Field label経路のみ | Resource/help/group等 | 未完了 |
| FieldInput | 未集計 | data source表示のみ | その他の表示多数 | 未完了 |
| AssetInspector | 未集計 | 0 | 多数 | 未完了 |
| MetricsDrawer | 未集計 | data source/category | その他の表示多数 | 未完了 |
| DiagnosticsDrawer | 未集計 | 見出し/severity経路 | 23 code keyなし、paramsなし、空状態等 | 未完了 |
| Dialog | 55呼び出し | 既定文言のみ | callsite key指定0 | 未完了 |
| 言語選択UI | 1 | store操作・disabled実装 | start screenから不可、二言語UI実測なし | 条件付き |
| Diagnosticコード | 70 | 47 key設定 / 70辞書あり | 23 key未設定、47 params未設定 | 未完了 |
| データソース参照 | 4表示箇所 | 4 | 0旧直接表示 | 完了（範囲限定） |
| データソースカテゴリー | 4 | 4辞書 / 1表示API | 0 | 完了（範囲限定） |
| document.title | 1 | 翻訳effectあり | 二重effect競合、project名・version保持不全 | 未完了 |
| 新規プロジェクト名 | 複数経路 | 一部 | projectIO等に既定中国語 | 未完了 |
| 既存プロジェクト保護 | 1挙動 | 静的に更新処理なし確認 | 保存・XML/BIN比較テストなし | 条件付き |

## 16. 未対応事項（修正は行っていない）

1. Sidebar、CanvasStage、AssetInspector、各種Dialog、Build/Deploy UI、FileOperationProgressDialog、PreviewBackgroundDropdown、ProjectDirectoryGate等の中国語表示を翻訳キーに接続する。
2. Inspector metadataへlabel/help/description/group keyを実際に設定し、表示側で適用する。Resource groupKeyの型と利用も整合させる。
3. 70 Diagnosticの全生成経路に正しいキーを設定する。文字列補間用 `messageParams` を生成し、`unsupported-png` の詳細を保持する。
4. Dialogの55呼び出しを調査してキー・paramsを渡す。custom button/placeholder/validation文言も扱う。
5. 起動ProjectDirectoryGateにも言語選択を配置するか、要件上の利用開始時点を明確にする。
6. `document.title` の更新を一箇所に統合し、翻訳・version・既存project nameを同時に保持する。
7. projectIO等の全新規project作成経路へ作成時の言語名を渡す。Store初期化順も確認する。
8. 残るUI文言の二言語実表示、言語変更後の保持、レイアウト崩れ、保存復元、XML/JSON/Undo/Redo/BIN不変性を統合テスト・ブラウザーで確認する。

## 17. 第4部完了判定

**未完了。**

辞書は920キーで構造整合し、データソース166件・カテゴリー4件の表示API、言語Storeの永続化、起動時の初期化待機、型チェック・既存テスト・ビルド成功は確認できました。しかし、主要UIに多数の未翻訳ハードコードが残り、Diagnosticでは23/70コードが翻訳キー未設定、キー付き47件もparams未設定です。Dialogは呼び出し側で翻訳キーを使わず、Inspector metadataも既存ラベルへキーが設定されていません。さらにtitle競合、新規名の未対応経路、start screenで言語切替不可が残り、ブラウザーで主画面を確認できていません。したがって「主要UIの翻訳適用完了」「Diagnostic・Dialogの動的翻訳」「切替後の実表示確認」の完了基準を満たしません。
