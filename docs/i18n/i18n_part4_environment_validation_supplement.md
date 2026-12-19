# 第4部・3G-E 環境・ネイティブ機能 追加検証レポート

- 検証日: 2026-12-06
- 対象: VelaWatchFaceEditor（ja-JP / zh-CN）
- 対応範囲: 第4部 3G-E（Tauri 固有機能・OS ネイティブ機能・BoundaryDialog 導線の追加調査）
- ブランチ: `main`
- HEAD: `24ec74b05b8c675a07953823e440f97e08d51fde`
- 制約: **コミット / プッシュ / PR は行っていない。既存の未コミット変更、監査レポート、テストを破棄・上書きしていない。**
- 既存レポート `i18n_part4_final_validation_report.md` / `i18n_part4_runtime_validation_supplement.md` は上書きせず、本レポートを別名で新規作成した。

---

## 1. 作業開始・終了時の Git 状態

### 1-1. 開始時

- ブランチ: `main`
- HEAD: `24ec74b05b8c675a07953823e440f97e08d51fde`
- `git log --oneline -5`:

```
24ec74b feat(i18n): add translation inventory for VelaWatchFaceEditor dialogs and implement dialogManager integration
747e37e feat: add i18n diagnostic inventory and diagnostic messages files
84395e4 feat(i18n): integrate translation support across components and dialogs
8e9caee feat(i18n): add translation key types and useTranslation hook
976adec 添加 .specstory 到 .gitignore
```

- tracked 変更: 34 ファイル（3G-A〜3G-D 由来の既存未コミット変更）
- untracked: 9 ファイル
  - 既存レポート 4 件（`i18n_part4_final_validation_report.md`、`i18n_part4_remaining_ui_audit.md`、`i18n_part4_remaining_ui_audit_2026-11-30.md`、`i18n_part4_runtime_validation_supplement.md`）
  - 既存テスト・実装 5 件（`dialogAlertI18n.test.ts`、`dialogPromptI18n.test.ts`、`displayLabels.ts`、`documentMeta.test.ts`、`documentMeta.ts`）

### 1-2. 終了時

- ブランチ / HEAD は開始時と同じ。
- tracked 変更: 34 ファイルのまま（ファイル数は不変）。
- untracked: 10 ファイル（今回の新規テスト 1 件が増加）。
- 今回新規に追加したリポジトリ内ファイル:
  - `src/app/components/dialogs/DeviceDeployDialog.i18n.test.ts`
  - `i18n_part4_environment_validation_supplement.md`（本ファイル）
- 今回追加で編集した既存ファイル:
  - `src/app/components/dialogs/DeviceDeployDialog.tsx`
  - `src/app/core/adb.ts`
  - いずれも 3G-A〜D 由来の未コミット変更を既に含むファイルであり、今回の差分は「デプロイ状態・ログの再翻訳」に関する部分のみ。
- `examples/`、`src-tauri/`、既存レポート、既存テストは変更していない。
- コミット / プッシュ / PR は未実施。

### 1-3. 検証用の一時物（リポジトリ外）

- `examples/Simple` / `examples/FLUX` の実ファイルを読み取り専用で配信する一時 HTTP サーバーを `%TEMP%\opencode` に置いて使用した。
- 検証終了後にサーバープロセスを停止し、一時スクリプトを削除した。
- **`examples/` 配下のファイルは一切変更・削除していない。** 実ディスクへの書き込みも行っていない（後述の仮想 Tauri ファイルシステム上で処理）。

## 2. 検証環境

| 項目 | 内容 |
|---|---|
| OS | Windows 10.0.26300 x86_64 |
| ブラウザー | Google Chrome（browse 拡張 / CDP 経由） |
| アプリ実行（ブラウザー） | Vite 開発サーバー `http://127.0.0.1:4173/` |
| Node.js | v24.18.0 |
| npm | 11.16.0 |
| Tauri CLI | `@tauri-apps/cli` 2.11.4（`src/node_modules/.bin/tauri`） |
| WebView2 | 158.0.4370.61 |
| MSVC | Visual Studio Community 2026（`tauri info` が検出） |
| Rust | **`rustc` 未インストール** |
| Cargo | **`cargo` 未インストール** |
| rustup | **未インストール** |
| ADB | 1.0.41 / Version 37.0.1-15733141（`F:\.AppData\Local\Android\SDK\platform-tools\adb.exe`） |
| 接続端末 | **0 台**（`adb devices -l` が空） |
| `src-tauri/target` | 存在しない |
| 既存の Tauri 実行ファイル | リポジトリ内に無し |

