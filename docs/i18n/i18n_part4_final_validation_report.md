# 第4部・3G-C 最終統合検証レポート

- 検証日: 2026-12-05
- 対象: VelaWatchFaceEditor（ja-JP / zh-CN）
- 対応範囲: 第4部 3G-C（最終統合検証）
- ブランチ: `main`
- HEAD: `24ec74b05b8c675a07953823e440f97e08d51fde`
- 制約: **コミット / プッシュ / PR は行っていない。既存の未コミット変更・監査レポート・テストは削除・巻き戻ししていない。**

---

## 1. 目的と検証範囲

本レポートは第4部 3G-C として、以下を最終確認した結果をまとめる。

1. マウント前の静的 HTML（`index.html`）に不適切な固定中国語タイトル / meta が残っていないこと。
2. React マウント後に `document.title` / meta description / `document.documentElement.lang` が選択言語へ同期すること。
3. 言語切替（ja-JP ↔ zh-CN）とリロード後の永続化が実ブラウザで成立すること。
4. `AssetConflictDialog` のパス表示がインライン `<code>` に復元され、翻訳とパス補間が両立すること。
5. 主要画面・メタデータラベル・独自ダイアログ8種・入力編集状態が言語切替で破綻しないこと。
6. 既存監査 `i18n_part4_remaining_ui_audit_2026-11-30.md` の C 表 92 行を最終分類すること。
7. DialogManager 呼び出し件数（confirm 14 / prompt 3 / alert 38 = 55）を再確認すること。
8. 型検査・テスト・ビルド・`git diff --check` の回帰を実行すること。

## 2. 制約遵守と Git 状態

- 検証中に `git commit` / `git push` / PR 作成は行っていない。
- `<conversation-checkpoint>` 以前から存在した未コミット変更を保持したまま検証した。
- 既存の監査レポート（`i18n_part4_remaining_ui_audit.md`、`i18n_part4_remaining_ui_audit_2026-11-30.md`、`i18n_part4_completion_audit.md` 等）は変更・削除していない。本レポートのみ新規作成した。
- 変更は `src/` 配下の実装・テストと本レポートに限定している。

検証終了時点の作業ツリー（`git status --porcelain` 要約）:

- tracked 変更: 34 ファイル
- untracked: `i18n_part4_remaining_ui_audit.md` / `i18n_part4_remaining_ui_audit_2026-11-30.md` / `dialogAlertI18n.test.ts` / `dialogPromptI18n.test.ts` / `displayLabels.ts` / `documentMeta.test.ts` / `documentMeta.ts`（＋本レポート）
- `productName` / Tauri identifier / package ID / installer・OS 識別子は変更していない。

## 3. 3G-C の変更点一覧

3G-C で新規に触れた（または今回の検証対象として確定した）箇所:

| ファイル | 変更内容 |
|---|---|
| `src/index.html` | `lang="ja-JP"`、静的タイトル / description を日本語既定へ変更。固定中国語を除去。 |
| `src/app/App.tsx` | `document.title` と meta description を**単一の effect** で同期（`app.titleWithVersion` / `app.titleWithProject` / `app.metaDescription`）。 |
| `src/app/i18n/documentMeta.ts` | meta description 更新を `applyMetaDescription()` として抽出（新規）。 |
| `src/app/i18n/documentMeta.test.ts` | `applyMetaDescription` の更新 / 生成の 2 テスト（新規）。 |
| `src/app/i18n/locales/ja-JP.ts` | `app.metaDescription` を追加。 |
| `src/app/i18n/locales/zh-CN.ts` | `app.metaDescription` を追加。 |
| `src/app/i18n/dictionaries.test.ts` | 葉数期待値を 1291 → **1292** へ更新。 |
| `src/app/components/AssetConflictDialog.tsx` | B2 で失われたインライン `<code>` を復元。`t("file.conflictChoiceMessage")` を `{path}` で分割し、`<code>resources/{path}</code>` を維持。 |
| `src/app/components/MetricsDrawer.tsx` | 参照されていない `DATA_SOURCE_CATEGORIES[].name` を削除。 |
| `src/app/components/dialogs/DeviceDeployDialog.tsx` | ブラウザ環境時、ADB エラーをレンダー時に `t("error.adbBrowser")` へマップ（言語切替に追従）。 |

