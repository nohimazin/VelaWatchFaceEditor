# 第4部・3G-A 既存UI翻訳対応状況 監査レポート

- 監査日: 2026-11-30
- 対象: VelaWatchFaceEditor（ja-JP / zh-CN）
- 種別: 読み取り専用監査（本レポートの新規作成以外の変更なし）
- 基準HEAD: `24ec74b`（`feat(i18n): add translation inventory for VelaWatchFaceEditor dialogs and implement dialogManager integration`）
- 参照資料: `i18n_part4_completion_audit.md`（旧HEAD監査）、`i18n_diagnostic_inventory.md`、`i18n_dialog_inventory.md`、`i18n_detailed_design_report_v5.md`

---

## A. 調査概要

### A-1. 目的

第4部・3G-Aとして、既存UIの固定文言が ja-JP / zh-CN の翻訳経路に接続されているかを再調査し、未対応箇所・要確認箇所・データソース／カテゴリー／独自ダイアログの問題を洗い出して、第4部の残作業計画を提示する。

### A-2. 調査対象

| 区分 | 件数 | 内容 |
|---|---:|---|
| `src/app` 非テスト `.ts` | 54 | core / editor / device-definition / i18n / store / hooks |
| `src/app` 非テスト `.tsx` | 30 | 画面・ダイアログ・レンダラー・エントリーポイント |
| 非テスト合計 | **84** | |
| テストファイル | 31 | `*.test.ts` / `*.test.tsx`（新規未追跡2件を含む） |
| 合計 | **115** | |

主な監査対象は、画面（`App` / `Sidebar` / `CanvasStage` / `Inspector` / `AssetInspector` / `MetricsDrawer` / `DiagnosticsDrawer` / `PreviewBackgroundDropdown`）、独自ダイアログ8種、共通ホスト（`ModalDialogHost`）、ゲート（`ProjectDirectoryGate`）、レンダラー、コアの表示文字列発生源。

### A-3. 調査方法

1. `src/app` 全 `.ts/.tsx` を走査し、コメント行を除いた CJK 含有行を抽出（**59ファイル / 3,362行**。うち辞書 `ja-JP.ts` 904行・`zh-CN.ts` 1,009行、`manifestEditorMetadata.ts` 230行、`dataSourceLabels.ts` 166行を含む）。
2. 文字列・JSXテキスト・`title` / `aria-label` / `placeholder` を対象に、表示経路（直接JSXか、プロパティ経由か、コア関数の戻り値か）を手動追跡。
3. 既存辞書の値とソース中の中国語を正規化して逆引きし、既存キーへ対応付け。対応キーが無いものは「新規キー必要」とした。
4. `t(` / `translateOr(` / `translateDataSource*` / `translateCategory` / `useTranslation` / `titleKey` / `messageKey` の全使用箇所を機械抽出。
5. `dialogManager.confirm/prompt/alert` の全呼び出しを抽出し、キー指定の有無を確認。
6. 既存テスト31ファイルの記述を確認（**実行はしていない**。理由は A-5）。

### A-4. 判定基準

- **対応済み**: 表示文字列が辞書キー経由で、言語切替に追従して再レンダーされる。
- **未対応**: 固定の中国語文字列が直接表示され、言語切替に追従しない。
- **対象外**: ユーザー入力、動的値、内部ID、仕様名、出力データ、テスト専用文字列など。
- **要確認**: 表示経路・責務・仕様名との境界が一意に決められないもの。

`@Translation` / `translationText()` / `watchfaceDisplayName()` による文字盤データ内の翻訳情報は、GUI翻訳とは完全に分離して扱い、本監査の対応率母数に含めない。

### A-5. 調査上の制約

- `package.json` は `src/package.json` にあり、`npm test` の `pretest` が `version:sync`（ファイル書き込み）を実行する。読み取り専用条件を守るため**テストは実行していない**。件数はテスト記述の静的カウント（**31ファイル / 214 個の `it`/`test` ブロック**）であり、実行結果ではない。
- TypeScript 7.0.2 は従来のコンパイラーJS APIを公開しないため、AST解析ではなく行ベース・スキャナ＋手動確認を併用した。
- 動的テンプレート（`` `...${x}...` ``）は文字列全体を1件として数え、補間部分は「動的値」欄に分離した。
- 同一文言が複数箇所にある場合、表示経路ごとに1行として扱った。**ユニーク文言総数は算出していない**（後述 I-4）。

### A-6. Git状態（監査時点）

- ブランチ: `main`
- HEAD: `24ec74b05b8c675a07953823e440f97e08d51fde`
- 未コミット変更: **10ファイル変更（+314 / -23）＋未追跡2ファイル**
  - 変更: `App.tsx` / `AssetInspector.tsx` / `CanvasStage.tsx` / `ModalDialogHost.test.ts` / `Sidebar.tsx` / `dialogConfirmI18n.test.ts` / `dialogs/CodeEditorDialog.tsx` / `dictionaries.test.ts` / `locales/ja-JP.ts` / `locales/zh-CN.ts`
  - 未追跡: `dialogAlertI18n.test.ts` / `dialogPromptI18n.test.ts`
- 未コミット差分の内容は、主に `dialogManager.alert()` への `titleKey` / `messageKey` / `messageParams` 追加（DialogManager移行の継続）と、`dialog` 名前空間への CodeEditor 用キー追加である。本監査はこの未コミット状態を現行状態として評価した。

---

## B. 翻訳対応済み

### B-1. 基盤

| 項目 | 状態 | 根拠 |
|---|---|---|
| 初期化 | 対応 | `main.tsx` が `await initializeI18n()` 後に `<App />` を描画 |
| 公開API | 対応 | `t` / `translateOr` / `getTranslation` / `interpolate` / `translateDataSource` / `translateDataSourceUnknown` / `translateCategory` |
| 言語状態 | 対応 | Zustand `languageStore`。初期化Promise共有、保存Queue、`detectLanguage`、`html lang` 同期 |
| React連携 | 対応 | `useTranslation()` が言語変更で再レンダー |
| 言語切替UI | 対応 | `LanguageSwitcher` は全文字列が `settings.language*` キー |

### B-2. 辞書

| 項目 | 結果 |
|---|---|
| ja-JP 葉数 | **1,011** |
| zh-CN 葉数 | **1,011** |
| キー集合一致 | 完全一致（ja-only / zh-only なし） |
| 名前空間数 | 19 |
| 内訳 | common 59 / menu 11 / app 47 / sidebar 58 / canvas 62 / inspector 106 / resource 30 / dataSource 166 / metrics 24 / dialog 105 / file 97 / build 15 / deploy 37 / diagnostics 87 / validation 14 / error 48 / tooltip 14 / settings 18 / project 13 |
| ソース中のリテラルキー使用 | 102件。ja/zh 双方に欠落なし |
| 動的キー使用 | 17件（`translateOr(entry.messageKey)`、`t(\`diagnostics.severity.${severity}\`)`、`t(\`metrics.category.${id}\`)` など） |

`dialog` 名前空間は旧監査時の14から **105** へ拡張され、未コミット差分で CodeEditor 用の `unsavedTitle` / `unsavedMessage` / `keepEditing` / `discardAndClose` / `saveAndClose` / `saving` / `save` も追加済み。

### B-3. DialogManager

| 項目 | 結果 |
|---|---|
| 呼び出し総数 | **55**（confirm 14 / prompt 3 / alert 38） |
| `titleKey` + `messageKey` を持つ呼び出し | **55 / 55（100%）** |
| prompt の `placeholderKey` | **3 / 3** |
| 表示側 | `ModalDialogHost` がタイトル・本文・確定/取消・placeholder・検証エラーを翻訳 |
| 検証テスト | `dialogConfirmI18n.test.ts`（14件監査）、`dialogAlertI18n.test.ts`（新規）、`dialogPromptI18n.test.ts`（新規）、`ModalDialogHost.test.ts` |

旧監査の「呼び出し側キー指定0」は現行では**解消済み**。呼び出し側に残る中国語の `title` / `message` は、キー未定義時のフォールバックであり、通常表示では使われない（B-6参照）。

### B-4. 診断

| 項目 | 結果 |
|---|---|
| `DIAGNOSTIC_MESSAGE_KEYS` のコード→キー対応 | **78組 / 77ユニークキー** |
| ja-JP / zh-CN の欠落 | **0** |
| キー付与経路 | `withDiagnosticMessageKey()` を `projectIO` / `validation` / `xml` / `App` / `BuildBinDialog` で適用 |
| 表示経路 | `DiagnosticsDrawer` / `BoundaryDialog` / `BuildBinDialog` / `ProjectDirectoryGate` が `translateOr(entry.messageKey, entry.message, entry.messageParams)` |
| パラメーター補間 | `messageParams` を使用（`dictionaries.test.ts` / `diagnosticI18n.test.ts`） |

`core/validation.ts` / `core/xml.ts` / `core/projectIO.ts` / `core/description.ts` の中国語 `message` は、**キーを持つ診断のフォールバック**であり、通常は翻訳済みキーが表示される。

### B-5. データソース・カテゴリー

| 項目 | 結果 |
|---|---|
| データソース数 | **166**（time 57 / health 56 / weather 43 / system 10） |
| 辞書 `dataSource.*` | 166件。zh-CN の値は旧 `DATA_SOURCE_LABELS` と一致（テストで担保） |
| UI表示経路 | `FieldInput.tsx:722` / `Inspector.tsx:959` / `MetricsDrawer.tsx:63-66` / `core/metrics.ts:38` が `translateDataSourceUnknown()` |
| カテゴリー | 4件（`metrics.category.time/health/weather/system`）。`MetricsDrawer.tsx:176` が `translateCategory()` |
| 検索 | `MetricsDrawer` の検索は翻訳後ラベルと生IDの両方に一致 |