## 3. Rust / Cargo / Tauri / ADB の利用可能状況

### 3-1. ツールチェーン

`src` で `node_modules/.bin/tauri info` を実行した結果:

```
[✘] Environment
    - OS: Windows 10.0.26300 x86_64 (X64)
    - WebView2: 158.0.4370.61
    - MSVC: Visual Studio Community 2026
    - rustc: not installed!
    - Cargo: not installed!
    - rustup: not installed!
    - Rust toolchain: couldn't be detected!
    - node: 24.18.0
    - npm: 11.16.0
[-] Packages
    - tauri: 2.11.3
    - @tauri-apps/cli: 2.11.4
[-] App
    - frontendDist: ../dist
    - devUrl: http://127.0.0.1:4173/
    - framework: React
    - bundler: Vite
```

- Tauri CLI 自体は動作する（`tauri-cli 2.11.4`）。
- WebView2 と MSVC は存在する。
- **Rust ツールチェーンが無いため、`npm run tauri:dev` / `npm run tauri:build` は実行できない。**
- 指示に従い、Rust / Cargo / ADB の新規インストール、PATH・環境変数・システム設定の変更は行っていない。

### 3-2. ADB

```
Android Debug Bridge version 1.0.41
Version 37.0.1-15733141
Installed as F:\.AppData\Local\Android\SDK\platform-tools\adb.exe
Running on Windows 10.0.26300

List of devices attached
（0 台）
```

- `adb` コマンド自体は利用可能。
- 接続中の実機・エミュレーターは 0 台。
- 実機への書き込みは行っていない。

## 4. Tauri 固有 ADB 経路の検証結果

### 4-1. 検証方法と分類

- 実際の Tauri デスクトップアプリは起動できないため、ブラウザー上で `window.__TAURI_INTERNALS__ = { invoke }` を定義し、**Tauri IPC をシミュレート**した。
- `DeviceDeployDialog` / `src/app/core/adb.ts` の実際のコード経路（`isTauriApp()` が true の分岐、`invokeTauri` 呼び出し）をそのまま通した。
- Rust 側 `src-tauri/src/adb.rs` の実装はコード読解で確認した。
- したがって:
  - **フロントエンドの Tauri 分岐 UI**: 実画面で確認済み（Tauri IPC はシミュレーション）
  - **Rust コマンドの実実行**: コード上のみ確認
  - **Tauri 実行ファイルとしての起動**: 環境上の理由で未確認

### 4-2. 確認結果

| # | 状態 | ja-JP | zh-CN | 判定 |
|---:|---|---|---|---|
| 1 | Tauri 判定 | `isTauriApp()` が true（`__TAURI_INTERNALS__` あり） | 同左 | 実画面で確認済み（シミュレーション） |
| 2 | ADB 未準備 | `ADB 未準備: 未找到 adb 命令或无法执行: program not found` | `ADB 未就绪: 未找到 adb 命令或无法执行: program not found` | 実画面で確認済み（シミュレーション） |
| 3 | ADB 準備済み・端末なし | `ADB 環境準備完了: Android Debug Bridge version 1.0.41` / `（実行中のスマートウォッチシミュレーターが検出されません）` / デプロイボタン無効 | `ADB 环境就绪: Android Debug Bridge version 1.0.41` / `(未检测到正在运行的手表模拟器)` / 按钮禁用 | 実画面で確認済み（シミュレーション） |
| 4 | 端末接続済み | `シミュレーターインスタンス emulator-5554 (device)` / デプロイボタン有効 | `模拟器实例 emulator-5554 (device)` / 按钮可用 | 実画面で確認済み（シミュレーション） |
| 5 | デプロイ失敗 | `デプロイ失敗: 推送 resource.bin 失败: adb: error: failed to copy resource.bin: remote No space left on device` | `部署失败: 推送 resource.bin 失败: adb: error: failed to copy resource.bin: remote No space left on device` | 実画面で確認済み（シミュレーション） |
| 6 | デプロイ成功 | `デプロイ成功！シミュレーターは自動再起動して反映されます。` / フッター `デプロイ成功、シミュレーターを再起動しました` | `部署成功！模拟器已自动重启生效。` / 页脚 `部署成功，模拟器已重启` | 実画面で確認済み（シミュレーション） |
| 7 | 表示中の言語切替 | 状態・フロントエンドログが ja → zh → ja で追従 | 同左 | 実画面で確認済み（修正後） |
| 8 | 動的エラー詳細 | Rust 由来の `推送 resource.bin 失败: ...` は言語切替後もそのまま保持 | 同左 | 実画面で確認済み |
| 9 | エラー詳細の保持 | パス `/data/app/watchface/market/000000000000/resource.bin`、`emulator-5554`、`2,048 バイト` などが言語切替で不変 | 同左 | 実画面で確認済み |

