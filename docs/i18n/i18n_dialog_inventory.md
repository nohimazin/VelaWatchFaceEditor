# VelaWatchFaceEditor Dialog 翻訳インベントリ — 第4部修正 3A/6

調査日: 2026-11-29  
ブランチ: `main`  
HEAD: `747e37e5a3522aeda64f8dd64cef5b24d5b85591`

> 本ファイルは調査成果物です。調査開始時点で既存の未コミット変更がありました。これらを保持し、ソース・辞書・テストは変更していません。

## 1. DialogManager API仕様

対象: `src/app/core/dialog.ts`

| API | 引数 | 戻り値 | 動作 |
|---|---|---|---|
| `confirm(options)` | `ConfirmDialogOptions \| string`。オプションの場合 `message` 必須、`title/titleKey/messageKey/titleParams/messageParams/confirmText/cancelText/danger` 任意 | `Promise<boolean>`。確定 `true`、キャンセル・Escape・閉じる `false` | inline文字列は `{ message }` に正規化し、状態に設定後、listenerへ同期通知 |
| `prompt(options)` | `PromptDialogOptions \| string`。`title/titleKey/message/messageKey/titleParams/messageParams/defaultValue/placeholder/confirmText/cancelText/validate` 任意 | `Promise<string \| null>`。送信値、キャンセル等は `null` | 文字列入力を表示。`validate(value)` が非空文字列を返すと閉じずにエラー表示 |
| `alert(options)` | `AlertDialogOptions \| string`。`message` 必須、`title/titleKey/messageKey/titleParams/messageParams/type/confirmText` 任意 | `Promise<void>`。閉じるとresolve | alertを状態に設定後、listenerへ同期通知 |

`title` / `message` はフォールバック文字列です。`titleKey` / `messageKey` がある場合、表示ホストは現在の辞書から解決し、`titleParams` / `messageParams` を補間します。ボタン専用のキー指定APIはありません。`confirmText` / `cancelText` は生文字列で上書きし、未指定ならホストの共通キーを使います。各APIに文字列の簡易形式がありますが、タイトルは指定できません。

状態はモジュール内の `currentDialogState` 1件で保持され、`subscribe` / `getState` でホストと接続されます。ダイアログをキューイングする仕組みはありません。別の呼び出しが表示中の状態を置き換える場合、先行Promiseのresolverも状態から失われる実装です。

## 2. ModalDialogHost の表示構造

対象: `src/app/components/ModalDialogHost.tsx`

| UI要素 | 描画・値 |
|---|---|
| タイトル | `h3`。`titleKey` があれば `translateOr`、なければ `title`、さらに未指定なら `dialog.confirmTitle/promptTitle/alertTitle` |
| メッセージ | `p.app-dialog-message`。`messageKey` があれば `translateOr`、なければ原文 `message` |
| Confirmボタン | `confirmText` または `dialog.confirm` |
| Cancelボタン | confirm/promptで `cancelText` または `dialog.cancel` |
| Alertボタン | `confirmText` または `dialog.gotIt` |
| 入力欄 | promptだけ。`placeholder` 生文字列、未指定なら空。`defaultValue` を初期値として表示 |
| 入力エラー | `validate` が返す文字列をそのまま表示。翻訳キー・補間の仕組みなし |
| 閉じるボタン | `dialog.close`。Escapeもconfirm/prompt/alertごとのキャンセル値でresolve |

ホストは `dialogManager.subscribe()` で状態を受け、`useTranslation()` で `language` を購読します。言語変更時にはコンポーネントが再描画され、キー指定されたタイトル・本文・共通ボタンは切り替わります。現状の呼び出し元は `titleKey/messageKey` を指定していないため、固定タイトル・本文と個別ボタン文字列は切り替わりません。既定ボタンは切り替わります。

ホストは `App.tsx` のアプリ表示分岐に2箇所置かれます（628、861行）。通常は対応するアプリ分岐側のホストが状態を描画します。