### B-6. コンポーネント別の対応状況

「対応API」は、そのコンポーネントが翻訳経路を1つでも持つかを示す。**部分対応は完全翻訳を意味しない**。

| # | コンポーネント | 対応API | 対応済み範囲 | 判定 |
|---:|---|---|---|---|
| 1 | `App.tsx` | `useTranslation` / キー付きDialog | `document.title` の`app.title` effect、Dialogのキー、一部WIP | 部分対応 |
| 2 | `Sidebar.tsx` | Dialogキーのみ | 確認・警告・入力Dialog 36呼び出しがキー経由 | 部分対応 |
| 3 | `CanvasStage.tsx` | Dialogキーのみ | プレビュー失敗・テーマ削除警告 | 部分対応 |
| 4 | `Inspector.tsx` | `translateOr` / `translateDataSourceUnknown` | 子フィールドの `labelKey`、データソース選択肢 | 部分対応 |
| 5 | `FieldInput.tsx` | `translateDataSourceUnknown` | データソース選択肢のみ | 部分対応 |
| 6 | `AssetInspector.tsx` | Dialogキーのみ | 変換失敗・完全削除失敗 | 部分対応 |
| 7 | `MetricsDrawer.tsx` | `useTranslation` / `translateDataSource*` / `translateCategory` | データソース名・カテゴリー名のみ | 部分対応 |
| 8 | `DiagnosticsDrawer.tsx` | `useTranslation` / `translateOr` | 見出し・severity・診断本文（4文言残存） | 部分対応 |
| 9 | `ModalDialogHost.tsx` | `useTranslation` / `translateOr` | ホストの全標準UI | 完全対応 |
| 10 | `LanguageSwitcher.tsx` | `useTranslation` | 全UI | 完全対応 |
| 11 | `PreviewBackgroundDropdown.tsx` | なし | なし（キーは存在） | 未対応 |
| 12 | `AddResourceDialog.tsx` | なし | なし（キーは存在） | 未対応 |
| 13 | `AssetConflictDialog.tsx` | なし | なし（キーは存在） | 未対応 |
| 14 | `FileOperationProgressDialog.tsx` | なし | なし（キーは存在） | 未対応 |
| 15 | `BoundaryDialog.tsx` | `translateOr`（診断のみ） | 診断一覧のみ | 部分対応 |
| 16 | `BuildBinDialog.tsx` | `translateOr`（診断のみ） | 診断一覧のみ | 部分対応 |
| 17 | `CodeEditorDialog.tsx` | `translateOr`（診断のみ） | 診断一覧＋保存失敗Alert | 部分対応 |
| 18 | `ProjectDirectoryGate.tsx` | `translateOr`（診断のみ） | 診断一覧のみ | 部分対応 |
| 19 | `DeviceDeployDialog.tsx` | なし | なし | 未対応 |
| 20 | `ContextMenu.tsx` | なし | なし（`label` は呼び出し側由来） | 未対応（間接） |
| 21 | `CodeMirrorEditor.tsx` | なし | なし（既定placeholder1件） | 未対応 |
| 22 | `previewImages.tsx` / renderers | なし | なし（キーは存在） | 未対応 |

集計: **完全対応 2 / 部分対応 12 / 未対応 8（+間接1）＝ 22区分**。

---

## C. 翻訳未対応

「現在言語」は、その文字列が現状表示される言語（中国語ハードコード）。「テスト」は当該文言の翻訳を検証するテストの有無。既存キーがある場合は「既存」、無い場合は「新規」と明記した。

### C-1. App（ツールバー・タイトル・進捗）

| ファイル | 行 | 表示文言（原文） | 現在言語 | 未対応理由 | 動的値 | 推奨キー | 使用API | テスト |
|---|---:|---|---|---|---|---|---|---|
| `App.tsx` | 582-588 | `Vela 表盘编辑器 v${VERSION}` / `${projectName} · ${baseTitle}` | zh | `document.title` を中国語固定で上書き。93-97行の `t("app.title")` effect を後段が上書き | バージョン、プロジェクト名 | 既存 `app.titleWithVersion` / `app.projectMeta` | `t` | なし |
| `App.tsx` | 664 | `${name} · ${deviceLabel}，点击编辑项目属性` | zh | ツールバーtitle | 名前、デバイス | 既存 `app.projectMeta` | `t` | なし |
| `App.tsx` | 689-692 | `查看与编辑 manifest.xml 源码` / `编辑XML` | zh | 主要操作ボタン | – | 既存 `app.editXml` / `app.editXmlTooltip` | `t` | なし |
| `App.tsx` | 700-703 | `正在保存项目` / `所有修改均已保存 (Ctrl+S)` / `有未保存修改…` / `保存中` / `保存项目` | zh | 保存状態とボタン | 状態 | 既存 `app.saveStatus*` / `app.saveProject` | `t` | なし |
| `App.tsx` | 715-724 | `项目存在阻断错误…` / `当前有未保存修改…` / `正在保存项目…` / `打开编译打包面板` / `编译BIN` | zh | コンパイル可否とtitle | 状態 | 既存 `app.compileBlocked` / `app.compileUnsaved` / `app.compileSaving` / `app.compileTooltip` / `app.compile` | `t` | なし |
| `App.tsx` | 734-737 | `关闭当前项目` / `关闭项目` | zh | 主要操作 | – | 既存 `app.closeProject` | `t` | なし |
| `App.tsx` | 743-761 | `历史操作` / `撤销 (Ctrl+Z)` / `撤销` / `重做 (Ctrl+Y)` / `重做` | zh | aria-label / title | – | 既存 `app.history` / `common.undo` / `common.redo` / `tooltip.ctrlUndo` / `tooltip.ctrlRedo` | `t` | なし |
| `App.tsx` | 774-793 | `打开模拟器部署面板…` / `部署到模拟器` / `模拟数据 (已自定义 N 项)` / `统一编辑模拟数据` / `模拟数据` | zh | Deploy/Metricsボタン | 件数 | 既存 `app.deployTooltip` / `app.deploy` / `app.metricsCustomized` / `app.metricsTooltip` / `app.metrics` | `t` | なし |
| `App.tsx` | 805-814 | `关闭项目诊断` / `发现 N 个阻断错误…` / `发现 N 个潜在警告…` / `项目质量良好…` / `N 错误` / `N 警告` / `良好` | zh | 診断ボタン | 件数 | 既存 `app.diagnostics*` | `t` | なし |
| `App.tsx` | 827-829 | `拖动调整左侧栏宽度` / `拖动调整属性栏宽度` | zh | リサイザーtitle | – | 既存 `app.resizeSidebar` / `app.resizeInspector` | `t` | なし |
| `App.tsx` | 864 | `XML 解析失败，请检查语法` | zh | フォールバックエラー | – | 既存 `app.xmlParseFailed` | `t` | なし |
| `App.tsx` | 236-241, 303-308, 324-345, 378-400, 422-426 | 復元/新規作成/権限/解析の各起動ゲート診断 | zh（表示はキー） | `withDiagnosticMessageKey()` 適用済み。中国語はフォールバック | パス、エラー詳細 | 既存 `diagnostics.directory-*` / `file.*` | `translateOr` | `diagnosticI18n.test.ts` |
| `App.tsx` | 253-261, 457-467 | 新規作成確認・未保存確認Dialog | zh（表示はキー） | `titleKey`/`messageKey`/`confirmTextKey` 済み。55呼び出し全体でキー欠落0 | パス、件数 | 既存 `file.newProjectConfirm*` / `file.createNewProject` / `dialog.closeProject*` | `dialogManager` | 一部 |

> 注: `App.tsx` の93-97行は `t("app.title")` を設定するが、581-589行の effect がマウント時に後から中国語タイトル（プロジェクト名付き）を設定する。言語切替時は93-97行だけが再実行されるため、**プロジェクト名が消えたタイトルに変わる**。初期表示と言語切替後でタイトル仕様が一致しない実害のある不整合。

### C-2. Sidebar