> 注: 上記以外の多数の tracked 変更（`Sidebar` / `Inspector` / `FieldInput` / `CanvasStage` / `AssetInspector` / 各ダイアログ等）は 3G-A/B 由来の既存未コミット変更であり、本 3G-C では内容を巻き戻していない。

## 4. 静的 HTML（マウント前）の title / meta / lang

`src/index.html` の現状:

- `<html lang="ja-JP">`
- `<title>Vela 文字盤エディター</title>`
- description: `Vela デバイス定義に基づいて manifest.xml をコンパイルする文字盤エディター`

これにより、React マウント前の一瞬に固定中国語が表示される問題は解消した。

**設計判断**: 既定を中立英語（`lang="en"`）にすると Chrome の自動翻訳が発火し、検証中に DOM が書き換わる事象が発生したため、静的既定は**日本語表示（`ja-JP`）**とした。これは `languageStore` の既定 / フォールバック `zh-CN` を変更するものではなく、既存挙動・既存テストを維持している。

**ブラウザ確認（ja 既定）**: タイトル `Vela 文字盤エディター v0.3.0`、`lang="ja-JP"`、meta は日本語。→ 確認済み。

## 5. React 側の title / meta / lang 同期

`App.tsx` の単一 effect（`hasActiveProject` / `project` / `language` / `t` 依存）:

```
const baseTitle = t("app.titleWithVersion", { version: PROJECT_EDITOR_VERSION });
document.title = hasActiveProject
  ? t("app.titleWithProject", { name: ..., title: baseTitle })
  : baseTitle;
applyMetaDescription(t("app.metaDescription"));
```

- `document.title =` の代入は `App.tsx` 内で**1 箇所のみ**（旧来の二重 effect は解消済み）。
- `document.documentElement.lang` は `languageStore` が同期（ブラウザで `ja-JP` / `zh-CN` を確認）。
- meta description は `applyMetaDescription()` が既存 meta を更新、無ければ生成。

**ブラウザ確認（ゲート画面）**:

| 言語 | title | lang | meta |
|---|---|---|---|
| ja-JP | `Vela 文字盤エディター v0.3.0` | `ja-JP` | `Vela デバイス定義に基づいて manifest.xml をコンパイルする文字盤エディター` |
| zh-CN | `Vela 表盘编辑器 v0.3.0` | `zh-CN` | `由 Vela 设备定义驱动编译的 manifest.xml 表盘编辑器` |

プロジェクト読込後は `EditStateTest · Vela 文字盤エディター v0.3.0` のように `app.titleWithProject` が反映されることを確認済み。

## 6. AssetConflictDialog のパス表示

`AssetConflictDialog.tsx` は以下で描画する:

```
const [beforePath, afterPath = ""] = t("file.conflictChoiceMessage").split("{path}");
...
<p>{beforePath}<code>{pathText}</code>{afterPath}</p>
```

**ブラウザ確認（実インポート衝突）**: 既存 `icon.png` を持つプロジェクトへ同名ファイルをインポートし、ダイアログを実際に表示。

- ja: `対象パス <code>resources/icon.png</code> に既にファイルがあります。保持するバージョンを選択してください。`
- zh: `目标路径 <code>resources/icon.png</code> 已有文件，请选择保留版本。`
- 両言語で `<code>` 要素が保持され、パス補間 `resources/icon.png` が一致。変更時刻も `Intl.DateTimeFormat(language, ...)` により言語別表示（ja: `2026/12/05 16:29:10` / zh: `2026年12月5日 16:29:10`）。

→ **インライン `<code>` 復元・翻訳・パス補間すべて確認済み。**

## 7. 言語切替と永続化（実ブラウザ）

`http://127.0.0.1:4173/` の実 Chrome で、`languageStore.setLanguage()` を用いて切替・リロードを検証。