## 3. confirm 呼び出し一覧（14件）

全件 `titleKey/messageKey` 未指定。表中のタイトル・本文・ボタン文字列は現行の中国語フォールバックです。

| ファイル:行 | title | message | 動的値 | キー案 |
|---|---|---|---|---|
| `App.tsx:253` | 新建项目确认 | 目录 "{displayTarget}" 不是可读取的完整项目（需要 description.xml、resources/manifest.xml，且内容可解析）。是否在此创建新项目？ | `displayTarget` path | 既存 `file.newProjectConfirmTitle` / `file.newProjectConfirmMessage`（`{path}`）、既存 `file.createNewProject` |
| `App.tsx:453` | 未保存提示 | 当前项目有未保存的修改，关闭后这些更改将会丢失。确定要关闭项目吗？ | — | `dialog.unsavedTitle` / `dialog.unsavedMessage` はコードエディター用で意味が違う。`dialog.closeProjectUnsavedTitle/Message` を新設 |
| `App.tsx:506` | 缺少表盘预览图 | 主题「{themeNames}」缺少预览图。是否自动生成并保存？ | `themeNames`（テーマ名一覧） | `dialog.missingThemePreviewTitle/Message`、`{themes}`。buttons `file.generatePreview` 相当があれば再利用候補、要確認 |
| `CanvasStage.tsx:481` | 删除主题 | 确定要删除主题“{themeName}”吗？此操作无法撤销。 | `targetTheme.attrs.name || targetTheme.id` | `dialog.deleteThemeTitle/Message`、`{name}`。ボタンは `common.delete` |
| `AssetInspector.tsx:431` | 永久删除文件 | 确定永久删除 resources/{assetPath}？此操作无法恢复。已引用该文件的资源可能会受到影响。 | `assetPath` | `dialog.permanentlyDeleteFileTitle/Message`、`{path}`。ボタンは専用文言 `dialog.permanentlyDelete` |
| `Inspector.tsx:1377` | 删除主题 | 确定要删除主题 "{themeName}" 吗？此操作不可撤销。 | テーマ名または「未命名主题」 | 上記 `dialog.deleteThemeTitle/Message`、`{name}`。確認ボタンは `common.delete` 等 |
| `Inspector.tsx:1422` | 删除布局元素 | 确定要删除布局元素 "{ref}" 吗？ | `layout.attrs.ref` | `dialog.deleteLayoutTitle/Message`、`{ref}`。ボタン `dialog.deleteLayout` |
| `Inspector.tsx:1458` | 属性调整确认 | 切换文本布局会清除当前布局不适用的属性，是否继续？ | — | `dialog.switchTextLayoutTitle/Message`、ボタン `dialog.continue` |
| `Inspector.tsx:1469` | 切换槽位类型 | 切换槽位类型会清除当前 Widget 选项，是否继续？ | — | `dialog.switchSlotTypeTitle/Message`、ボタン `dialog.clearAndSwitch` |
| `Inspector.tsx:1481` | 应用参数清除确认 | 新的应用类型不使用参数文件，是否清除 args？ | — | `dialog.clearArgsTitle/Message`、ボタン `dialog.clearArgs` |
| `Inspector.tsx:1492` | 关闭自动布局 | 关闭自动布局会清除其对齐与间距属性，是否继续？ | — | `dialog.disableAutoLayoutTitle/Message`、ボタン `dialog.clearAndDisable` |
| `Inspector.tsx:1549` | 删除资源 | 确定要删除资源 "{name}" 吗？引用该资源的布局可能会受到影响。 | resource `name` | `dialog.deleteResourceTitle/Message`、`{name}`。ボタン `common.delete` |
| `Sidebar.tsx:1143` | 删除文件夹 | 确定删除 resources/{path}？其中包含 {fileCount} 个文件、{folderCount} 个子文件夹。 | folder `path`, `fileCount`, `folderCount` | `dialog.deleteFolderTitle/Message`、三参数。確認ボタン `dialog.deleteFolder` |
| `Sidebar.tsx:1230` | 永久删除文件 | 确定永久删除 resources/{path}？此操作无法恢复。引用该文件的资源会变为无效。 | file `path` | `dialog.permanentlyDeleteFileTitle/Message`、`{path}`。専用ボタンキー |