| ファイル | 行 | 表示文言（原文） | 現在言語 | 未対応理由 | 動的値 | 推奨キー | 使用API | テスト |
|---|---:|---|---|---|---|---|---|---|
| `Sidebar.tsx` | 56 | `基础` / `数据` / `组合`（`RESOURCE_GROUP_ORDER`） | zh | 表示名と内部グループ識別子を兼用 | – | 既存 `sidebar.groupBase/groupData/groupComposite`（識別子はIDへ分離） | 新規 `t` | なし |
| `Sidebar.tsx` | 215 | `系统保留文件夹…` / `拖到其他文件夹可移动` / `可接收文件或文件夹` | zh | ツリーノードtitle | 予約/通常 | 既存 `sidebar.reservedFolder` / `sidebar.dragToMove` / `sidebar.dropHint` | `t` | なし |
| `Sidebar.tsx` | 221, 1666 | `展开` / `折叠` / `展开分组` / `折叠分组` | zh | title | 状態 | 既存 `common.expand` / `common.collapse` / `sidebar.expandGroup` / `sidebar.collapseGroup` | `t` | なし |
| `Sidebar.tsx` | 241-244 | `导入文件` / `新建子文件夹` / `重命名文件夹` / `永久删除文件夹` | zh | フォルダー操作title | – | 既存 `sidebar.importAsset` / `sidebar.newSubfolder` / `sidebar.renameFolder` / `sidebar.deleteFolder` | `t` | なし |
| `Sidebar.tsx` | 316-325 | `Lua 脚本` / `数据配置` / `二进制数据` / `文本文件` | zh | ファイル種別title | 拡張子 | 既存 `sidebar.fileType*` | `t` | なし |
| `Sidebar.tsx` | 359 | `单击选择；Ctrl 多选；Shift 连选；拖到文件夹可移动` | zh | 操作説明title | – | 既存 `sidebar.selectHint` | `t` | なし |
| `Sidebar.tsx` | 376-398 | `另存为 PNG` / `导出文件` / `重命名文件` / `永久删除文件` | zh | ファイル操作title | – | 既存 `sidebar.saveAsPng` / `sidebar.exportFile` / `sidebar.renameFile` / `sidebar.deleteFile` | `t` | なし |
| `Sidebar.tsx` | 445 | `静态预览：${typeLabel}` | zh | サムネイルtitle | 種別 | 既存 `sidebar.staticPreview` | `t` | なし |
| `Sidebar.tsx` | 528-537 | `拖动排序` / `复制资源` / `添加到当前主题` | zh | リソース行title | – | 既存 `sidebar.dragToReorder` / `sidebar.copyResource` / `sidebar.addToTheme` | `t` | なし |
| `Sidebar.tsx` | 740-777 | `复制图层` / `置于顶层` / `上移一层` / `下移一层` / `置于底层` / `删除图层` | zh | コンテキストメニュー項目 | – | 既存 `canvas.duplicateLayer` / `canvas.bringToFront` / `canvas.moveUp` / `canvas.moveDown` / `canvas.sendToBack` / `canvas.deleteLayer` | `t` | なし |
| `Sidebar.tsx` | 1533-1536 | `编辑器侧栏` / `布局` / `资源` / `文件` | zh | タブaria-labelとラベル | – | 既存 `sidebar.editorSidebar` / `sidebar.layout` / `sidebar.resources` / `sidebar.files` | `t` | なし |
| `Sidebar.tsx` | 1617-1650 | `单击选中布局，双击跳转…` / `复制布局` / `暂无布局` / `搜索名称或类型` / `添加资源` | zh | ツールバー・空状態 | 件数 | 既存 `sidebar.layoutSelectHint` / `sidebar.copyLayout` / `sidebar.noLayouts` / `sidebar.searchResource` / `sidebar.addResource` | `t` | なし |
| `Sidebar.tsx` | 1711-1712, 1763-1764 | `未找到匹配资源` / `请尝试…新建资源` / `resources 目录为空` / `点击“导入资源”…` | zh | 空状態 | – | 既存 `sidebar.noResources` / `noResourcesHint` / `resourcesEmpty` / `resourcesEmptyHint` | `t` | なし |
| `Sidebar.tsx` | 997, 1076, 1230 | `defaultValue: "新建文件夹"` / `currentName` | zh（初期入力値） | 入力欄の初期値。表示文言かユーザー入力初期値か要判断 | 現在名 | `dialog.newFolderDefault`（新規） | `t` | なし |

> 注: `Sidebar.tsx` のDialog本文・タイトル・検証フォールバック（925-1520行）は `titleKey`/`messageKey` 済み。中国語はフォールバックであり **未対応件数には含めない**（B-6方針）。`id` 系の独自Alert（1040行など）も同様。

### C-3. CanvasStage

| ファイル | 行 | 表示文言（原文） | 現在言語 | 未対応理由 | 動的値 | 推奨キー | 使用API | テスト |
|---|---:|---|---|---|---|---|---|---|
| `CanvasStage.tsx` | 478-492 | `无法删除主题` / `表盘工程至少需要保留一个主题。` / `删除主题` / `确定要删除主题“…”吗？…` | zh | 削除Alertのフォールバック（キーあり） | テーマ名 | 既存 `canvas.cannotDeleteTheme` / `atLeastOneTheme` / `deleteThemeTitle` / `deleteThemeMessage` | `t` | なし |
| `CanvasStage.tsx` | 631-668 | `复制图层` / `置于顶层` / `上移一层` / `下移一层` / `置于底层` / `删除图层` | zh | レイヤー操作 | – | 既存 `canvas.*Layer` / `bringToFront` / `sendToBack` / `moveUp` / `moveDown` | `t` | なし |
| `CanvasStage.tsx` | 802, 836, 895 | `尚无主题` / `普通主题（N）` / `息屏AOD 主题（N）` | zh | テーマ一覧見出し | 件数 | 既存 `canvas.noThemes` / 新規 `canvas.normalThemesCount` / `canvas.aodThemesCount` | `t` | なし |
| `CanvasStage.tsx` | 818-875 | `切换当前编辑主题` / `息屏` / `普通` / `未命名` / `背景色: …` / `N 个图层` / `克隆此主题` / `删除此主题` / `至少保留一个主题` | zh | テーマカードUI | 色、件数、名前 | 既存 `canvas.switchTheme` / `canvas.aod` / `canvas.normal` / `common.unnamed` / `canvas.background` / `canvas.cloneTheme` / `canvas.deleteTheme` / `canvas.keepOneTheme` ＋ 新規 `canvas.layoutCount` | `t` | なし |
| `CanvasStage.tsx` | 958-978 | `在右侧属性面板配置当前主题…` / `配置主题属性` / `属性` / `新建或复制主题` / `新建` | zh | 空状態と操作 | – | 既存 `canvas.configureTheme` / `canvas.themeProperties` / `canvas.properties` / `canvas.newTheme` / `canvas.new` | `t` | なし |
| `CanvasStage.tsx` | 994-1024 | `新建普通主题` / `亮屏默认展示…` / `新建息屏主题(AOD)` / `低功耗常亮…` / `克隆当前主题` / `复制“…”全部图层` | zh | 新規テーマメニュー | テーマ名 | 既存 `canvas.newNormalTheme` / `newNormalThemeHint` / `newAodTheme` / `newAodThemeHint` ＋ 新規 `canvas.cloneThemeHint` | `t` | なし |
| `CanvasStage.tsx` | 1034-1071 | `预览配色` / `仅影响画布预览…` / `配色` / `当前预览颜色: …` / `选择预览配色` / `快捷色块` / `选择为 …` / `未配置颜色表` | zh | 配色ツール | 色 | 既存 `canvas.previewColor*` / `canvas.colors` / `canvas.choosePreviewColor` / `canvas.quickColors` / `canvas.switchToColor` / `canvas.noColorTable` | `t` | なし |
| `CanvasStage.tsx` | 1067 | `项目中已有图层启用换色，但未配置…recolorTable…` | zh | 長文警告 | – | 既存 `canvas.recolorMissing` | `t` | なし |
| `CanvasStage.tsx` | 1075-1090 | `温度单位切换` / `用于预览…` / `温度` / `切换为摄氏度 (℃)` / `切换为华氏度 (℉)` | zh | 温度単位UI | – | 既存 `canvas.temperatureUnit` / `temperatureUnitHint` / `temperature` / `switchToCelsius` / `switchToFahrenheit` | `t` | なし |
| `CanvasStage.tsx` | 1205-1252 | `画布辅助工具` / `按住拖动调整位置…` / `网格: 已关闭…` / `放大` / `缩小` / `重置为 100%` / `适合窗口` / `正在生成预览图...` / `生成预览图` / `模拟时间 …` / `拖动元素调整坐标` / `选择元素开始编辑` | zh | キャンバスツールバー | 時刻、テーマ名 | 既存 `canvas.canvasTools` / `toolPositionHint` / `gridOff` / `gridTopLeft` / `gridCenter` / `zoomIn` / `zoomOut` / `resetZoom` / `fitWindow` / `generatingPreview` / `generatePreview` / `dragElement` / `selectElement` ＋ 新規 `canvas.simulatedTime` | `t` | なし |
| `CanvasStage.tsx` | 323 | `${ref} · (${x}, ${y}) · 双击跳转到对应资源` | zh | 要素ツールチップ | 座標 | 既存 `canvas.jumpToResource` | `t` | なし |
| `CanvasStage.tsx` | 463-464 | `生成预览图失败` / `生成预览图时发生错误` | zh | プレビュー失敗Alert（キーあり） | – | 既存 `canvas.previewFailed` / `previewError` / `dialog.previewGeneration*` | `t` | なし |

### C-4. Inspector