| 手順 | 結果 |
|---|---|
| 初期表示 | ja-JP（title / lang / meta とも日本語） |
| ja-JP → zh-CN | title / lang / meta / ゲート文言が中国語へ即時切替 |
| zh-CN でリロード | **zh-CN を維持**（title `Vela 表盘编辑器 v0.3.0`、lang `zh-CN`、meta 中国語） |
| zh-CN → ja-JP | 日本語へ即時切替 |
| ja-JP でリロード | **ja-JP を維持**（title `Vela 文字盤エディター v0.3.0`、lang `ja-JP`、meta 日本語） |

→ **双方向の切替・リロード永続化を確認済み。**

## 8. 主要画面の表示検証

`examples` 相当のプロジェクトを偽の `showDirectoryPicker` ハンドルで読み込み、実画面を確認。

| 画面 / 領域 | ja-JP | zh-CN | 内部データ安定性 |
|---|---|---|---|
| Topbar（保存 / コンパイル / 閉じる / Deploy / Metrics / 言語 / 警告） | 日本語 | 中国語 | 変化なし |
| Sidebar（レイアウト / リソース / ファイル、空状態） | 日本語 | 中国語 | 変化なし |
| CanvasStage（テーマ、属性、シミュレーション時刻、プロジェクト属性） | 日本語 | 中国語 | manifest / theme ID 不変 |
| Inspector（リソース詳細、基本属性、子コンポーネント一覧） | 日本語 | 中国語 | attrs 不変 |
| FieldInput（表示名、起動アプリ、幅 / 高さ、選択肢） | 日本語 | 中国語 | 値・ID 不変 |
| MetricsDrawer（模擬データ、カテゴリー、全データソース 166） | 日本語 | 中国語 | 変化なし |
| DiagnosticsDrawer（2 エラー / 1 警告 / 0 ヒント、診断本文） | 日本語 | 中国語 | 変化なし |
| AssetInspector（リソース詳細 / 多言語エントリ） | 日本語 | 中国語 | 変化なし |

言語切替の前後で `serializeManifest(project)` が一致し、テーマ ID / レイアウト ID / リソース ID が不変であることを確認した（表示のみが切り替わる）。

## 9. メタデータラベルの検証

- `manifestEditorMetadata` に `labelKey` / `groupKey` / `helpKey` / `descriptionKey` を投入済み。
- ブラウザで Widget リソースを選択し、フィールドラベルが切替に追従することを確認:
  - `表示名` ↔ `显示名称`
  - `クリックでアプリを起動` ↔ `点击启动应用`
- `JUMP_APP` 選択肢（48 件）も切替を確認:
  - ja: `ストレス / 呼吸リラックス / 心拍数 / 睡眠 / 血中酸素 / スポーツ …`
  - zh: `压力 / 呼吸放松 / 心率 / 睡眠 / 血氧 / 运动 …`
  - 内部 value（`pressure` / `breath` / `heartrate` …）は不変。ブランド名は原語維持方針どおり。

## 10. 独自ダイアログ8種の検証

`i18n_part4_remaining_ui_audit_2026-11-30.md` の G 表が定義する独自ダイアログ8種＋共通ホストを対象とした。

| # | ダイアログ | ブラウザ検証 | 結果 |
|---:|---|---|---|
| 1 | `AddResourceDialog` | 実施 | リソース種別・グループ見出し・説明が ja ↔ zh で切替。 |
| 2 | `AssetConflictDialog` | 実施 | `<code>` パス保持、タイトル・本文・ボタン・日時が ja ↔ zh。 |
| 3 | `FileOperationProgressDialog` | **未実施（未確認）** | 一時的な進捗ダイアログのため実操作で捕捉できず。コード上は全表示が `t()` 経由であることを確認。 |
| 4 | `BoundaryDialog` | **未実施（未確認）** | 境界エラー（阻断インポート）を再現できず。コード上は `translateOr` / `t()` 経由であることを確認。 |
| 5 | `BuildBinDialog` | 実施（エラー結果状態） | ビルド失敗時の `resource.bin ビルドまたは書き込みに失敗しました` ↔ `构建或写入失败`、確定ボタンを確認。進捗・成功状態は未確認。 |
| 6 | `CodeEditorDialog` | 実施 | タイトル・保存 / 元に戻す / やり直し / リセット / コピー / ステータス行を ja ↔ zh で確認。 |
| 7 | `DeviceDeployDialog` | 実施 | フォーム・状態・ADB エラー・ボタンを ja ↔ zh で確認。ブラウザ環境エラーは切替時に再翻訳される（修正済み）。 |
| 8 | `ProjectDirectoryGate` | 実施 | ゲート見出し・説明・最近のプロジェクト欄を ja ↔ zh で確認。 |
| – | `ModalDialogHost`（共通ホスト） | 実施 | confirm / prompt / alert の 3 種を ja ↔ zh で確認（下記）。 |