### 4-3. Rust 側のログ分類

`src-tauri/src/adb.rs` が返す文字列は中国語固定である。

| 文字列の例 | 分類 | 今回の扱い |
|---|---|---|
| `未找到 adb 命令或无法执行: ...` | 環境エラー詳細（ユーザー向け状態表示の一部） | フロントエンドの `t("deploy.adbNotReady", { reason })` に埋め込み、詳細はそのまま表示 |
| `执行 adb devices 失败: ...` | 内部エラー情報 | 詳細として保持。無理に翻訳しない |
| `正在清理旧解压目录与缓存: ...` | 開発者向けコンソールログ | 翻訳せず、コンソールログとしてそのまま表示 |
| `创建表盘目标目录: ...` / `推送 resource.bin ...` | 開発者向けコンソールログ | 同上 |
| `表盘已成功部署到模拟器！` | 開発者向けコンソールログ | 同上 |
| `创建远程目录失败: ...` / `推送 resource.bin 失败: ...` | 内部エラー情報（動的詳細） | 状態メッセージの `reason` として保持 |

- GUI の見出し・ボタン・状態プレフィックスはフロントエンドで翻訳済み。
- Rust 側の内部ログ・エラー詳細は「開発者向けログ / 内部エラー情報」として扱い、今回の GUI 翻訳対象外とした。
- この方針は 3G-C / 3G-D の既存設計を維持している。

## 5. OS ネイティブフォルダー選択の検証結果

### 5-1. 検証方法と制約

- 実際の OS ネイティブダイアログ（Tauri の `rfd::AsyncFileDialog`）は、Tauri アプリを起動できないため**未確認**。
- ブラウザーの `showDirectoryPicker` も自動操作できない（3G-D と同じ制約）。
- 今回は、Tauri 分岐の実コードを通すため、`pick_project_directory` がパスを返すよう IPC をシミュレートし、`createTauriDirectoryHandle()` → `hasProjectFiles()` → `importProjectDirectory()` → `acceptImport()` の実経路で `examples/Simple` / `examples/FLUX` の**実バイト列**を読み込んだ。
- ネイティブダイアログの表示・OS 側の言語は未確認。アプリ内 UI の翻訳とは区別する。

### 5-2. 確認結果

| 確認項目 | 結果 | 判定 |
|---|---|---|
| フォルダー選択ダイアログが開く | Tauri 分岐の `pick_project_directory` 呼び出しを確認。OS ダイアログ自体は未確認 | コード上のみ / 環境上未確認 |
| キャンセル時に既存状態を維持 | `null` 返却で早期 return。ゲート表示・プロジェクト状態・モーダルに変化なし | 実画面で確認済み（IPC シミュレーション） |
| `examples/Simple` を選択 | 81 ファイル / 97,813 バイトを読み込み。プロジェクト名 `简单`、P65、pkg `754125972368`、1 テーマ、8 レイアウト、41 リソース、79 アセット | 実画面で確認済み（IPC シミュレーション） |
| `examples/FLUX` を選択 | 33 ファイル / 153,978 バイトを読み込み。プロジェクト名 `FLUX`、P65、pkg `000000000000`、1 テーマ、1 レイアウト、31 リソース、31 アセット、診断 0 | 実画面で確認済み（IPC シミュレーション） |
| 選択後に正しいプロジェクトが読み込まれる | ゲートが消え、エディターへ遷移。タイトルは `简单 · Vela 文字盤エディター v0.3.0` / `FLUX · Vela 文字盤エディター v0.3.0` | 実画面で確認済み（IPC シミュレーション） |
| ja / zh UI と共存 | 読み込み後のトップバー・サイドバー・インスペクターが ja / zh で表示 | 実画面で確認済み |
| パス・ファイル名が変わらない | `C:\__vela_samples__\FLUX\resource.bin` などのパス、`_lua/...` のファイル名が言語切替で不変 | 実画面で確認済み（IPC シミュレーション） |
| 言語切替で選択結果が変化しない | `themes` / `layouts` / `resources` / `assets` / `pkgName` / `device` / レイアウト ID が ja ↔ zh で不変 | 実画面で確認済み |