| ファイル | 行 | 表示文言（原文） | 現在言語 | 未対応理由 | 動的値 | 推奨キー | 使用API | テスト |
|---|---:|---|---|---|---|---|---|---|
| `Inspector.tsx` | 1063 | 子フィールドの `label` | zh | `translateOr(field.labelKey, field.label)` だが **`labelKey` が全メタデータで未設定** | ラベル | 新規 `editor.field.*`（185件） | `translateOr` | なし |
| `Inspector.tsx` | 1141-1181 | `属性面板` / `项目配置` / `主题属性` / `布局节点` / `资源详情` / `文件详情` / `属性导航` / `后退` / `前进` | zh | 見出し・ナビ | – | 既存 `inspector.panel` / `projectConfig` / `themeProperties` / `layoutNode` / `resourceDetails` / `fileDetails` / `navigation` / `backTooltip` / `forwardTooltip` / `common.forward` | `t` | なし |
| `Inspector.tsx` | 1266-1300 | `未命名项目` / `编辑项目名称` / `项目属性` / `目标设备` / `表盘属性` | zh | プロジェクト属性 | 名前 | 既存 `inspector.unnamedProject` / `editProjectName` / `projectProperties` / `targetDevice` / `watchfaceProperties` | `t` | なし |
| `Inspector.tsx` | 1315-1390 | `主题预览 · …` / `息屏主题` / `普通主题` / `主题预览图` / `未命名主题` / `编辑主题名称` / `删除主题` / `确定要删除主题…` | zh | テーマ属性 | 名前 | 既存 `inspector.themePreviewOf` / `aodTheme` / `normalTheme` / `themePreviewImage` / `editThemeName` / `deleteThemeMessage` / `canvas.deleteThemeTitle` | `t` | なし |
| `Inspector.tsx` | 1417-1439 | `布局坐标` / `删除布局元素` / `确定要删除布局元素 “…” 吗？` / `删除布局` | zh | レイアウト属性 | ref | 既存 `inspector.layoutCoordinates` / `deleteLayout` / `deleteLayoutMessage` / `deleteLayoutConfirm` | `t` | なし |
| `Inspector.tsx` | 1455-1514 | `普通文本` / `圆弧文本` / `系统组件` / `应用参数` / `自动布局` / `属性调整确认` / `…是否继续？` / `继续切换` / `切换槽位类型` / `…Widget 选项…` / `清空并切换` / `清空 args` / `关闭自动布局` / `…对齐与间距…` / `清空并关闭` | zh | テキスト/スロット/自動レイアウトのDialog | – | 既存 `inspector.*` / `dialog.*`（多数） | `t` | なし |
| `Inspector.tsx` | 1537-1582 | `基础属性` / `通用属性` / `删除资源` / `确定要删除资源 “${name}” 吗？…` | zh | セクション見出し・削除 | 名前 | 既存 `inspector.basicProperties` / `commonProperties` / `deleteResource` / `deleteResourceMessage` | `t` | なし |
| `Inspector.tsx` | 170, 193 | `需先在表盘设置动态颜色表` / `已继承表盘全局配色…共 N 色…` | zh | 換色ヒント | 色数 | 既存 `inspector.recolorTableRequired` / `dynamicRecolor*` ＋ 新規 `inspector.inheritedColorsHint` | `t` | なし |
| `Inspector.tsx` | 271, 332 | `编辑名称` / `大小：…` / `尺寸：…` | zh | 名称編集・寸法 | 寸法 | 既存 `common.edit` / `inspector.size` / `common.unitPixel` | `t` | なし |
| `Inspector.tsx` | 575-579 | `主轴对齐（纵轴）` / `交叉轴对齐（横轴）` / `多行对齐（…）` | zh | 動的に組み立てる配置ラベル | 軸 | 既存 `inspector.mainAxisAlign` / `crossAxisAlign` / `multiLineAlign` ＋ 新規 `axisVertical`/`axisHorizontal` | `t` | なし |
| `Inspector.tsx` | 713, 750, 767, 819-828 | `${tag} 列表` / `暂无{sectionTitle}` / `批量添加 10 项` / `添加子项` / `在末尾批量添加…` / `+10 项` | zh | 子項目リストUI | タグ、件数 | 既存 `inspector.addChild*` / `childItems` ＋ 新規 `inspector.childListOf` / `emptySection` / `batchAdd10` | `t` | なし |
| `Inspector.tsx` | 1094-1123 | `表盘属性 · …` / `主题「…」· …` / `…子项 N · …` / `被 N 处引用` / `跳转到引用位置` | zh | 参照パンくず | 型、名、件数 | 既存 `app.previewMissingMessage` 等は不一致。新規 `inspector.referenceBreadcrumb*` / `referenceCount` / `jumpToReference` | `t` | なし |

> `Inspector.tsx:1063` の `translateOr(field.labelKey, ...)` は子フィールドのみ。トップレベルの `FieldInput` は `field.label` を直接描画する（C-5）。

### C-5. FieldInput

| ファイル | 行 | 表示文言（原文） | 現在言語 | 未対応理由 | 動的値 | 推奨キー | 使用API | テスト |
|---|---:|---|---|---|---|---|---|---|
| `FieldInput.tsx` | 13 | `普通` / `息屏`（`THEME_TYPE_LABELS`） | zh | テーマ種別の表示名 | – | 既存 `canvas.normal` / `canvas.aod` | `t` | なし |
| `FieldInput.tsx` | 15-63 | `压力` / `呼吸放松` / `心率` / `睡眠` / `血氧` … 全48件（`JUMP_APP_LABELS`） | zh | 起動アプリ選択肢。**辞書キーなし** | – | 新規 `inspector.jumpApp.*`（48件。ブランド名は原語維持方針を別途定義） | `t` | なし |
| `FieldInput.tsx` | 164-165 | `清除内容` / `清除已填内容` | zh | Comboboxのaria/title | – | 既存 `inspector.clearContent` | `t` | なし |
| `FieldInput.tsx` | 180, 190, 192 | `展开选项` / `暂无可用引用资源` / `无匹配选项` | zh | 選択UIのtitle・空状態 | – | 既存 `inspector.expandOptions` / `noReference` / `noMatch` | `t` | なし |
| `FieldInput.tsx` | 276, 280, 285 | `基础组件 · …` / `引用无效` / `未设置` | zh | オプション詳細・placeholder | 型 | 既存 `sidebar.groupBase` / `inspector.invalidReference` / `common.notSet` | `t` | なし |
| `FieldInput.tsx` | 408-419 | `（文件不存在）` / `请选择文件` / `筛选文件名或路径` / `清除筛选` | zh | アセット選択UI | – | 既存 `inspector.chooseFile` / `filterFiles` / `clearFilter` | `t` | なし |
| `FieldInput.tsx` | 466 | `无匹配文件` | zh | 空状態 | – | 既存 `inspector.noMatchingFiles` | `t` | なし |
| `FieldInput.tsx` | 531-582 | `需设备支持` / `可能与真机存在差异` / `需先在表盘配置「动态颜色表」` / `需先指定引用素材` / `引用素材未开启允许换色` / `未验证值 ${v}` | zh | 入力補助・ブロック理由 | 値 | 既存 `inspector.deviceRequired` / `deviceDiff` / `recolorTableRequired` / `referenceAssetRequired` / `recolorNotEnabled` / `unverifiedValue` | `t` | なし |
| `FieldInput.tsx` | 592, 851 | `field.label`（トップレベル全フィールド） | zh | **`labelKey` を参照していない** | ラベル | 新規 `editor.field.*` ＋ `translateOr` へ変更 | `translateOr` | なし |
| `FieldInput.tsx` | 631-649 | `输入或选择启动应用` / `未设置` / `（非预设值）` / `（设备未验证）` | zh | select placeholder・option | 値 | 既存 `inspector.appInput` / `common.notSet` ＋ 新規 `inspector.customValue` / `deviceUnverifiedValue` | `t` | なし |
| `FieldInput.tsx` | 714-745 | `必填` / `输入文本或选择多语言引用` / `输入或选择数据源` / `未配置颜色组表` / `所有配色方案` / `（不在颜色组表中）` | zh | placeholder・option | – | 既存 `common.required` / `inspector.textInput` / `dataSourceInput` ＋ 新規 `inspector.noColorGroupTable` / `allColorSchemes` / `notInColorGroupTable` | `t` | なし |
| `FieldInput.tsx` | 771, 803-816 | `未设置` / `点击计算并填入尺寸…` / `计算尺寸` / `生成新表盘 ID` | zh | placeholder・title | 計算値 | 既存 `common.notSet` / `inspector.calculateSizeTooltip` / `calculateSize` / `generateId` | `t` | なし |
| `FieldInput.tsx` | 824-831, 857 | `配色预览` / `点击设为当前画布预览色: …` / `当前设备定义不允许编辑此属性。` | zh | aria/title・無効理由 | 色 | 既存 `inspector.colorPreview` / `setPreviewColor` / `notEditable` | `t` | なし |

> `FieldInput.tsx` は `translateDataSourceUnknown` のみ使用。`field.help`（21件・7ユニーク）も535行で表示され、`helpKey` 未設定のため中国語のまま。

### C-6. AssetInspector