## 4. prompt 呼び出し一覧（3件）

| ファイル:行 | title | message | 初期値・placeholder | 動的値 / 翻訳キー案 |
|---|---|---|---|---|
| `Sidebar.tsx:988` | 新建文件夹 | 在 resources/{parentFolder}/ 下新建文件夹（ルート直下では `resources/`） | 初期値 `新建文件夹`、placeholderなし | `parentFolder`。`dialog.createFolderTitle/Message`、`{parent}`、初期値 `dialog.newFolderDefault` |
| `Sidebar.tsx:1051` | 重命名文件夹 | 重命名 resources/{path} | 初期値 currentName、placeholderなし | `path` は既存ファイルパスで補間。`dialog.renameFolderTitle/Message`、`{path}` |
| `Sidebar.tsx:1181` | 重命名文件 | 重命名 resources/{path} | 初期値 currentName、placeholderなし | `path`。`dialog.renameFileTitle/Message`、`{path}` |

promptのvalidatorも全て翻訳対象です。フォルダー名・ファイル名の空欄、禁止文字、`.` / `..`、予約済みフォルダー名、既存パスの各メッセージがあります。既存パスの文言には `{path}` が必要です。ユーザー入力そのものは翻訳せず、初期値・補間値にします。現在は `validationError` が原文表示されます。

## 5. alert 呼び出し一覧（38件）

全件 `titleKey/messageKey` 未指定。変数・例外文は実行時に内容が変わるため、固定文として翻訳できる部分とフォールバックで保持する詳細を分ける必要があります。