### 10-1. 共通ホスト（confirm / prompt / alert）

実アプリの `dialogManager` と実キーを用いて、ホストの描画を検証。

- **alert**: `dialog.renameFailedTitle` + `dialog.pathAlreadyExists`（`{path}`）— ja `名前の変更に失敗しました / resources/foo.png は既に存在します。 / 了解しました` ↔ zh `重命名失败 / resources/foo.png 已存在。 / 我知道了`。
- **confirm**: `file.deleteFolderTitle` + `file.deleteFolderMessage` + `file.deleteFolderConfirm`（danger）— ja `フォルダーの削除 / … / キャンセル・フォルダーを削除` ↔ zh `删除文件夹 / … / 取消・删除文件夹`。キャンセルで `false` 解決を確認。
- **prompt**: `dialog.createFolderTitle` + `dialog.createFolderMessage` + `dialog.createFolderPlaceholder` — ja `フォルダーを作成 / … / フォルダー名` ↔ zh `新建文件夹 / … / 文件夹名称`。キャンセルで `null` 解決を確認。

→ 3 種すべてでタイトル・本文・ボタン・placeholder が言語追従することを確認済み。

## 11. 入力・編集状態の保持

Widget リソースの「表示名」入力へ `MyWidget` を入力し、言語を ja → zh → ja と切り替えて検証。

| 項目 | ja | zh | ja（戻し） |
|---|---|---|---|
| 入力値 | `MyWidget` | `MyWidget` | `MyWidget` |
| 保存値 `attrs.widgetName` | `MyWidget` | `MyWidget` | `MyWidget` |
| ラベル | `表示名` | `显示名称` | `表示名` |
| 起動アプリのラベル | `クリックでアプリを起動` | `点击启动应用` | `クリックでアプリを起動` |

→ **編集中の入力値・内部属性は言語切替で失われず、ラベルのみが切り替わることを確認済み。**

## 12. 監査 C 表 92 行の最終分類

`i18n_part4_remaining_ui_audit_2026-11-30.md` の C-1〜C-11 の表は合計 **92 行**（C-1 11 / C-2 14 / C-3 10 / C-4 11 / C-5 13 / C-6 11 / C-7 8 / C-8 4 / C-9 2 / C-10 5 / C-11 3）。各行を以下で最終分類する。

- 分類記号: **対応** = 翻訳対応済み / **対象外** = 仕様上の対象外 / **要修正** = 未対応・要修正
- 集計: **対応 91 / 対象外 1 / 要修正 0 = 92**