| ファイル | 行 | 表示文言（原文） | 現在言語 | 未対応理由 | 動的値 | 推奨キー | 使用API | テスト |
|---|---:|---|---|---|---|---|---|---|
| `AssetInspector.tsx` | 60, 77, 88 | `预览图片` / `未命名主题` / `未命名资源` | zh | 見出しフォールバック | – | 既存 `inspector.*` / `common.unnamed` / `resource.unnamed` | `t` | なし |
| `AssetInspector.tsx` | 131-137 | `表盘属性 · …` / `主题「…」· …` / `…子项 N · …` | zh | 参照パンくず | 型・名・番号 | 新規 `inspector.referenceBreadcrumb*` | `t` | なし |
| `AssetInspector.tsx` | 155-165 | `被 N 处引用` / `跳转到引用位置` | zh | 参照件数・title | 件数 | 新規 `inspector.referenceCount` / `jumpToReference` | `t` | なし |
| `AssetInspector.tsx` | 192-200 | `N KB (N 字节)` / `未知` | zh | サイズ表示 | サイズ | 既存 `common.unitBytes` / `common.unknown` ＋ 新規 `file.sizeWithBytes` | `t` | なし |
| `AssetInspector.tsx` | 230-263 | `PNG 便携式网络图形` / `LVGL 行程编码压缩图…` / `…` / `${ext} 格式文件` | zh | 形式説明 | 拡張子 | 既存 `file.format*`（`formatOther` 含む） | `t` | なし |
| `AssetInspector.tsx` | 399-401, 456-457 | `图像格式转换失败` / `转换失败` / `永久删除文件失败` | zh | Alertフォールバック（キーあり） | – | 既存 `dialog.conversion*` / `permanentlyDelete*` / `file.imageFormatFailed` / `conversionFailed` | `t` | なし |
| `AssetInspector.tsx` | 439-444 | `永久删除文件` / `确定永久删除 resources/…` / `永久删除` | zh | 削除確認 | パス | 既存 `file.deleteFileTitle` / `deleteFileMessage` / `deleteFileConfirm` / `sidebar.deleteFile` | `t` | なし |
| `AssetInspector.tsx` | 473-485 | `文件不存在` / `resources/…未在…找到…` / `尺寸: …` | zh | 状態・情報 | パス、寸法 | 既存 `file.fileNotExist` / `inspector.size` / `file.dimensions` ＋ 新規 `file.notFoundMessage` | `t` | なし |
| `AssetInspector.tsx` | 528-560 | `未命名文件` / `切片预览` / `剪切为自适应缩放` / `剪切为 1:1 实际大小` / `自适应` / `实际尺寸` | zh | プレビューUI | – | 既存 `file.unnamedFile` / `cropPreview` / `fitToWindow` / `actualSize` ＋ 新規 `file.cropFitHint` / `cropActualHint` | `t` | なし |
| `AssetInspector.tsx` | 589-638 | `Lua 脚本预览` / `文本数据预览` / `N 行` / `在大窗口中编辑代码…` / `编辑` / `复制脚本完整内容` / `已复制` / `复制代码` / `正在读取脚本内容...` / `未能读取文本内容` | zh | コード/テキストプレビュー | 行数 | 既存 `file.luaPreview` / `textPreview` / `file.lines` / `editInWindow` / `copyFullScript` / `common.copied` / `copyCode` / `readingScript` / `cannotReadText` | `t` | なし |
| `AssetInspector.tsx` | 647-707 | `LVGL 格式转换` / `Vela 原生` / `将图像转为小米 Vela…` / `当前已是 RLE 格式` / `转换为 256 色…` / `转为 RLE` / `推荐背景` / `…体积缩小70%~90%…` / `当前已是 BIN 格式` / `转换为 32 位真彩…` / `转为 BIN` / `推荐小图标` / `32 位BGRA…` | zh | 変換パネルの説明文 | – | 既存 `file.lvglConversion` / `alreadyRle` / `convertRle` / `recommendedBackground` / `alreadyBin` / `convertBin` / `recommendedIcon` ＋ 新規 `file.rleHint` / `binHint` / `nativeFormat` | `t` | なし |
| `AssetInspector.tsx` | 707, 728-740 | `✓ 转换成功并已保存：…` / `下载转换后的文件到本地` / `下载文件` / `在资源列表中查看新生成的文件` / `查看新文件` | zh | 成功表示・操作 | ファイル名 | 既存 `file.downloadConverted` / `downloadFile` / `viewNewFile` / `viewFile` ＋ 新規 `file.convertSuccess` | `t` | なし |
| `AssetInspector.tsx` | 751-817 | `文件信息` / `相对路径` / `复制资源相对路径` / `复制` / `文件类型` / `文件大小` / `代码行数` / `分辨率` / `N × N 像素` / `宽高比` / `修改时间` / `从磁盘与资源库中永久删除此文件` / `永久删除文件` | zh | 情報パネル | パス・数値 | 既存 `file.fileInfo` / `relativePath` / `copyRelativePath` / `common.copy` / `fileType` / `fileSize` / `codeLines` / `resolution` / `aspectRatio` / `modifiedTime` / `deleteFromDisk` / `common.unitPixel` | `t` | なし |

### C-7. MetricsDrawer

| ファイル | 行 | 表示文言（原文） | 現在言語 | 未対応理由 | 動的値 | 推奨キー | 使用API | テスト |
|---|---:|---|---|---|---|---|---|---|
| `MetricsDrawer.tsx` | 32-35 | `健康与运动` / `时间与日期` / `天气与环境` / `系统状态`（`DATA_SOURCE_CATEGORIES[].name`） | zh | 表示には未使用（`id`/`prefix` のみ）。死んだ表示フィールド | – | 削除 or `metrics.category.*` | – | なし |
| `MetricsDrawer.tsx` | 104-108 | `模拟数据调试面板` / `模拟数据调试` | zh | aria-label・見出し | – | 既存 `metrics.title` / `metrics.shortTitle` | `t` | なし |
| `MetricsDrawer.tsx` | 111-134 | `已修改 N 项` / `清除所有自定义覆盖值…` / `全部重置` / `收起为紧凑浮窗` / `展开为全览面板` / `关闭模拟面板` | zh | ヘッダー操作 | 件数 | 既存 `metrics.resetAll` / `resetAllTooltip` / `collapse` / `expand` / `close` ＋ 新規 `metrics.overrideCount` | `t` | なし |
| `MetricsDrawer.tsx` | 147-151 | `搜索数据源（如步数、心率、电量）...` / `清空搜索` | zh | 検索 | – | 既存 `metrics.search` / `clearSearch` | `t` | なし |
| `MetricsDrawer.tsx` | 162-192 | `项目已使用 (N)` / `全部数据源 (N)` / `当前项目未引用任何数据源` / `可切换到「全部数据源」…` / `未找到匹配的数据源` | zh | タブ・空状態 | 件数 | 既存 `metrics.noUsed` / `noUsedHint` / `noMatch` ＋ 新規 `metrics.tabUsed` / `tabAll` | `t` | なし |
| `MetricsDrawer.tsx` | 202-216 | `452 分钟 (7.5h)` / `系统换算后显示的值` / `显示为 N 小时` | zh | 既定値・補助表示 | 値 | 既存 `metrics.systemConverted` ＋ 新規 `metrics.displayAsHours` | `t` | なし |
| `MetricsDrawer.tsx` | 221-224, 245 | `当前项目已引用该数据源` / `已使用 (N)` / `定位到资源 @…` | zh | バッジ・title | 件数・名 | 既存 `metrics.used` / `metrics.jumpToResource` | `t` | なし |
| `MetricsDrawer.tsx` | 260-298 | `默认：…` / `清除自定义，恢复默认计算` / `重置该项` / `当前使用系统默认计算值` / `模拟值仅用于画布与组件预览，不会保存到 XML 文件。` | zh | 入力・注記 | 既定値 | 既存 `metrics.default` / `resetItem` / `resetItemShort` / `usingDefault` / `previewNote` | `t` | なし |

### C-8. DiagnosticsDrawer

| ファイル | 行 | 表示文言（原文） | 現在言語 | 未対応理由 | 動的値 | 推奨キー | 使用API | テスト |
|---|---:|---|---|---|---|---|---|---|
| `DiagnosticsDrawer.tsx` | 133 | `跳转到诊断位置` | zh | 項目title | – | 既存 `diagnostics.jump` | `t` | なし |
| `DiagnosticsDrawer.tsx` | 151 | `项目通过严格校验` | zh | 合格見出し | – | 既存 `diagnostics.passed` | `t` | なし |
| `DiagnosticsDrawer.tsx` | 152 | `保存项目后即可使用内置 TypeScript 编译器构建。` | zh | 合格ヒント | – | 既存 `diagnostics.passedHint` | `t` | なし |
| `DiagnosticsDrawer.tsx` | 156 | `当前筛选条件下没有诊断。` | zh | 空状態 | – | 既存 `diagnostics.empty` | `t` | なし |

### C-9. PreviewBackgroundDropdown

| ファイル | 行 | 表示文言（原文） | 現在言語 | 未対応理由 | 動的値 | 推奨キー | 使用API | テスト |
|---|---:|---|---|---|---|---|---|---|
| `PreviewBackgroundDropdown.tsx` | 12-15 | `浅色棋盘格` / `深色棋盘格` / `黑色` / `白色` | zh | 選択肢ラベル | – | 既存 `settings.previewBackground*` | `t` | あり（`PreviewBackgroundDropdown.test.ts`、翻訳検証ではない） |
| `PreviewBackgroundDropdown.tsx` | 88-103 | `切换图像预览的背景底色…` / `预览背景` / `预览底色选择` | zh | title・ボタン・listbox aria | – | 既存 `settings.previewBackgroundTooltip` / `previewBackground` / `previewBackgroundSelect` | `t` | 同上 |

### C-10. レンダラー・キャンバス内プレースホルダー

| ファイル | 行 | 表示文言（原文） | 現在言語 | 未対応理由 | 動的値 | 推奨キー | 使用API | テスト |
|---|---:|---|---|---|---|---|---|---|
| `renderers/common.tsx` | 117, 124 | `缺少图片` / `空图片序列` | zh | Canvas内Placeholder | src | 既存 `resource.missingImage` / `emptyImageSequence` | `t` | 間接（`ResourceRenderer.test.ts`） |
| `renderers/PointerRenderer.tsx` | 16 | `指针图片未设置` | zh | Placeholder | – | 既存 `resource.pointerImageNotSet` | `t` | なし |
| `renderers/ProgressRenderer.tsx` | 23, 25 | `进度图片未设置` / `缺少进度图片` | zh | Placeholder | src | 既存 `resource.progressImageNotSet` / `progressImageMissing` | `t` | なし |
| `renderers/TextAndNumberRenderer.tsx` | 318, 461 | `数字序列未设置` / `图片序列未设置` | zh | Placeholder | – | 既存 `resource.digitSequenceNotSet` / `imageSequenceNotSet` | `t` | なし |
| `ResourceRenderer.tsx` | 48, 73, 218 | `嵌套过深` / `动画序列未设置` / `文件资源` | zh | Placeholder | – | 既存 `resource.nestedTooDeep` / `animationNotSet` / `fileResource` | `t` | あり（`ResourceRenderer.test.ts`） |

### C-11. コアの表示文字列