| ファイル:行 | title | message fallback / 動的値 | キー案 |
|---|---|---|---|
| `App.tsx:479` | 内存项目提示 | Safari/Firefox仮想メモリ説明と「打包」案内 | 専用 `dialog.virtualMemoryHintTitle/Message` |
| `App.tsx:539` | 保存失败 | `error.message`、非Error時「保存项目时发生未知错误」 | `dialog.saveFailedTitle/Message`、`{detail}`。非Error用フォールバックも維持 |
| `CanvasStage.tsx:462` | 生成预览图失败 | `error.message`、非Error時「生成预览图时发生错误」 | `dialog.previewGenerationFailedTitle/Message`、`{detail}` |
| `CanvasStage.tsx:474` | 无法删除主题 | 表盘工程至少需要保留一个主题。 | `dialog.cannotDeleteLastThemeTitle/Message` |
| `AssetInspector.tsx:400` | 转换失败 | `msg`（変換失敗詳細） | `dialog.conversionFailedTitle/Message`、`{detail}` |
| `AssetInspector.tsx:444` | 永久删除文件失败 | `error.message`、非Error時「永久删除文件失败」 | `dialog.permanentlyDeleteFileFailedTitle/Message`、`{detail}` |
| `CodeEditorDialog.tsx:112` | 保存失败 | `error.message`、非Error時「无法保存内容，请检查语法」 | `dialog.saveContentFailedTitle/Message`、`{detail}` |
| `Sidebar.tsx:924` | 导入资源失败 | `error.message`、非Error時「导入资源失败」 | `dialog.importResourceFailedTitle/Message`、`{detail}` |
| `Sidebar.tsx:1017` | 新建文件夹失败 | `error.message`、非Error時「新建文件夹失败」 | `dialog.createFolderFailedTitle/Message`、`{detail}` |
| `Sidebar.tsx:1026` | 创建失败 | `resources/{path} 已存在` | `dialog.createFolderFailedTitle/Message`、`{path}` |
| `Sidebar.tsx:1046` | 禁止重命名 | `resources/{path} 为系统保留文件夹，不可修改名称` | `dialog.renameReservedFolderTitle/Message`、`{path}` |
| `Sidebar.tsx:1075` | 重命名失败 | `resources/{targetPath} 已存在，未重命名文件夹` | `dialog.renameFolderFailedTitle/Message`、`{path}` |
| `Sidebar.tsx:1083` | 重命名失败 | `resources/{path} 不存在，请等待资源管理同步后重试` | 同上、`{path}` |
| `Sidebar.tsx:1093` | 重命名失败 | `resources/{targetPath} 已存在，未重命名文件夹` | 同上、`{path}` |
| `Sidebar.tsx:1103` | 状态同步提示 | フォルダーはディスク上で改名済みだが編集状態が未同期。リソース管理の自動更新を待つ案内 | `dialog.folderRenameSyncWarningTitle/Message` |
| `Sidebar.tsx:1126` | 重命名文件夹失败 | `error.message`、非Error時「重命名文件夹失败」 | `dialog.renameFolderFailedTitle/Message`、`{detail}` |
| `Sidebar.tsx:1138` | 禁止删除 | `resources/{path} 为系统保留文件夹，不可删除` | `dialog.deleteReservedFolderTitle/Message`、`{path}` |
| `Sidebar.tsx:1156` | 删除文件夹失败 | `error.message`、非Error時「删除文件夹失败」 | `dialog.deleteFolderFailedTitle/Message`、`{detail}` |
| `Sidebar.tsx:1202` | 重命名失败 | `resources/{targetPath} 已存在` | `dialog.renameFileFailedTitle/Message`、`{path}` |
| `Sidebar.tsx:1206` | 重命名失败 | `resources/{path} 不存在，请等待资源管理同步后重试` | 同上、`{path}` |
| `Sidebar.tsx:1212` | 重命名失败 | `resources/{targetPath} 已存在` | 同上、`{path}` |
| `Sidebar.tsx:1217` | 状态同步提示 | ファイルはディスク上で改名済みだが編集状態が未同期。リソース管理の自動更新を待つ案内 | `dialog.fileRenameSyncWarningTitle/Message` |
| `Sidebar.tsx:1223` | 重命名文件失败 | `error.message`、非Error時「重命名文件失败」 | `dialog.renameFileFailedTitle/Message`、`{detail}` |
| `Sidebar.tsx:1243` | 状态同步提示 | ファイルはディスク上で削除済みだが編集状態が未同期。リソース管理の自動更新を待つ案内 | `dialog.fileDeleteSyncWarningTitle/Message` |
| `Sidebar.tsx:1249` | 永久删除文件失败 | `error.message`、非Error時「永久删除文件失败」 | `dialog.permanentlyDeleteFileFailedTitle/Message`、`{detail}` |
| `Sidebar.tsx:1307` | 移动文件冲突 | `resources/{result.path} 已存在，未移动文件` | `dialog.moveFileConflictTitle/Message`、`{path}` |
| `Sidebar.tsx:1315` | 移动文件失败 | `resources/{result.path} 不存在，请重新打开项目` | `dialog.moveFileFailedTitle/Message`、`{path}` |
| `Sidebar.tsx:1328` | 移动文件冲突 | `resources/{targetPath} 已存在，未移动文件` | `dialog.moveFileConflictTitle/Message`、`{path}` |
| `Sidebar.tsx:1339` | 状态同步提示 | ファイルはディスク上で移動済みだが編集状態が未同期。プロジェクト再度開く案内 | `dialog.fileMoveSyncWarningTitle/Message` |
| `Sidebar.tsx:1353` | 移动文件失败 | `error.message`、非Error時「移动文件失败」 | `dialog.moveFileFailedTitle/Message`、`{detail}` |
| `Sidebar.tsx:1366` | 无效操作 | `resources/{sourcePath} 为系统保留文件夹，不可移动` | `dialog.moveReservedFolderTitle/Message`、`{path}` |
| `Sidebar.tsx:1379` | 移动文件夹冲突 | `resources/{targetFolder}/{folderName} 已存在，未移动文件夹` | `dialog.moveFolderConflictTitle/Message`、`{path}` |
| `Sidebar.tsx:1387` | 无效操作 | 不能把文件夹移动到自身或其子目录中 | `dialog.moveFolderIntoSelfTitle/Message` |
| `Sidebar.tsx:1395` | 移动文件夹失败 | `resources/{sourcePath} 不存在，请重新打开项目` | `dialog.moveFolderFailedTitle/Message`、`{path}` |
| `Sidebar.tsx:1407` | 无效操作 | 不能把文件夹移动到自身或其子目录中 | 复用上述 `dialog.moveFolderIntoSelfTitle/Message` |
| `Sidebar.tsx:1415` | 移动文件夹冲突 | `resources/{targetPath} 已存在，未移动文件夹` | `dialog.moveFolderConflictTitle/Message`、`{path}` |
| `Sidebar.tsx:1425` | 状态同步提示 | フォルダーはディスク上で移動済みだが編集状態が未同期。プロジェクト再度開く案内 | `dialog.folderMoveSyncWarningTitle/Message` |
| `Sidebar.tsx:1449` | 移动文件夹失败 | `error.message`、非Error時「移动文件夹失败」 | `dialog.moveFolderFailedTitle/Message`、`{detail}` |