| # | 節 | 対象（行） | 内容（要約） | 分類 |
|---:|---|---|---|---|
| 1 | C-1 | App.tsx 582-588 | `document.title` | 対応 |
| 2 | C-1 | App.tsx 664 | ツールバー title | 対応 |
| 3 | C-1 | App.tsx 689-692 | XML 編集ボタン | 対応 |
| 4 | C-1 | App.tsx 700-703 | 保存状態 | 対応 |
| 5 | C-1 | App.tsx 715-724 | コンパイル可否 | 対応 |
| 6 | C-1 | App.tsx 734-737 | プロジェクト閉じる | 対応 |
| 7 | C-1 | App.tsx 743-761 | 履歴 / 元に戻す / やり直し | 対応 |
| 8 | C-1 | App.tsx 774-793 | Deploy / Metrics | 対応 |
| 9 | C-1 | App.tsx 805-814 | 診断ボタン | 対応 |
| 10 | C-1 | App.tsx 827-829 | リサイザー title | 対応 |
| 11 | C-1 | App.tsx 864 | XML 解析失敗 | 対応 |
| 12 | C-2 | Sidebar 56 | リソースグループ表示名 | 対応 |
| 13 | C-2 | Sidebar 215 | 予約フォルダー title | 対応 |
| 14 | C-2 | Sidebar 221,1666 | 展開 / 折りたたみ | 対応 |
| 15 | C-2 | Sidebar 241-244 | フォルダー操作 | 対応 |
| 16 | C-2 | Sidebar 316-325 | ファイル種別 title | 対応 |
| 17 | C-2 | Sidebar 359 | 選択操作説明 | 対応 |
| 18 | C-2 | Sidebar 376-398 | ファイル操作 | 対応 |
| 19 | C-2 | Sidebar 445 | 静的プレビュー | 対応 |
| 20 | C-2 | Sidebar 528-537 | リソース行 title | 対応 |
| 21 | C-2 | Sidebar 740-777 | コンテキストメニュー | 対応 |
| 22 | C-2 | Sidebar 1533-1536 | タブ | 対応 |
| 23 | C-2 | Sidebar 1617-1650 | レイアウトツールバー / 空状態 | 対応 |
| 24 | C-2 | Sidebar 1711-1712,1763-1764 | 空状態 | 対応 |
| 25 | C-2 | Sidebar 997,1076,1230 | 新規フォルダー初期値 | 対応（`dialog.newFolderDefault`） |
| 26 | C-3 | CanvasStage 631-668 | レイヤー操作 | 対応 |
| 27 | C-3 | CanvasStage 802,836,895 | テーマ見出し | 対応 |
| 28 | C-3 | CanvasStage 818-875 | テーマカード | 対応 |
| 29 | C-3 | CanvasStage 958-978 | 空状態 | 対応 |
| 30 | C-3 | CanvasStage 994-1024 | 新規テーマメニュー | 対応 |
| 31 | C-3 | CanvasStage 1034-1071 | プレビュー配色 | 対応 |
| 32 | C-3 | CanvasStage 1067 | 換色テーブル欠落警告 | 対応 |
| 33 | C-3 | CanvasStage 1075-1090 | 温度単位 | 対応 |
| 34 | C-3 | CanvasStage 1205-1252 | キャンバスツールバー | 対応 |
| 35 | C-3 | CanvasStage 323 | 要素ツールチップ | 対応 |
| 36 | C-4 | Inspector 1063 | 子フィールド label | 対応 |
| 37 | C-4 | Inspector 1141-1181 | 見出し / ナビ | 対応 |
| 38 | C-4 | Inspector 1266-1300 | プロジェクト属性 | 対応 |
| 39 | C-4 | Inspector 1315-1390 | テーマ属性 | 対応 |
| 40 | C-4 | Inspector 1417-1439 | レイアウト座標 / 削除 | 対応 |
| 41 | C-4 | Inspector 1537-1582 | 基本 / 共通 / リソース削除 | 対応 |
| 42 | C-4 | Inspector 170,193 | 換色ヒント | 対応 |
| 43 | C-4 | Inspector 271,332 | 名称編集 / 寸法 | 対応 |
| 44 | C-4 | Inspector 575-579 | 配置ラベル | 対応 |
| 45 | C-4 | Inspector 713,750,767,819-828 | 子項目リスト | 対応 |
| 46 | C-4 | Inspector 1094-1123 | 参照パンくず | 対応 |
| 47 | C-5 | FieldInput 13 | テーマ種別 | 対応 |
| 48 | C-5 | FieldInput 15-63 | 起動アプリ48件 | 対応（ブランド名は原語維持） |
| 49 | C-5 | FieldInput 164-165 | 内容クリア | 対応 |
| 50 | C-5 | FieldInput 180,190,192 | 選択 UI / 空状態 | 対応 |
| 51 | C-5 | FieldInput 276,280,285 | グループ / 無効 / 未設定 | 対応 |
| 52 | C-5 | FieldInput 408-419 | アセット選択 | 対応 |
| 53 | C-5 | FieldInput 466 | 一致なし | 対応 |
| 54 | C-5 | FieldInput 531-582 | 入力補助 / ブロック理由 | 対応 |
| 55 | C-5 | FieldInput 592,851 | トップレベル label | 対応 |
| 56 | C-5 | FieldInput 631-649 | 起動アプリ placeholder / option | 対応 |
| 57 | C-5 | FieldInput 714-745 | placeholder / option | 対応 |
| 58 | C-5 | FieldInput 771,803-816 | サイズ計算 / ID 生成 | 対応 |
| 59 | C-5 | FieldInput 824-831,857 | 配色プレビュー / 編集不可 | 対応 |
| 60 | C-6 | AssetInspector 60,77,88 | 見出しフォールバック | 対応 |
| 61 | C-6 | AssetInspector 131-137 | 参照パンくず | 対応 |
| 62 | C-6 | AssetInspector 155-165 | 参照件数 / ジャンプ | 対応 |
| 63 | C-6 | AssetInspector 192-200 | サイズ表示 | 対応 |
| 64 | C-6 | AssetInspector 230-263 | 形式説明 | 対応 |
| 65 | C-6 | AssetInspector 473-485 | 状態 / 情報 | 対応 |
| 66 | C-6 | AssetInspector 528-560 | プレビュー UI | 対応 |
| 67 | C-6 | AssetInspector 589-638 | コード / テキストプレビュー | 対応 |
| 68 | C-6 | AssetInspector 647-707 | LVGL 変換 | 対応 |
| 69 | C-6 | AssetInspector 707,728-740 | 成功表示 / ダウンロード | 対応 |
| 70 | C-6 | AssetInspector 751-817 | ファイル情報 | 対応 |
| 71 | C-7 | MetricsDrawer 32-35 | 死んだ `DATA_SOURCE_CATEGORIES[].name` | **対象外**（未使用フィールドを削除） |
| 72 | C-7 | MetricsDrawer 104-108 | aria / 見出し | 対応 |
| 73 | C-7 | MetricsDrawer 111-134 | ヘッダー操作 | 対応 |
| 74 | C-7 | MetricsDrawer 147-151 | 検索 | 対応 |
| 75 | C-7 | MetricsDrawer 162-192 | タブ / 空状態 | 対応 |
| 76 | C-7 | MetricsDrawer 202-216 | 既定値 / 換算補助 | 対応 |
| 77 | C-7 | MetricsDrawer 221-224,245 | バッジ / title | 対応 |
| 78 | C-7 | MetricsDrawer 260-298 | 入力 / 注記 | 対応 |
| 79 | C-8 | DiagnosticsDrawer 133 | ジャンプ title | 対応 |
| 80 | C-8 | DiagnosticsDrawer 151 | 合格見出し | 対応 |
| 81 | C-8 | DiagnosticsDrawer 152 | 合格ヒント | 対応 |
| 82 | C-8 | DiagnosticsDrawer 156 | 空状態 | 対応 |
| 83 | C-9 | PreviewBackgroundDropdown 12-15 | 選択肢ラベル | 対応 |
| 84 | C-9 | PreviewBackgroundDropdown 88-103 | title / ボタン / aria | 対応 |
| 85 | C-10 | renderers/common 117,124 | 画像プレースホルダー | 対応 |
| 86 | C-10 | PointerRenderer 16 | 針画像未設定 | 対応 |
| 87 | C-10 | ProgressRenderer 23,25 | 進捗画像未設定 | 対応 |
| 88 | C-10 | TextAndNumberRenderer 318,461 | 数字 / 画像シーケンス未設定 | 対応 |
| 89 | C-10 | ResourceRenderer 48,73,218 | 深さ超過 / アニメ未設定 / ファイル資源 | 対応 |
| 90 | C-11 | resourceReferences 46,64 | 未命名フォールバック | 対応（コメントのみ残存） |
| 91 | C-11 | previewImages 39-146 | Canvas / Blob / プレビュー / PNG エラー | 対応（`error.*` キー） |
| 92 | C-11 | adb 37-79 | ブラウザ / 非デスクトップ ADB エラー | 対応（表示は `t()`、`console.warn` のみ対象外） |