| ファイル | 行 | 表示文言（原文） | 現在言語 | 未対応理由 | 動的値 | 推奨キー | 使用API | テスト |
|---|---:|---|---|---|---|---|---|---|
| `core/model.ts` | 227, 264 | `未命名表盘` | zh | `watchfaceDisplayName()` のフォールバック。データ名解決の一部だがUIにも表示 | – | 既存 `project.untitled`（ただしGUI翻訳分離方針と要調整） | `t` か方針確定 | なし |
| `core/recentProject.ts` | 177 | `未命名表盘` | zh | 最近プロジェクト一覧の表示名フォールバック | – | 既存 `project.untitled` | `t` | なし |
| `editor/resourceReferences.ts` | 46, 64 | `未命名主题` / `未命名资源` | zh | 参照パンくずの名前フォールバック | – | 既存 `common.unnamed` / `canvas.unnamedTheme` / `resource.unnamed` | `t` | なし |
| `components/previewImages.tsx` | 39-146 | `无法创建 2D 上下文` / `读取 Blob 失败` / `预览图渲染失败` / `PNG 导出失败` | zh | 例外メッセージ。Alert等で表示され得る | – | 既存 `error.canvasContext` / `blobRead` / `previewRender` / `pngExport` | `t` | なし |
| `components/previewImages.tsx` | 290 | `息屏` / `主题${index+1}` | zh | プレビュー用テーマ名フォールバック（生成ファイル名にも使用） | 番号 | 既存 `canvas.aod` / `project.themeNumber` | `t` | なし |
| `core/adb.ts` | 37-79 | `当前处于浏览器环境…` / `部署失败：非桌面客户端环境` | zh | Deployダイアログが `envStatus.error` / `res.error` を直接表示 | – | 既存 `error.adbBrowser` / `adbNonDesktop` | `t`（Dialog側でマップ） | なし |
| `core/description.ts` | 47-55 | `description.xml 解析失败…` / `根元素必须为 watch` など | zh | 診断フォールバック（キーあり） | detail | 既存 `diagnostics.invalid-description` / `invalid-xml` 等 | `translateOr` | あり |
| `core/compiler/*` | 多数 | `PNG 解压长度错误…` / `不支持 ${bitDepth}-bit PNG…` / `设备…不支持…` など | zh | Build失敗時Alert/診断面で表示され得る内部例外 | 多数 | `error.*` / `diagnostics.*` に対応キー多数 | 要マッピング | 一部 |

---

## D. 翻訳対象外

以下は今回の対応率母数から除外した。代表例と根拠を示す。

| 区分 | 代表例 | 根拠 |
|---|---|---|
| ユーザー入力 | プロジェクト名、テーマ名、リソース名、ファイル名、フォルダー名、検索語、`defaultValue` の現在名 | ユーザーが決める値 |
| 動的値 | パス、`resources/{path}`、寸法、色、件数、時刻、エラー詳細 `{detail}`、ID、バージョン | 実行時に決まる |
| 内部ID / enum | `Image` / `DataItemText` / `normal` / `AOD` / `O66` / `recolorEnable` / `RGBA32` / `RLEReversed` / `L61` など | 仕様値・識別子 |
| デバイス名 | `Xiaomi Watch S1 Pro` / `Redmi Watch 4` / `Xiaomi Smart Band 10` | 外部製品名 |
| 出力データ | XML / JSON / BIN / `manifest.xml` / `description.xml` / `resource.bin` の内容 | データ |
| コードエディター内ソース | `CodeMirror` 上の XML / Lua 本文 | 編集対象データ |
| 内部ログ・デバッグ | `console.log` / `console.warn` / `console.error`（例: `Sidebar.tsx:885`、`App.tsx:531,542`） | 開発者向け |
| テスト専用 | テスト名、フィクスチャ、`expect` メッセージ | テスト資産 |
| 仕様名 | `manifest.xml` / `description.xml` / `recolorTable` / `colorGroupTable` / `Widget` / `Slot` / `LVGL` / `ADB` / `Tauri` | 外部仕様・技術名 |
| 文字盤データ内翻訳 | `@Translation`、`translationText()`、`watchfaceDisplayName()` の解決結果 | GUI翻訳と完全分離 |
| コメント | `{/* … */}` / `//` / `/* */` | 表示されない |

補足:
- `AppIcon.tsx` のCJK 9行はすべてJSXコメント。`smartGuides.ts` / `browserFileSystem.ts` のCJKもコメントのみ。
- `manifestEditorMetadata.ts` の中国語は**表示データそのもの**であり対象外ではない（C-12 / F参照）。
- フォールバック文字列（`title:` / `message:` と `titleKey` / `messageKey` の併記）は、キーが存在する限り通常表示されないため、未対応件数に含めない。

---

## E. 要確認

| # | 対象 | 内容 | 判断が必要な理由 | 推奨 |
|---:|---|---|---|---|
| E-1 | `core/model.ts` `watchfaceDisplayName()` | `"未命名表盘"` フォールバック | 文字盤データ名の解決は `@Translation` と分離する方針。GUI言語で変えるべきか未定義 | 「データ名はGUI翻訳しない」なら現状維持。表示専用フォールバックのみ `project.untitled` に置換する方針を明文化 |
| E-2 | `FieldInput.tsx` `JUMP_APP_LABELS` 48件 | `微信` / `支付宝` / `米家` などのブランド名と、`压力` / `呼吸放松` などの機能名が混在 | ブランド名は原語維持、機能名は翻訳が自然。一括方針が必要 | ブランド名リストを分離し、機能名のみキー化 |
| E-3 | `Sidebar.tsx` `RESOURCE_GROUP_ORDER` / metadata `group` | `基础` / `数据` / `组合` が表示名とグループ識別子を兼用 | 表示だけ翻訳するとグループ判定が壊れる可能性 | 内部ID（`base`/`data`/`composite`）へ分離し、表示は `sidebar.group*` |
| E-4 | `manifestEditorMetadata.ts` の `label` / `group` / `help` / `description` | 185ラベル・21ヘルプ・13説明・13グループ。`labelKey` 等は **0件** | スキーマにキー項目はあるが未投入。大量の新規キー設計が必要 | `editor.field.*` / `editor.help.*` / `editor.group.*` を段階導入 |
| E-5 | `core/adb.ts` の `error` 文字列 | Dialogが生文字列を表示 | コアがUI文言を持つ構造。キー化には戻り値の型変更が必要 | `errorCode` を返し、Dialog側で `error.adb*` にマップ |
| E-6 | `core/compiler/*` の例外メッセージ | Build失敗Alert/診断で表示され得る | 内部例外か表示文言か境界が曖昧 | 既存 `error.*` / `diagnostics.*` へのマッピング表を作成 |
| E-7 | `nativeFileSystem.ts` の `DOMException` 文言 | ファイル操作Alertの `detail` に出る可能性 | 低レベルAPIの例外。翻訳すべきか未定義 | 原則として汎用 `error.fileOperation` に置換し、詳細はログへ |
| E-8 | `MetricsDrawer` の `item.source` 表示（218行） | 生のデータソースIDをコード表示 | 技術情報として有用。翻訳対象外とすべきか | 対象外として明記（IDは仕様値） |
| E-9 | `CodeMirrorEditor.tsx:94` 既定 `placeholder="代码内容为空"` | エディター空表示 | 呼び出し側がplaceholderを渡さない場合のみ表示 | `file.emptyEditorPlaceholder` を追加し既定値に |
| E-10 | `App.tsx` の `document.title` 二重effect | 初期表示は中国語、言語切替後はプロジェクト名が消える | 実装バグだが、タイトル仕様（プロジェクト名を含めるか）の確定が必要 | `app.projectMeta` を使う1本のeffectに統合 |
| E-11 | `ContextMenu.tsx` | `label` は呼び出し側由来の文字列 | コンポーネント自体は翻訳不能。呼び出し側（Sidebar等）の責務 | 呼び出し側で `t()` 済み文字列を渡す方針を統一 |
| E-12 | `previewImages.tsx` のテーマ名フォールバック | 生成ファイル名にも使用 | 表示名とファイル名の両方に影響 | 表示名は翻訳、ファイル名は固定ASCIIに分離 |

---

## F. データソース・カテゴリー監査

### F-1. データソース（166件）

| 観点 | 結果 |
|---|---|
| ID数 | 166（time 57 / health 56 / weather 43 / system 10） |
| 辞書 | `dataSource.*` 166件。ja/zh 欠落0 |
| 既存中国語ラベル | `device-definition/dataSourceLabels.ts` の `DATA_SOURCE_LABELS`（166件）。**フォールバック専用** |
| UI直接表示 | `FieldInput:722` / `Inspector:959` / `MetricsDrawer:63-66` / `core/metrics:38` の4経路すべて `translateDataSourceUnknown()` |
| 生ID表示 | 選択肢の `detail: \`${name} · ${code}\``、`MetricsDrawer:218` の `item.source` は技術情報。翻訳対象外 |
| 未知ID | `translateDataSourceUnknown()` は原文字列を返す（安全） |
| 型 | 公開 `DATA_SOURCE_LABELS: Record<string,string>` を維持し、`DataSourceId` は内部 `as const` から導出 |
| テスト | `dictionaries.test.ts`: 166件、カテゴリー件数、ID集合一致、zh一致、`translateDataSource*`、`translateCategory` |

**結論**: データソース名の翻訳は完了している。残る問題は「データソース名を表示するUIの枠（タイトル・検索・空状態）」であり、データソース翻訳自体ではない。

### F-2. カテゴリー名

| カテゴリー体系 | 件数 | 辞書 | 表示経路 | 状態 |
|---|---:|---|---|---|
| データソースカテゴリー | 4 | `metrics.category.*` | `MetricsDrawer:176` `translateCategory()` | 対応済み |
| データソースカテゴリー定義の `name` | 4 | – | 未使用（`id`/`prefix`のみ） | 死んだ表示フィールド。削除推奨 |
| リソースグループ | 3 | `sidebar.groupBase/groupData/groupComposite`, `resource.group*` | 直接文字列（`Sidebar:56`, metadata `group`） | **未対応**（E-3） |
| リソース種別 | 定義13（＋`typeComposite` キー） | `resource.typeImage` … `typeComposite` | `RESOURCE_DEFINITION_MAP[type].label` を直接表示（`Inspector:1568`, `FieldInput:276,704`, `Sidebar:445`, `AddResourceDialog`） | **未対応**（キーは存在するが未使用） |
| テーマ種別 | 2 | `canvas.normal/aod`, `project.normal/aod` | `THEME_TYPE_LABELS`（`FieldInput:13`）および `CanvasStage:822` の同種の三項式 | **未対応**（キーは存在） |
| デバイス | 16 | – | `profile.label` | 対象外（製品名） |
| 起動アプリ | 48 | なし | `JUMP_APP_LABELS` 直接表示（`FieldInput:15-63`） | **未対応・キー無し**（E-2） |
| 診断 severity | 3 | `diagnostics.severity.*` | `t()` | 対応済み |