## 6. ブラウザー標準Dialog

リポジトリ全体（`src` 内のTS/TSX/JSを含む通常検索）で `window.confirm`, `window.prompt`, `window.alert` は **0件**。ブラウザー標準Dialogの移行作業はありません。`dialogManager` のメソッド宣言自体は呼び出しカウントから除外しています。

## 7. 翻訳キー対応表・既存キー

| 用途 | 既存キー | 結果 / 追加候補 |
|---|---|---|
| Dialog既定タイトル | `dialog.confirmTitle`, `dialog.promptTitle`, `dialog.alertTitle` | 再利用可 |
| Dialog既定操作 | `dialog.close`, `dialog.cancel`, `dialog.confirm`, `dialog.gotIt` | 再利用可。`common.cancel`, `common.delete` 等も既存 |
| 未保存コード編集 | `dialog.unsavedTitle/Message`, `dialog.keepEditing/discardAndClose/saveAndClose` | コードエディター内専用。プロジェクト閉じ確認とは意味が異なる |
| プロジェクト作成確認 | `file.newProjectConfirmTitle/Message`, `file.createNewProject` | `App.tsx:253` で再利用可。既存本文 `{path}` と displayTarget を対応させる |
| 他の全個別確認・入力・警告 | 該当する既存の同意味キーなし | 3〜5節の提案 `dialog.<operation>...` を追加候補とする。意味の違う操作は別キーにする |
| prompt検証 | 既存キー未確認 | `dialog.folderNameRequired`, `dialog.fileNameRequired`, `dialog.invalidNameCharacters`, `dialog.reservedFolderName`, `dialog.pathAlreadyExists` 等を追加候補にし、パスを `{path}` にする |

`dialogManager` の呼び出し55箇所すべてで、呼び出し元は `titleKey/messageKey` を渡していません。従って、呼び出し単位のキー対応漏れは **55箇所**。うち `App.tsx:253` は既存 `file.*` キーで対応可能です。共通ボタンの未指定分は既存キーが使用されます。一方、明示 `confirmText` / `cancelText`、promptの初期値・validationErrorは生文字列でありキー対応されていません。

## 8. 動的パラメータ

動的な表示値を含むDialog呼び出しは **41箇所**（下表のグループ別に数えた呼び出し数）。翻訳キーの補間値にする候補:

| 値 | 用途・主な出現箇所 |
|---|---|
| `displayTarget` / `path` / `assetPath` / `sourcePath` / `targetPath` / `targetFolder` / `result.path` | Project path、資産パス、競合・存在しないファイル/フォルダーの表示 |
| `themeNames` / `themeName` / `layout.attrs.ref` / resource `name` | 対象テーマ・レイアウト・リソースを確認メッセージに表示 |
| `fileCount` / `folderCount` | フォルダー削除前の内包数 |
| `parentFolder` | promptでフォルダー作成位置を表示 |
| `error.message` / `msg` | 変換、保存、インポート、改名・移動・削除、プレビュー生成などの失敗詳細 |
| promptの入力 `value`、現在ファイル/フォルダー名 | ユーザー入力・初期値。翻訳対象にせず値として保持 |

例外メッセージはOSやファイルシステム等の任意文字列です。固定文へ置換せず、翻訳できる見出しと `{detail}` を分け、原文をフォールバックとして保持する方式が適切です。動的値を含むDialogの正確な数は、テンプレート文字列・例外メッセージ・入力検証を含めて数え、定数本文のみの内容確認alertは除外しています。

## 9. 独自ダイアログ分類

| コンポーネント | 種類 | 方針 |
|---|---|---|
| `AddResourceDialog.tsx` | リソース種類選択UI | DialogManagerへ移行せず、画面コンポーネント内で表示文言を翻訳する |
| `AssetConflictDialog.tsx` | ファイル競合の選択UI（現存/取込、サイズ、日時） | UI状態が複数比較情報を伴うため独自画面を維持し、表示ラベルを翻訳する |
| `DeviceDeployDialog.tsx` | デバイス接続・転送フロー | 多段状態UIなので独自画面を維持し、表示文言を翻訳する |
| `CodeEditorDialog.tsx` | コード編集モーダル、未保存変更確認UI | 編集画面は維持。未保存確認は既存 `dialog.*` の同意味キーを再利用できるか呼び出し時に確認 |
| `FileOperationProgressDialog.tsx` | インポート/移動の進捗表示、操作中ブロック | 進捗UIのため維持して画面内文言を翻訳する |
| `BoundaryDialog.tsx` | 解析境界エラー表示 | 独自レイアウト維持。Diagnostic本文は翻訳関数を利用、固定説明・ボタン文言は別途キー化 |
| `ProjectDirectoryGate.tsx` | プロジェクト選択ゲートと最近使った一覧 | ページ相当の複合UI。DialogManagerへ移行せず、画面内文言を翻訳する |
| `BuildBinDialog.tsx` | BINビルド・書き込み・デプロイ進捗 | 複合フローUIとして維持し、各状態文言を翻訳する |

DialogManagerへ適するのは単発の確認・入力・警告です。複数選択肢、長い入力フォーム、比較、進捗、複数アクションを含む上記UIは専用コンポーネントを維持する方が状態・操作を表現できます。今回の対象で標準ブラウザーDialogはありません。

## 10. 次工程で変更が必要なファイル

### DialogManagerへキーを渡す単発Dialog

- `src/app/App.tsx`
- `src/app/components/CanvasStage.tsx`
- `src/app/components/AssetInspector.tsx`
- `src/app/components/Inspector.tsx`
- `src/app/components/Sidebar.tsx`
- `src/app/components/dialogs/CodeEditorDialog.tsx`

### キー定義と型

- `src/app/i18n/locales/ja-JP.ts`
- `src/app/i18n/locales/zh-CN.ts`
- `src/app/core/dialog.ts`（title/message keyは既存。ボタンラベルやprompt placeholder/validationErrorにキーを持たせる設計を採る場合のみ）

### 独自Dialogの固定文言を翻訳する場合

- `src/app/components/AddResourceDialog.tsx`
- `src/app/components/AssetConflictDialog.tsx`
- `src/app/components/dialogs/DeviceDeployDialog.tsx`
- `src/app/components/FileOperationProgressDialog.tsx`
- `src/app/components/dialogs/BoundaryDialog.tsx`
- `src/app/components/gates/ProjectDirectoryGate.tsx`
- `src/app/components/dialogs/BuildBinDialog.tsx`

今回は調査のみのため、これらのファイルは変更していません。