### 12-1. 分類の根拠と限界

- 分類は「B1/B2 で配線済みのキー経路」＋「本 3G-C のブラウザ実画面スポットチェック」＋「ソースの CJK / `t()` 確認」に基づく**コードレベル判定**である。92 行すべてを個別に実画面で再描画したわけではない。
- `要修正 0` は、C 表が挙げた表示文言が現行コードでキー経路（または削除）になっていることを意味する。既知の設計上の残存は次のとおりで、いずれも C 表の行ではない:
  - `previewImages.tsx` の生成ファイル名用フォールバック `息屏` / `主题N`（GUI ラベルではなく生成名。E-12）
  - `core/adb.ts` の `console.warn`（開発者向けログ）
  - Dialog 呼び出しの中国語 `title` / `message` フォールバック（キー未定義時のみ。通常表示では未使用）
  - `@Translation` / `translationText()` / `watchfaceDisplayName()`（文字盤データ内翻訳。GUI 翻訳と分離）

## 13. DialogManager 件数・回帰実行・未確認事項・結論

### 13-1. DialogManager 呼び出し件数

`src/app` の `dialogManager.(confirm|prompt|alert)(` を再カウント。

| 種別 | 件数 |
|---|---:|
| confirm | 14 |
| prompt | 3 |
| alert | 38 |
| **合計** | **55** |