### 5-3. 読み込み後のデータ整合性

- Simple: `themes=1`、`layouts=8`、`resources=41`、`assets=79`、`watchfaceId=754125972368`、`contentRevision=2`。
- FLUX: `themes=1`、`layouts=1`、`resources=31`、`assets=31`、`watchfaceId=000000000000`、`contentRevision=2`、診断 0。
- 言語切替（ja → zh → ja）で上記の件数・ID・アセット名は変化しなかった。
- 実ディスクへの書き込みは 0 件（仮想 Tauri ファイルシステムの書き込み記録が空）。

## 6. BoundaryDialog の通常 UI 導線の調査結果

### 6-1. 表示条件

`src/app/App.tsx` の `acceptImport()`:

```ts
if (result.blocked || !result.project) {
  if (result.project) disposeProjectAssets(result.project);
  if (projectDirectory || isVirtualProject) setBoundaryResult({ ...result, project: null });
  else setDirectoryDiagnostics(result.diagnostics);
  return false;
}
```

- `BoundaryDialog` が表示されるのは、**blocked / project なし**かつ **`projectDirectory` が非 null、または仮想プロジェクト中**の場合のみ。
- それ以外は `directoryDiagnostics`（ゲート上の診断）へ流れる。

### 6-2. 呼び出し元

| 呼び出し元 | トリガー | プロジェクト表示中の到達可否 |
|---|---|---|
| `chooseProjectDirectory` | ゲートの「プロジェクトを開く」 | 不可（ゲートはプロジェクト表示中に描画されない） |
| `openRecentProject` | ゲートの最近のプロジェクト | 不可（同上） |
| `handleFallbackFolderSelected` | ゲートの隠し `<input webkitdirectory>` | 不可（同上） |
| `createNewProjectInDirectory` | 新規プロジェクト作成 | blocked にならない（成功結果のみ） |

- `ProjectDirectoryGate` は `if (!hasActiveProject)` の分岐内でのみ描画される。
- プロジェクトを開くとゲートが消え、`chooseProjectDirectory` / `openRecentProject` を呼ぶ UI が無くなる。
- プロジェクトを閉じると `setProjectDirectory(null)` と `setBoundaryResult(null)` が実行される。
- グローバルなフォルダードロップや「別フォルダーを開く」ボタンは現行 UI に存在しない。
- サイドバーのドラッグ＆ドロップは `resources` 内のアセット移動用であり、プロジェクトディレクトリの再読み込みではない。

### 6-3. 結論

- **通常のユーザー操作では BoundaryDialog に到達できない。** これは i18n の回帰ではなく、現行 UI の導線設計によるもの。
- 3G-D で実施した「実 `ParseResult` を実ブラウザーへ直接マウントして表示・言語切替・閉じる操作を確認した結果」は有効な確認結果として維持する。
- ただし「通常 UI 経由での表示」は**UI 導線上の理由で未確認**であり、直接マウントの結果とは区別する。
- 指示に従い、検証のための新しいボタン・操作経路の追加は行っていない。

## 7. 日本語・簡体字中国語の表示確認

### 7-1. 主要文字列

| 対象 | ja-JP | zh-CN |
|---|---|---|
| デプロイ見出し | `文字盤をデプロイ` | `部署表盘` |
| 表盤名 / ID | `文字盤名` / `文字盤 ID（インストールディレクトリ識別子）` | `表盘名称` / `表盘 ID（安装目录标识）` |
| ADB 未準備 | `ADB 未準備: ...` | `ADB 未就绪: ...` |
| ADB 準備完了 | `ADB 環境準備完了: ...` | `ADB 环境就绪: ...` |
| 端末なし | `（実行中のスマートウォッチシミュレーターが検出されません）` | `(未检测到正在运行的手表模拟器)` |
| デプロイ開始 | `シミュレーターへの文字盤デプロイを開始: 文字盤 ID【...】...` | `>>> 开始部署表盘到模拟器: 表盘ID【...】...` |
| 失敗状態 | `デプロイ失敗: {reason}` | `部署失败: {reason}` |
| 成功状態 | `デプロイ成功！シミュレーターは自動再起動して反映されます。` | `部署成功！模拟器已自动重启生效。` |
| コンソール見出し | `デプロイコンソール` | `部署控制台` |
| フッター失敗 | `デプロイ失敗、コンソールログを確認してください` | `部署失败，请查看控制台日志` |