**重要な発見**: リソース種別・グループ・テーマ種別は**キーが辞書に存在するのに、表示側が直接中国語定数を参照**している。データソースと異なり、`translate*` 経由になっていない。これは「辞書はあるが配線されていない」典型で、第4部の優先度が高い。

### F-3. カテゴリーの識別子問題

`manifestEditorMetadata.ts` の `group` と `Sidebar.tsx` の `RESOURCE_GROUP_ORDER` は、中国語の表示名をそのままグループ識別子として使用している。`manifest.xml` の `resource.group` 属性値でもあるため、表示だけ翻訳すると:
- グループ判定（`group === "基础"`）
- リソース追加時の既定グループ
- 既存プロジェクトの `group="基础"` との互換性

が壊れる。**表示名と内部IDの分離が必須**。

---

## G. 独自ダイアログ監査

対象: `ModalDialogHost` 以外の独自実装ダイアログ8種＋ゲート。

| ダイアログ | タイトル | 本文・説明 | ボタン | placeholder | エラー・状態 | 翻訳API | 判定 |
|---|---|---|---|---|---|---|---|
| `AddResourceDialog.tsx` | `添加资源` (20) | グループ見出し `基础/数据/组合` (24) ＋ リソース種別ラベル | `关闭` aria (21) | – | – | なし | **未対応**。キーは `sidebar.addResource` / `sidebar.group*` / `common.close` で足りる |
| `AssetConflictDialog.tsx` | `文件已存在…` (57) | `目标路径 resources/…` / `现有文件` / `导入文件` / 修改时间 / 大小 (29-60) | `取消导入` / `保留现有文件` / `使用导入文件` (58-67) | – | `未知` (18) | なし | **未対応**。`file.conflict*` / `existingFile` / `importedFile` / `keepExisting` / `useImported` / `importCancel` でほぼ網羅。`toLocaleString("zh-CN")` も要修正 |
| `FileOperationProgressDialog.tsx` | `正在复制到项目目录` / `正在移动资源文件` (30) | `N/M 个文件` (63) / `操作完成前…请勿关闭页面` (66) | – | – | `文件操作进度` aria (54) | なし | **未対応**。`file.copyingToProject` / `movingAssets` / `doNotClose` / `fileOperationProgress` で網羅 |
| `BoundaryDialog.tsx` | `项目未载入` (20) | `manifest.xml 结构损坏…` (27) | `关闭提示` aria (22) / `知道了` (39) | – | 診断一覧は `translateOr` (33) | `translateOr` のみ | **部分対応**。タイトル・本文・aria・確定に新規キー必要（`dialog.boundaryTitle` / `boundaryMessage` / `boundaryClose`、確定は `dialog.gotIt` 再利用可） |
| `BuildBinDialog.tsx` | `编译` 系 | ステージ名 `准备资源/解析PNG/编码资源/组装 resource.bin` (18-21)、進捗 `写入 resource.bin` / `编译已完成…` (157-161)、結果 `N 字节 · N 个主题 · N 个资源` (172) | `关闭` / `确认` | – | 診断は `translateOr` (183) / `编译成功` / `编译失败` | `translateOr` のみ | **部分対応**。`build.*` キーがほぼ揃う。成功/サイズ行は新規キー必要 |
| `CodeEditorDialog.tsx` | `编辑 ${filename}` (197) | `● 未保存` / ステータス `行/列/行数/字符` / `⚠️ 存在 N 处…` / 未保存確認文 (374-377) | `保存` / `撤销` / `重做` / `还原` / `复制代码` / `取消` / `放弃` / `保存` (206-414) | 既定 `代码内容为空`（CodeMirror, 94） | `保存失败` Alert はキー済み (112-119) | `translateOr`（診断のみ） | **部分対応**。未コミット差分で `dialog.unsaved*` 等のキーは追加済みだが**未配線**。トップバー・ステータス・aria は新規キー必要 |
| `DeviceDeployDialog.tsx` | `部署表盘` (255) | `表盘名称` / `表盘ID` / `模拟器安装路径` / `正在检查…` / `已就绪…` / `未找到 resource.bin…` / `ADB…` / `目标模拟器` / `无模拟器` / `部署成功…` / `部署失败…` | `关闭` / `刷新` / `重新检测` / `开始部署` / `正在部署...` | `例: test2` (308) | コンソールログ多数 (182-237) / `envStatus.error` 直表示 | なし | **未対応**。`deploy.*` キーがほぼ揃うが未使用。コンソールログは「内部ログ」か「ユーザー向け状態」か要整理 |
| `ProjectDirectoryGate.tsx` | `正在读取最近项目` / `Vela 表盘编辑器` (44) | `正在读取最近使用过的项目目录。` (49) / `最近的项目` (94) / `暂无最近项目` (128) | `打开项目` (62) / `从最近列表中移除` (118-119) | – | 診断は `translateOr` (138) | `translateOr` のみ | **部分対応**。`file.loadingRecent*` / `recentProjects` / `noRecentProjects` / `openProjectTooltip` / `removeRecent*` で網羅可。`正在读取` (54) は `common.loading` |

### G-1. 独自ダイアログ共通の問題

1. **キーは存在するが未配線**: AddResource / AssetConflict / FileOperationProgress / Boundary / Build / Deploy / Gate は、辞書に相当キーがあるにもかかわらず直接中国語を表示している。新規キー設計より「配線」が主作業。
2. **独自モーダルの入れ子**: `CodeEditorDialog` の未保存確認は独自モーダル。`ModalDialogHost` の `dialog.unsaved*` とは別実装で、翻訳も別経路。統一するか、専用キーを配線するか要判断。
3. **ロケール固定**: `AssetConflictDialog.tsx:18` の `Intl.DateTimeFormat("zh-CN")` は表示言語に追従しない。`useTranslation().language` を渡す必要。
4. **コア由来の文言**: `DeviceDeployDialog` の `envStatus.error` / `result.error` は `core/adb.ts` の中国語。Dialog側でキーへマップするか、コアをコード化する必要（E-5）。
5. **コンソール風ログ**: Deployの `>>> 开始部署…` などは「ユーザー向け状態ログ」。翻訳対象にするか、技術ログとして対象外にするか要確認。現状は混在。

---

## H. 第4部 残作業計画（優先順位付き）

### P0: 実害のある不整合（最優先）

| # | 作業 | 対象 | 根拠 |
|---:|---|---|---|
| P0-1 | `document.title` の二重effectを統合し、`app.projectMeta` / `app.titleWithVersion` を使用 | `App.tsx:93-97, 581-589` | 言語切替後も中国語タイトルになる |
| P0-2 | `FieldInput` のトップレベル `label` を `translateOr(field.labelKey, field.label)` に変更 | `FieldInput.tsx:592, 851` | 子フィールドだけ翻訳経路があり、親は無い |
| P0-3 | `manifestEditorMetadata` に `labelKey` / `groupKey` / `helpKey` / `descriptionKey` を投入 | `manifestEditorMetadata.ts` 全185ラベル・21ヘルプ・13説明・13グループ | Inspector/FieldInputの主要表示が中国語のまま |
| P0-4 | グループ識別子を中国語から内部IDへ分離 | `Sidebar.tsx:56`, metadata `group` | 表示翻訳時にグループ判定が壊れる |

### P1: 主要画面の配線（高）

| # | 作業 | 対象 | 備考 |
|---:|---|---|---|
| P1-1 | ツールバー・保存・コンパイル・診断・Deploy・Metricsの `t()` 化 | `App.tsx:664-829` | キーは `app.*` に完備 |
| P1-2 | Sidebarのツールチップ・タブ・空状態・コンテキストメニューの `t()` 化 | `Sidebar.tsx:215-1764` | `sidebar.*` / `canvas.*` に完備 |
| P1-3 | CanvasStageのテーマ・配色・温度・ズーム・グリッドの `t()` 化 | `CanvasStage.tsx:323-1252` | `canvas.*` にほぼ完備。件数系のみ新規 |
| P1-4 | Inspectorの見出し・ナビ・テーマ/レイアウト/リソース属性の `t()` 化 | `Inspector.tsx:1141-1582` | `inspector.*` に完備 |
| P1-5 | FieldInputのplaceholder・選択肢・エラー・ariaの `t()` 化 | `FieldInput.tsx:164-857` | `inspector.*` にほぼ完備。`jumpApp` は新規 |
| P1-6 | AssetInspectorの情報・変換・削除・プレビューの `t()` 化 | `AssetInspector.tsx:60-817` | `file.*` にほぼ完備 |
| P1-7 | MetricsDrawerのヘッダー・検索・タブ・空状態・注記の `t()` 化 | `MetricsDrawer.tsx:104-298` | `metrics.*` に完備 |
| P1-8 | DiagnosticsDrawerの4文言を `t()` 化 | `DiagnosticsDrawer.tsx:133-156` | `diagnostics.*` に完備。最小工数 |

### P2: 独自ダイアログの配線（中）