→ 監査時の **confirm 14 / prompt 3 / alert 38 = 55** と一致。

### 13-2. 回帰実行結果

| 項目 | コマンド | 結果 |
|---|---|---|
| 型検査 | `npm run typecheck` | **成功**（exit 0） |
| 対象テスト（i18n / dialog / diagnostic / metadata） | `npx vitest run app/i18n app/components/dialog*I18n.test.ts app/components/ModalDialogHost.test.ts app/editor` | **8 ファイル / 63 テスト 成功** |
| 全テスト | `npm test` | **32 ファイル / 229 テスト 成功** |
| ビルド | `npm run build`（`tsc -b && vite build`） | **成功**（1929 modules、chunk サイズ警告のみ） |
| 空白エラー | `git diff --check` | **exit 0**（CRLF 正規化警告のみ、whitespace error なし） |

- 全テスト実行時刻: 2026-12-05 16:27（開始） / 対象テスト: 16:31（開始）
- 型検査はビルド内の `tsc -b` でも通過している。

### 13-3. 未確認（ブラウザ未実施）事項

正直な記載として、以下は**実ブラウザで再現・確認していない（未確認）**。

1. `FileOperationProgressDialog` の実表示（一時的な進捗ダイアログのため捕捉できず）。コード上は全表示が `t()` 経由であることを確認。
2. `BoundaryDialog` の実表示（境界エラーを再現できず）。コード上は `translateOr` / `t()` 経由であることを確認。
3. `BuildBinDialog` の**進捗中・成功**状態（偽プロジェクトでは `resource.bin` が見つからず、エラー結果状態のみ確認）。
4. Tauri デスクトップ固有の ADB 経路（検証はブラウザ環境のみ）。
5. 監査 C 表 92 行のうち、上記スポットチェック対象外の行はコードレベル判定であり、個別の実画面再描画は未実施。
6. 実際の `examples/Simple` / `examples/FLUX` ディレクトリを `showDirectoryPicker` で開く操作は行っていない（偽ハンドルによる等価プロジェクトで代替検証）。

### 13-4. 結論

- 静的 HTML の固定中国語 title / meta は解消し、既定は日本語（`ja-JP`）。
- React は単一 effect で `document.title` と meta description を選択言語へ同期し、`lang` も一致する。
- ja-JP ↔ zh-CN の切替とリロード永続化を実ブラウザで確認。
- `AssetConflictDialog` はインライン `<code>` とパス補間・翻訳を両立。
- 主要画面・メタデータラベル・入力編集状態は言語切替で破綻せず、内部データは不変。
- 独自ダイアログは 8 種中 6 種を実ブラウザ確認、2 種（`FileOperationProgressDialog` / `BoundaryDialog`）は未確認（コード確認のみ）。
- 監査 C 表 92 行は **対応 91 / 対象外 1 / 要修正 0** に分類。
- DialogManager は 14 / 3 / 38 = 55 で一致。
- 型検査・対象テスト・全テスト・ビルド・`git diff --check` はすべて成功。
- コミット / プッシュ / PR は未実施。既存の未コミット変更と監査資産は保持している。

**第4部 3G-C: 完了（ブラウザ未確認 2 ダイアログを明記）**