### 7-2. 表示中の言語切替

- デプロイ失敗状態で ja → zh → ja を切り替え、状態プレフィックスとフロントエンド生成ログが追従することを確認した。
- デプロイ成功状態でも ja → zh の切替を確認した。
- Rust 由来のバックエンドログ（中国語）は、言語切替後もそのまま表示される（内部ログとして意図的に翻訳しない）。
- 動的なパス・端末 ID・バイト数・エラー詳細は言語切替で変化しない。

### 7-3. 入力状態・選択状態・内部 ID

- FLUX のレイアウトを選択し、インスペクターの X 座標を `0` → `17` に編集した。
- ja → zh → ja の切替後も:
  - 入力値 `17` が維持される
  - 選択 `{ kind: "layout", themeId: "theme-5u", layoutId: "layout-5v" }` が維持される
  - レイアウト ID・リソース参照 `@main.lua` が変化しない
  - `contentRevision` が 3 のまま
- 言語切替は表示文言のみを変更し、プロジェクトデータ・内部 ID・選択状態には影響しない。

## 8. 発見した不具合と修正内容

### 8-1. 発見した不具合

**DeviceDeployDialog のデプロイ状態メッセージとフロントエンド生成ログが、表示中の言語切替に追従しない。**

- 発生条件: Tauri 環境（または Tauri IPC をシミュレートした環境）で、`resource.bin` が存在し、端末が接続された状態でデプロイを実行する。
- 再現手順:
  1. FLUX を開き、`resource.bin` を配置する。
  2. 「シミュレーターへデプロイ」を開く。
  3. デプロイを実行し、失敗または成功の状態にする。
  4. 言語を ja-JP → zh-CN に切り替える。
- 修正前の挙動:
  - 見出し・ボタン・ラベルは zh に変わる。
  - しかし状態メッセージは `デプロイ失敗: ...` のまま、コンソールログも `シミュレーターへの文字盤デプロイを開始...` / `物理ファイルを読み取りました...` のまま日本語で残る。
- 原因:
  - `statusMessage` と `logs` に、イベント発生時点の `t(...)` の結果（翻訳済み文字列）を保存していた。
  - 言語変更時は静的ラベルだけが再レンダリングされ、保存済み文字列は再翻訳されなかった。

### 8-2. 修正内容

- `src/app/components/dialogs/DeviceDeployDialog.tsx`
  - 状態メッセージを `{ key, params }` 形式で保持し、レンダリング時に `t(key, params)` で翻訳するよう変更。
  - フロントエンド生成ログを `{ key, params } | { text }` 形式に変更。
    - `deploy.start` / `deploy.readPhysical` / `deploy.loadBinary` / `deploy.targetEmulator` / `deploy.installPath` / `deploy.deployExceptionLog` はキー + パラメーターで保持。
    - Rust バックエンドから返るログは `{ text }` としてそのまま保持（内部ログは翻訳しない）。
  - 成功・失敗・例外の状態メッセージもキー化。
- `src/app/core/adb.ts`
  - `invoke` 例外時のログを、事前翻訳した文字列ではなく `❌ ${errMsg}` の生データとして返すよう変更。
  - エラー詳細は `error` にそのまま保持し、状態メッセージの `reason` として表示する。
- 新しい翻訳キーや独自の翻訳方式は追加していない。既存の `t` / `TranslationKey` / 辞書をそのまま使用している。
- Rust 側のインターフェース（`AdbDeployResult.logs: string[]`）は変更していない。

### 8-3. 回帰テスト

- 新規: `src/app/components/dialogs/DeviceDeployDialog.i18n.test.ts`
  - Tauri 環境をモックし、デプロイ失敗を発生させる。
  - ja-JP で状態・フロントエンドログが日本語であること。
  - zh-CN へ切り替えると状態・フロントエンドログが中国語になり、Rust 由来の生ログ・エラー詳細は保持されること。
  - 選択端末・pkg ID・オプションが `deployWatchfaceToDevice` に正しく渡ること。
- 既存テストへの影響なし。

## 9. テスト結果

今回は本番コードを変更したため、3G-C / 3G-D とは別に今回改めて実行した。