| # | 作業 | 対象 | 備考 |
|---:|---|---|---|
| P2-1 | AddResourceDialog / AssetConflictDialog / FileOperationProgressDialog | 3ファイル | 既存キーでほぼ網羅。`zh-CN` ロケール固定も修正 |
| P2-2 | PreviewBackgroundDropdown | 1ファイル | `settings.*` に完備 |
| P2-3 | BoundaryDialog / BuildBinDialog / ProjectDirectoryGate | 3ファイル | 診断以外の文言 |
| P2-4 | CodeEditorDialog（トップバー・ステータス・未保存モーダル） | 1ファイル | 追加済み `dialog.unsaved*` を配線＋新規キー |
| P2-5 | DeviceDeployDialog（フォーム・状態・成功/失敗） | 1ファイル | `deploy.*` に完備。コンソールログ方針を決定 |

### P3: 補完・品質（低〜中）

| # | 作業 | 対象 |
|---:|---|---|
| P3-1 | レンダラーPlaceholderの `t()` 化 | `renderers/*`, `ResourceRenderer` |
| P3-2 | `previewImages.tsx` のエラー・テーマ名フォールバック | 1ファイル |
| P3-3 | コアの表示文字列（`recentProject`, `resourceReferences`, `adb`, `compiler`）のキー化 | 4〜6ファイル |
| P3-4 | `JUMP_APP_LABELS` 48件のキー化（ブランド名方針確定後） | `FieldInput.tsx` ＋ 新規名前空間 |
| P3-5 | 死んだ `DATA_SOURCE_CATEGORIES[].name` の削除 | `MetricsDrawer.tsx:32-35` |
| P3-6 | 翻訳回帰テストの拡充（各画面の主要キー存在・`document.title`） | テスト |

### 推奨次工程

1. **P0-1〜P0-4** を1コミットにまとめ、型・辞書・メタデータの土台を完成させる。
2. **P1-8 → P1-1 → P1-3** の順で、キーが完備している画面から配線する（小さく検証可能）。
3. **P1-2 / P1-4 / P1-5 / P1-6 / P1-7** を画面単位で分割。
4. **P2** をダイアログ単位で分割。`CodeEditorDialog` は既存WIPの続きとして実施。
5. **P3** は別チケット化。コア文言は「表示文言を持たない」設計へ寄せる。

---

## I. 総合評価

### I-1. 対応済み率（判定可能な範囲）

| 指標 | 結果 | 母数・備考 |
|---|---:|---|
| 辞書キーの ja/zh 一致 | **100%** | 1,011 / 1,011 |
| DialogManager 呼び出しのキー付与 | **100%** | 55 / 55 |
| 診断コードのキー付与 | **100%** | 78 / 78（77ユニークキー） |
| データソース名の翻訳経路 | **100%** | 166 / 166 |
| データソースカテゴリーの翻訳経路 | **100%** | 4 / 4 |
| 言語切替コンポーネント | **100%** | 1 / 1 |
| **UIコンポーネント単位の完全翻訳** | **9.1%** | 2 / 22（`ModalDialogHost` / `LanguageSwitcher`） |
| UIコンポーネント単位の部分対応 | **54.5%** | 12 / 22 |
| UIコンポーネント単位の未対応 | **36.4%** | 8 / 22（＋間接1） |
| Inspectorメタデータの `labelKey` 設定率 | **0%** | 0 / 185ラベル（help/description/group も0） |

### I-2. 未対応数（静的カウント）

| 区分 | 件数 |
|---|---:|
| 未対応UIコンポーネント区分 | **8**（＋`ContextMenu` 間接1） |
| 未対応の主要画面 | 8（Sidebar / CanvasStage / Inspector / FieldInput / AssetInspector / MetricsDrawer / DiagnosticsDrawer / PreviewBackgroundDropdown） |
| うちキー既存・配線のみ | 7画面（DiagnosticsDrawer含む） |
| 新規キーが必要な主要箇所 | Inspectorメタデータ（185ラベル＋21ヘルプ＋13説明＋13グループ）、`JUMP_APP_LABELS` 48、Canvas件数系 約4、Inspector参照系 約5、AssetInspector変換説明 約5 |
| 独自ダイアログ | 8種（完全未対応4 / 部分対応4） |
| コア表示文字列 | 5ファイル程度（`model`, `recentProject`, `resourceReferences`, `previewImages`, `adb`）＋ compiler例外 |

### I-3. 要確認数

**12件**（E-1〜E-12）。内訳: データ名方針2、識別子分離2、コア文言3、ブランド名1、ロケール/ファイル名2、タイトル仕様1、ContextMenu責務1。

### I-4. 対応率を単一数値で出さない理由

ユーザー向け固定文言の**ユニーク総数**を静的に確定できないため、全体の文字列対応率（%）は算出しない。

理由:
1. 同じ中国語文言が複数経路（JSX、`title`、`aria-label`、コア戻り値、Dialogフォールバック）に重複する。
2. テンプレート文字列は補間値の有無で1件か複数件かが変わる。
3. `FieldInput` のラベルは185件だが、実際の表示はフィールド種別・条件で動的に変わる。
4. フォールバック文字列は「キーがある限り表示されない」ため、未対応件数に数えると過大評価になる。
5. コアの例外メッセージは表示経路が条件付きで、静的に「必ず表示」と言えない。

代替指標として、**コンポーネント単位の対応状況（I-1）**、**キー付与率が100%の領域（辞書・Dialog・診断・データソース）**、**メタデータのキー設定率0%** を提示する。

### I-5. 総合判定

**第4部: 未完了（土台は完成、画面配線が未完）**

- 旧監査からの進展: 辞書は920→**1,011葉**、`dialog` は14→**105**、DialogManagerのキー付与は0→**55/55**、診断は23コード未対応→**0**。基盤・辞書・Dialog・診断・データソースは**完了**。
- 残る本質: **主要画面の表示文言が依然として中国語ハードコード**。`useTranslation()` 使用は9コンポーネント（うち画面は `App` / `DiagnosticsDrawer` / `MetricsDrawer` / `ProjectDirectoryGate` など）に限られ、`Sidebar` / `CanvasStage` / `Inspector` / `FieldInput` / `AssetInspector` は部分対応。
- 最大の構造問題: **Inspectorメタデータのキー未投入（0/185）** と **リソース種別・グループ・テーマ種別のキー未配線**。ここを直さないと、画面を `t()` 化しても項目名が中国語のまま残る。
- 最大の実害: **`document.title` の二重effect** により、初期表示は中国語タイトル、言語切替後はプロジェクト名が消えたタイトルになり、仕様が安定しない。
- データソース・カテゴリー: データソース名は完了。カテゴリーはデータソース4件のみ完了で、リソース種別13・グループ3・テーマ種別2・起動アプリ48が未対応。
- 独自ダイアログ: キーは概ね存在し、**配線不足**が主因。`CodeEditorDialog` は未コミットWIPのキー追加済みだが未配線。

### I-6. 最終報告（10項目）

1. **監査対象とファイル数**: `src/app` 非テスト84ファイル（.ts 54 / .tsx 30）＋テスト31ファイル＝115。CJK含有59ファイル / 3,362行（辞書・定義データ含む）。
2. **対応済み範囲**: 辞書1,011葉（ja/zh完全一致）、DialogManager 55/55、診断78/78、データソース166/166、カテゴリー4/4、`ModalDialogHost` / `LanguageSwitcher` は完全対応。
3. **新たに確認された未対応箇所**: `document.title` 二重effect、`FieldInput` トップレベル`label`未配線、`manifestEditorMetadata` の`labelKey`等0件（185ラベル）、リソース種別/グループ/テーマ種別のキー未使用、`JUMP_APP_LABELS` 48件キー無し、AssetInspector変換説明、MetricsDrawer全体、PreviewBackgroundDropdown全体、CodeMirror既定placeholder。
4. **データソース・カテゴリー問題**: データソース名は完了。カテゴリーはデータソース4件のみ。リソース種別13・グループ3・テーマ種別2・起動アプリ48が未対応。グループ名が内部識別子と兼用（要分離）。`DATA_SOURCE_CATEGORIES[].name` は死んだ表示フィールド。
5. **独自ダイアログ問題**: 8種中、完全未対応4（AddResource / AssetConflict / FileOperationProgress / DeviceDeploy）、部分対応4（Boundary / Build / CodeEditor / Gate）。多くは既存キーへの配線不足。`AssetConflictDialog` の`zh-CN`ロケール固定、`DeviceDeployDialog` のコア中国語エラー直表示、`CodeEditorDialog` の独自未保存モーダルが課題。
6. **翻訳対象外の代表例**: ユーザー入力・パス・寸法・色・件数・ID、デバイス製品名、`Image`/`DataItemText`/`recolorEnable`等の仕様値、XML/JSON/BIN出力、CodeMirror内ソース、consoleログ、テスト文字列、`@Translation`/`translationText()`/`watchfaceDisplayName()`。
7. **レポートパス**: `i18n_part4_remaining_ui_audit.md`（本ファイル）。
8. **調査上の制約**: TypeScript 7のJS API不在のため行ベーススキャン＋手動確認。`npm test` は`pretest`が`version:sync`で書き込むため未実行（件数は静的カウント214ブロック）。ユニーク文言総数・全体対応率は算出不能。
9. **Git状態**: `main` / HEAD `24ec74b`。10ファイル変更（+314/-23）＋未追跡2。本監査による変更は本レポート新規作成のみ。
10. **第4部残作業と推奨次工程**: P0（タイトル統合、FieldInputラベル、メタデータキー投入、グループID分離）→ P1（主要8画面の`t()`配線）→ P2（独自ダイアログ配線）→ P3（レンダラー・コア文言・JUMP_APP・テスト拡充）。まずP0-1〜P0-4、次にキー完備済みのDiagnosticsDrawer→App→CanvasStage。