| 項目 | コマンド | 結果 |
|---|---|---|
| 型検査 | `npm run typecheck`（`src`） | **成功（exit 0）** |
| 新規テスト | `npx vitest run app/components/dialogs/DeviceDeployDialog.i18n.test.ts` | **2 テスト成功** |
| 全テスト | `npm test`（Vitest） | **33 ファイル / 231 テスト 成功**（22.43 秒） |
| 本番ビルド | `npm run build`（`tsc -b && vite build`） | **成功**（1929 modules、chunk サイズ警告のみ） |
| 空白エラー | `git diff --check` | **exit 0**（LF→CRLF 警告のみ、whitespace error なし） |

- 全テストは 3G-D 時点の 32 ファイル / 229 テストから、今回追加した 1 ファイル / 2 テスト分増加。
- ビルド成果物は `src/dist` に生成されるが、`examples/` や既存の未コミットファイルは変更していない。
- テスト実行前後で、意図しないファイル変更が無いことを `git status --porcelain` で確認した。

## 10. 環境上の制約

| # | 制約 | 影響 |
|---:|---|---|
| 1 | `rustc` / `cargo` / `rustup` が未インストール | Tauri アプリのビルド・起動ができない |
| 2 | `src-tauri/target` が無く、既存の Tauri 実行ファイルも無い | デスクトップ版としての動作確認ができない |
| 3 | Rust ツールチェーンの新規インストールは指示により禁止 | 環境を整備しての再検証は未実施 |
| 4 | ADB に接続された実機・エミュレーターが 0 台 | 実機検出・実デプロイの成功を確認できない |
| 5 | 実機への書き込みは安全上実施しない | `adb push` / `reboot` の実動作は未確認 |
| 6 | OS ネイティブのフォルダー選択ダイアログは自動操作できない | `rfd` ダイアログの表示・OS 言語・実際の選択操作は未確認 |
| 7 | 現行 UI に「プロジェクト表示中に別フォルダーを開く」導線が無い | BoundaryDialog の通常 UI 経由の表示は未確認 |
| 8 | Rust 側 ADB ログは中国語固定 | 日本語 UI ではコンソールログに中国語が混在し得る（内部ログとして許容） |

## 11. 第4部の最終的な未確認事項

### 11-1. 4 区分の整理

| 区分 | 内容 |
|---|---|
| **実画面で確認済み** | ・Tauri 分岐の `DeviceDeployDialog`（ADB 未準備 / 準備済み・端末なし / 端末接続 / デプロイ失敗 / デプロイ成功 / 表示中の言語切替）<br>・Tauri 分岐のフォルダー選択（キャンセル / Simple / FLUX / 実バイト読み込み / 言語切替後の ID 不変）<br>・入力値・選択・内部 ID の維持<br>・修正後の状態・ログ再翻訳 |
| **自動テストで確認済み** | ・`DeviceDeployDialog.i18n.test.ts` の 2 テスト<br>・既存の i18n / dialog / editor テスト 231 件<br>・typecheck / build / `git diff --check` |
| **コード上のみ確認** | ・`src-tauri/src/adb.rs` の `adb version` / `adb devices` / `adb push` / `adb shell` 実装<br>・`src-tauri/src/lib.rs` の `pick_project_directory`（`rfd::AsyncFileDialog`）<br>・Tauri バックエンドが返す中国語ログ・エラーの分類<br>・BoundaryDialog の表示条件と呼び出し元 |
| **環境・UI 導線上の理由で未確認** | ・Tauri デスクトップアプリとしての起動<br>・実際の OS ネイティブフォルダー選択ダイアログの表示・操作・キャンセル<br>・実際の ADB 環境検出 / 実機検出 / 実デプロイ成功・失敗<br>・BoundaryDialog の通常 UI 経由での表示 |

### 11-2. 第4部の状態

- 3G-C の完了判定、および 3G-D の完了判定は維持する。
- 3G-E では、Tauri 固有 ADB 経路のフロントエンド動作を Tauri IPC シミュレーションで確認し、OS ネイティブフォルダー選択の Tauri 分岐を実サンプルデータで確認した。
- BoundaryDialog の通常 UI 導線は現行 UI に存在しないことをコードと画面の両面から確認した。直接マウントによる 3G-D の結果は有効なまま維持する。
- **Tauri 実行ファイルの起動、実際の OS ダイアログ、実機 ADB デプロイは環境上未確認**であり、成功扱いにはしていない。
- 発見した i18n 不具合（デプロイ状態・ログが言語切替に追従しない）は修正し、回帰テストを追加した。
- **コミット / プッシュ / PR は未実施。既存の未コミット変更・監査レポート・テストは保持している。**

**第4部 3G-E: 完了（環境上未確認項目を明記）**
