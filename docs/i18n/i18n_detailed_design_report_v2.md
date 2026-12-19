# VelaWatchFaceEditor 日本語化指示書 2/6 — i18n詳細設計・実装方式の確定（修正版）

## 1. 目的

第1部の「日本語化調査レポート」に基づき、VelaWatchFaceEditorへ日本語・簡体字中国語の切替機能を導入するための具体的な実装設計を作成する。

今回の作業は「設計を確定する段階」にとどめ、GUI翻訳を適用して変更を加えるフェーズ（第3部以降）は実施しない。

後続の実装担当が迷わず実装できるよう、ディレクトリ構成、状態管理、翻訳辞書、メタデータとの接続方式、設定保存方法などを明確にする。

## 2. 前提条件

### 2.1 対応言語

| 言語コード | 表示名 |
|---|---|
| ja-JP | 日本語 |
| zh-CN | 簡体中文 |

### 2.2 最終的な動作要件

- 初回起動時はOS・ブラウザーの言語設定に従い優先順位で決定する（第5節で定義）。
- 日本語環境では日本語を初期選択する。
- ユーザーが選択した言語は保存する（IndexedDB）。
- 次回起動時は保存済みの言語を優先する。
- アプリ内でいつでも言語を切り替えられる。
- 言語変更後は画面全体に即時反映する。
- Web版・Tauri版の両方で動作する。
- 文字盤プロジェクトのデータや編集履歴に影響を与えない。

### 2.3 既存の翻訳機構との区別

- 既存の `translationText()` / `watchfaceDisplayName()` は `@Translation` リソース向けの文字盤内部用で維持する。
- 本設計はUI画面向けの直換翻訳（GUI向け）に限定する。

## 3. i18nのディレクトリ構成を確定する

### 3.1 採用構成

```
src/app/i18n/
├── index.ts                         # 翻訳辞書のロード・アクセス utilities
├── types.ts                         # 言語コード・翻訳キーの型定義
├── languageStore.ts                 # 言語状態管理（Zustand）。初期化・永続化・変更
├── useTranslation.ts                # Reactコンポーネント向けHook（外用 t関数を含めた統一仕様）
└── locales/
    ├── ja-JP.ts                     # 日本語翻訳辞書
    └── zh-CN.ts                     # 簡体字中国語翻訳辞書
```

### 3.2 各ファイルの責務

| ファイル | 責務 |
|---|---|
| `index.ts` | `initialized`済みの dictionaries を公開する。`g` / `dictionaries` / `get` などの呼び出し用メソッド。 |
| `types.ts` | `Language` / `TranslationKey` / `LocaleContextPayload` などの型。 |
| `languageStore.ts` | Zustandによる言語状態管理（初期化・永続化・言語変更・React購読）。 |
| `useTranslation.ts` | Reactコンポーネント向けHookの本体。State購読と`t`のエイリアス。「外用t関数」をhook内にラップしてAPIの統一を図る。 |
| `locales/ja-JP.ts` `locales/zh-CN.ts` | 各言語の `jaJP` / `zhCN` オブジェクト（只読）をエクスポートする。キー構造は第5節で定義。 |

※ `translator.ts`（他コミュニティのベストプラクティスに倣うReactコンポーネント向けの`t`ラッパー、`useTranslation`向けのフック）は今回導入不要とし、`useTranslation.ts`自体がそれを兼ねる形とする。

## 4. 翻訳APIの統一

### 4.1 共通API仕様

- **グローバル関数**: `t(key: TranslationKey, params?: LocaleContextPayload): string`
  - `key`：翻訳キー（ネームスペース・区切りで構成、例：`inspector.position.x`）
  - `params`：文字列への変数埋め込み（例：`{current, total}`）
  - 戻り値として返却される文字列は、定義済みまたはフォールバックの結果とする
- **実装位置**: `index.ts` 内に実装し、`locale`モジュールから再利用して `useTranslation.ts` でも参照する

### 4.2 React向けHookの仕様

- **Hook signature**: `useTranslation()` = `{ t, language, initialized }`
  - 返り値プロパティ:
    - `t`: `t(key, params?)` を呼び出せる翻訳関数
    - `language`: 現在の言語（`Language` 型）
    - `initialized`: 状態の初期化完了フラグ (`boolean`)

### 4.3 未定義キーとフォールバックの動作

- 動作仕択（実装時に決定し、ドキュメント化）:
  - `fixedText: ""` → 空文字を返却する
  - `fixedText: "[{key}]"` → メッセージに変数として `{key}` を組み込んだ文字列を返却する
  - `fixedText: unlocalized` → その場でキーのままを返却する（開発/デバック時のみで本番で未定義になることを避ける）

- デフォルト値:
  - 開発環境のみ、`console.warn("Missing translation key: {key}")` を記録する
  - 本番環境では `fixedText: "[{key}]"` とする

- 変数埋め込み（params）の型: 各パラメータ値は `string | number | boolean` として扱い、`String()` で統一して組み込む

## 5. 翻訳辞書の構造

### 5.1 キー構造（ネーミングルール）

名前空間例:

```typescript
common
menu
app
sidebar
canvas
inspector
resource
dataSource
metrics
dialog
file
build
deploy
diagnostics
validation
error
tooltip
settings
```

※ 各名前空間は画面・機能別に整理する。これ以外に適切なものがあれば追加する。

### 5.2 日本語辞書サンプル:

```typescript
export const jaJP = {
  common: {
    save: "保存",
    cancel: "キャンセル",
    delete: "削除",
    close: "关闭"
  },

  menu: {
    file: "文件",
    edit: "编辑",
    view: "视图",
    help: "帮助"
  },

  app: {
    newProject: "新建项目",
    saveProject: "保存项目",
    closeProject: "关闭项目",
    saveSuccess: "保存成功",
    saveFailed: "保存失败"
  },

  // サイドバー
  sidebar: {
    resources: "资源",
    layouts: "布局",
    themes: "主题",
    properties: "属性"
  },

  // キャンバスステージ
  canvas: {
    zoomIn: "放大",
    zoomOut: "缩小",
    resetView: "重置视图"
  },

  // インスペクタ
  inspector: {
    position: "位置",
    positionX: "X坐标",
    positionY: "Y坐标",
    size: "尺寸",
    alpha: "透明度",
    color: "颜色"
  },

  // リソース
  resource: {
    name: "资源名称",
    path: "资源路径",
    format: "像素格式",
    preview: "预览"
  },

  // データソース（言語切り替えによってラベルは決まる）
  dataSource: {
    timeHour: "时",
    healthStepCount: "步数",
    systemStatusBattery: "电量"
  },

  // ビルド・デプロイ
  build: {
    success: "编译成功",
    progress: "编译中... {current} / {total}",
    failed: "编译失败"
  },

  deploy: {
    export: "导出",
    preview: "预览",
    install: "安装"
  },

  // 診断・バリデーション・エラー
  diagnostics: {
    projectLoaded: "项目已加载",
    saveNeeded: "有未保存的修改",
    invalidProject: "无效的项目文件"
  },

  validation: {
    required: "必须填写",
    patternInvalid: "符合要求的格式",
    numberRange: "请输入有效的数字"
  },

  error: {
    readFileFailed: "无法打开文件",
    saveFailed: "保存失败",
    exportFailed: "导出失败"
  },

  // ツールチップ
  tooltip: {
    preview: "预览",
    hover: "悬停提示",
    drag: "拖拽"
  },

  // 設定
  settings: {
    language: "语言",
    theme: "主题"
  },

  // ダイアログ
  dialog: {
    confirmDeleteTitle: "确认删除",
    confirmDeleteMessage: "确定要删除吗？此操作无法撤销。",
    confirmCloseTitle: "确认关闭",
    confirmCloseMessage: "当前有未保存的修改，确定要关闭吗？"
  },

  // ファイル
  file: {
    notFound: "文件未找到",
    directoryNotFound: "目录未找到"
  }
} as const;
```

### 5.3 簡体字中国語辞書サンプル:

```typescript
export const zhCN = {
  common: {
    save: "保存",
    cancel: "取消",
    delete: "删除",
    close: "关闭"
  },

  menu: {
    file: "文件",
    edit: "编辑",
    view: "视图",
    help: "帮助"
  },

  app: {
    newProject: "新建项目",
    saveProject: "保存项目",
    closeProject: "关闭项目",
    saveSuccess: "保存成功",
    saveFailed: "保存失败"
  },

  // 侧边栏
  sidebar: {
    resources: "资源",
    layouts: "布局",
    themes: "主题",
    properties: "属性"
  },

  // 画布舞台
  canvas: {
    zoomIn: "放大",
    zoomOut: "缩小",
    resetView: "重置视图"
  },

  // 检查器
  inspector: {
    position: "位置",
    positionX: "X坐标",
    positionY: "Y坐标",
    size: "尺寸",
    alpha: "透明度",
    color: "颜色"
  },

  // 资源
  resource: {
    name: "资源名称",
    path: "资源路径",
    format: "像素格式",
    preview: "预览"
  },

  // 数据源
  dataSource: {
    timeHour: "时",
    healthStepCount: "步数",
    systemStatusBattery: "电量"
  },

  // 构建·部署
  build: {
    success: "编译成功",
    progress: "编译中... {current} / {total}",
    failed: "编译失败"
  },

  deploy: {
    export: "导出",
    preview: "预览",
    install: "安装"
  },

  // 诊断·验证·错误
  diagnostics: {
    projectLoaded: "项目已加载",
    saveNeeded: "有未保存的修改",
    invalidProject: "无效的项目文件"
  },

  validation: {
    required: "必须填写",
    patternInvalid: "符合要求的格式",
    numberRange: "请输入有效的数字"
  },

  error: {
    readFileFailed: "无法打开文件",
    saveFailed: "保存失败",
    exportFailed: "导出失败"
  },

  // 提示
  tooltip: {
    preview: "预览",
    hover: "悬停提示",
    drag: "拖拽"
  },

  // 设置
  settings: {
    language: "语言",
    theme: "主题"
  },

  // 对话框
  dialog: {
    confirmDeleteTitle: "确认删除",
    confirmDeleteMessage: "确定要删除吗？此操作无法撤销。",
    confirmCloseTitle: "确认关闭",
    confirmCloseMessage: "当前有未保存的修改，确定要关闭吗？"
  },

  // 文件
  file: {
    notFound: "文件未找到",
    directoryNotFound: "目录未找到"
  }
} as const;
```

## 6. Inspectorメタデータの翻訳方式

### 6.1 型定義の変更の必要性

- 既存の `manifestEditorSchema.ts` には `FieldDefinition` と `ResourceDefinition` などの型が存在する
- それぞれに `labelKey` / `helpKey` / `descriptionKey` を付与する場合、それらの型を拡張する必要がある
- したがって、「型変更不要」とした以前の記述は修正し、「型定義の拡張（labelKey/helpKey/descriptionKey 添加）を必要とする」旨を明記する

### 6.2 メタデータ翻訳の対象項目

Inspectorの翻訳対象とする項目を以下に列挙する：

- `FieldDefinition`: `label`（キー `labelKey`）、`help`（キー `helpKey`）
- `ResourceDefinition`: `label`（キー `labelKey`）、`description`（キー `descriptionKey`）、`group`（キー `groupKey`）

### 6.3 Inspect（領域）側の表示解決ロジック

- Inspector コンポーネント（`Inspector.tsx` など）では、`FieldDefinition` や `ResourceDefinition` の持つ `labelKey` / `helpKey` / `descriptionKey` をそのまま使用せず、読み取り用のプロパティ `label` / `help` / `description` を動的に解決する
- 解決ロジック例:

```typescript
const resolvedLabel = labelKey ? t(labelKey) : label || ""; // 既存labelを補完（移行中）
```

- 各UIコンポーネントは `useTranslation()` Hook を購読し、言語変更時に再レンダリングされる
- 動的に解決する際、未定義キー時のフォールバック（固定値 `"?"` エラー記号など）も定義する

### 6.4 移行期間の補完処理

- 既存の `label` テキストを `labelKey` として一時的に保存する
- 移行完了後、`label` プロパティから `labelKey` 設定へ移行する
- 既存 `.tom/.tom5g` 内のメタデータ保持文字列を変更しないこと（ただしメタデータ用 JSON/TS定義への label→labelKey 移行は可能）

## 7. データソースラベルの翻訳方式

### 7.1 既存参照箇所の洗い出し

- `src/app/components/MetricsDrawer.tsx`: 行61-64 で `DATA_SOURCE_LABELS` をオブジェクト化し、line 86 などで直接 label 画面出力に参照
- `src/app/components/Inspector.tsx`: （未見だが、データソースフィールドのラベルも同様に DATA_SOURCE_LABELS を参照すると考えられる）
- その他: `MetricsDrawer.tsx` 内の `DATA_SOURCE_CATEGORIES` の `name` フィールドや `cat.name` のフィルタ表示

### 7.2 採用移行方式

- 既存 `DATA_SOURCE_LABELS`（辞書型）を leech に残すと再利用が難しいため、そのままはできない場合もあるが:
  - 方案A: lexical なラベル文字列をそのまま `dataSource` 名前空間の翻訳辞書 `jaJP.dataSource` / `zhCN.dataSource` に複製する
  - 方案B: `DATA_SOURCE_LABELS` を不変キーとして残し、refocus フラグ（`DATA_SOURCE_LABELS_TIMESOURCE_I18N_FLAG` など）をここに付与して、翻訳辞書側で同名キーを参照し替える方式

- 今回の目標: 「すべてのデータソースラベルを jaJP/zhCN で翻訳する（メタチャンクをJSON化してlocaleとして配布する）」

- 具体実装の流れ（方向性）:
  1. `locales/ja-JP.ts` / `locales/zh-CN.ts` の `dataSource` 名前空間に `timeHour: "时"` などの定義を書く
  2. `MetricsDrawer` / `Inspector` などで、旧 DATA_SOURCE_LABELS の値を廃止し、`t('dataSource.timeHour')` 等の呼び出しに置き換える
  3. 未定義の場合を一律フォールバックする

### 7.3 テスト観点

- 既存参照箇所すべてを `t('dataSource.xxx')` の呼び出しに置き換えたか
- すべてのデータソースにおいて日本語と簡体字中国語のラベルが正しく表示されるか
- locale ファイル内に `dataSource` 名前空間が完全に揃っているか

## 8. 診断メッセージ、エラーメッセージの動的翻訳方式

### 8.1 対象箇所

以下のモジュールに含まれるユーザー向け表示メッセージ:

- `src/app/core/validation.ts`
- `src/app/core/projectIO.ts`
- `src/app/core/xml.ts`
- `src/app/editor/projectSave.ts`
- `src/app/editor/resourceReferences.ts`
- `src/app/components/MetricsDrawer.tsx` 内のヒント
- その他ダイアログ/メッセージ表示箇所

### 8.2 採用方式：保持 + 動的解決方式

- 既に存在する `Diagnostic` / エラーメッセージ文字列（UI表示用）をできるだけそのまま維持し、`getMessage()` 側で `t()` 経由でラップして動的に解決する
- 新たに翻訳キーを持たせる方法:
  - 方案A: 既存メッセージをそのままUI表示し、古い warn あるいは別のロガーで翻訳辞書の未定義を記録する（マイグレーション中のみ）
  - 方案B: `Diagnostic.message` の代わりに `Diagnostic.messageKey` を持たせる方式（message string と messageKey のアダプターを作る）

- 今回の設計: 方案Bを基本としつつ、既存メッセージ文字列を `LegacyTranslationFallback` として扱う
  - `Diagnostic` 型拡張（例）：`messageKey?: TranslationKey` を追加する
  - 表示コンポーネント（Inspector など）での Formatter で `t(key ?? message)` のように拾う
- エラーコード自体（`Diagnostic.code`）や内部処理文字列は変更しない

### 8.3 ダイアログコンポーネント

- 既存 `src/app/core/dialog.ts` の `dialog.showConfirm` / `dialog.showPrompt` / `dialog.showAlert` などの戻り値のメッセージ文字列が UI 表示用である場合、結果としてそのメソッド呼び出し元に透けて表示されるものは動的翻訳になり得る
- DialogManager 自体はそれを安全にラップし、`showConfirm` 呼び出し元に `messageKey` を渡せるようにしておく

### 8.4 メッセージ例

既存:

```typescript
// validation.ts
const error: Diagnostic = {
  id: createId("diagnostic"),
  severity: "error",
  code: "REQUIRED_FIELD",
  message: "此字段为必填项",
  location: "resource.x"
};
```

改造案（例）:

```typescript
const error: Diagnostic = {
  id: createId("diagnostic"),
  severity: "error",
  code: "REQUIRED_FIELD",
  message: "", // message は空にして、messageKey に依存する
  messageKey: "validation.required", // 翻訳キー
  location: "resource.x"
};
```

- UIコンポーネント側:

```typescript
const displayMessage = diagnostic.messageKey
  ? t(diagnostic.messageKey)
  : diagnostic.message || "未知错误";
```

## 9. 言語状態・保存処理の詳細設計

### 9.1 型定義

```typescript
// types.ts
export type Language = "ja-JP" | "zh-CN";

export type LocaleKey = Extract<Language, `"${string}"-JP` | `"${string}"-CN`>;

/** 外部に渡される context payload：t 関数での変数置換用 */
export type LocaleContextPayload = Record<string, string | number | boolean>;
```

### 9.2 インデックスDB（IndexedDB）への保存・復旧要件

- **保存**: `key = "ui-language"`, `value = Language` string
- **復旧**: DB上の保存値が存在し、`Language` との互換性がある場合、優先して使用する

### 9.3 初期化ロジック（優先順位とフールバック）

優先順位:

1. IndexedDB から復旧した `ui-language` (Language 型)
2. `navigator.languages` の先頭要素のマッチ:
   - 先頭言語が `["ja-JP", "ja", "zh-CN", "zh"...]` 形式の場合、それを検出し対応する `Language` を割り当てる
   - 配列の先頭に一致する言語がなければ、2番目以降、`language.split('-')[0]` による基部マッチを試みる
   - 全ての検証後、該当が見つからない場合は底部フォールバック（下記）を採用する
3. フォールバック言語: `zh-CN`（直近の既定値）

**注意**: 開発・テスト環境での挙動については明記する。

### 9.4 不正な値（invalid value）のハンドリング

- DBから復旧された `ui-language` が存在しても、`Language` 互換でない場合:
  - ロギング（例：`console.warn("Invalid language preference found, reverting to zh-CN")`）
  - アプリの内部状態を `zh-CN` でリセットする
  - UI上での設定として「言語選択」UIに反映できないよう設定を破棄する

### 9.5 言語変更時のフローと IndexedDBの保存

フロー（ユーザー操作からの言語変更時）:

```typescript
setLanguage(newLanguage: Language):
  1. 通知：Zustandの状態を更新 -> 全コンポーネントが再レンダリング
  2. HTMLのlang属性（document.documentElement.lang）を更新
  3. try {
       await setWorkspaceValue("ui-language", newLanguage);
       // Integrity checkは IndexedDB level で行う
     } catch (e) {
       // 日付/ログだけ記録し、UI張替は維持する
       logger.warnIndexedDBWriteFailed(e);
     }
  4. 最終的な状態は UI上の言語切り替えた表示を採用する。
```

- 保存に失敗した場合:
  - UIやハードウェア設定を破棄せず、旧画面表示を維持
  - エラーダイアログ（必要に応じて）やログでの警告を出す
- WebSocket/起動時でも同様のロジックを適用し、トークンを最小化

### 9.6 Tauri・Web版のIndexedDB統合について

- 既存の `recentProject.ts` がIndexedDBを使用しており:
  - Web版とTauri版で記述が共通化されている
  - 問題なく `/workspace` 保存領域の同じキーで読み書き可能と見込まれる
- 今回の実装に関しては、「既存の`recentProject.ts`と同様のアプローチを採用する」というアサーションにとどめ、具体的な動作検証結果の記載は避ける。

### 9.7 ReactへのRedux-like通知（Zustand購読）

- `useEditorStore` の他に、言語変更時に動的に翻訳を再適用したいコンポーネント（例：`MessageBox` / `InspectorCard`）では、`LanguageState` を購読する次のような定義を用意する:

```typescript
const useLanguageState = () => useLanguageStore((state) => ({
  language: state.language,
  initialized: state.initialized,
  setLanguage: state.setLanguage,
}));
```

- これにより、言語変更時の再レンダリングを期待可能にする。

## 10. 新規プロジェクトの初期値の扱い

### 10.1 既存の初期値確認

- `createBlankProject` は `model.ts` (260行目付近) で定義されており:
  - `watchface.name: "未命名表盘"`
  - `description` 内に既定の属性は含まれるが `name` は固定文字列 `"未命名表盘"` となっている
  - これは `@Translation` リソースではなく、直換文字列である

### 10.2 点名・対応ロール

- **どうするか決め方**:
  - 今回は `editorStore` にStore拡張せずに RESTful な挙動とするため、新規作成時の表示名も「言語切り替えUIに影響しない」形とする
  - または、`watchface.name` を条件付きにするか、複数ラベルを持たせるか

- **推奨案**:
  - `watchface.name` は言語に依存しないプレースホルダー（例：`"Untitled Watchface"`、または `ResourceNamePlaceholder: {ja:"無名表盤", en:"Untitled"} ）を準備し、
  - `LanguageDefaults`（i18nローカル内）定義して初期値にする
  - 既存プロジェクトは「常に中国語（`zh-CN`）の文字列」を表示するため、ローカライズリソースを持たないプロジェクトも常に文言として特別扱いしない（つまり、維持しないが削除対象とせず、拡張時以降のプロジェクトで採用）

### 10.3 default name string logic

- `watchface.name` を初期化する箇所（`createBlankProject`）は:
  - `ja` および `zh-CN` のロケールに対して決まりを持たせておく
  - UI上でユーザーが最初に名前を編集した際はその欄へ反映する
  - UI上では開始時（ここでも） t() を用いて訳語を表示する

## 11. テスト方針

### 11.1 テスト観点のまとめ（v2）

以下の観点からテストを実施する（Vitestとの統合）:

1. **辞書キーの整合性**:
   - `jaJP` と `zhCN` における全キーが類似構造（ネームスペース・区切り）で揃っていること
   - 存在しないキーが辞書外で参照されないこと
2. **翻訳関数の正常動作**:
   - 既知のキーとネームスペースをもつ文字列が正しい「対応言語」で返却されること
   - 変数埋め込みの挙動（params の型/内容が反映されること）
3. **未定義キー時のフォールバック**:
   - 定義が存在しないキーが渡されたとき、記されたフールバック動作が返却されること
   - 開発環境ではロギング（`console.warn`）が発生していること
4. **Dictionaries Integration**:
   - `index.ts` における dictionaries ロードと初期化フラグの挙動
   - 未初期化状態での `t()` が待機またはフォールバックする
5. **言語判定の正確さ**:
   - 論理上の優先順位に従った起動時の言語選択
   - `navigator.languages` 配列の扱い（取捨選択フィルタリング）
6. **言語状態・永続化の正確さ**:
   - IndexedDBへの書き込み成功・失敗、厳密な値復元
   - 不正な cached の取り扱いとリセット
7. **Reactへの即時反映**:
   - `languageStore` の購読で言語変更時に各コンポーネントが再レンダリングされること
   - UI上の HTML lang 属性が同期する
8. **Inspectorメタデータ翻訳**:
   - 既存 `label` 文字列の存在時と `labelKey` を持つ場合の両方で t() 走ること
   - type change がすでに（TypeScript のコンパイルエラーとして）弾かれること
9. **データソースラベル翻訳**:
   - 全てのデータソースに対しきれいに翻訳辞書から埋めること
10. **診断メッセージ動的翻訳**:
    - 既存 Diagnostic message の表示部分が t() ラップされるか
    - エラーコード、内部��文字列はそのまま
    - Legacy messages が適切な messageKey に割り当てられつつ、メッセージ文字列でフォールバックされる
11. **新コンテンツ初期値**:
    - 宝（新規）プロジェクト名表示が selected language に従うか
    - 未変更の既存プロジェクトはローカルの Chinese 邦題を継承するか（初期状態では維持）

## 12. 第3部以降で守るべき実装ルール

### 12.1 使用禁止手順

- ❌ `editorStore.ts` に言語状態を含めない
- ❌ 既存の `@Translation` リソース処理で GUI 翻訳を流用しない
- ❌ `.tom/.tom5g` ファイルや JSON/TS メタデータ定義全体に文字列列挙として deep i18n を行わない
- ❌ TypeScript の型に破壊的な変更を加えず、新たなフィールド（labelKey 等）を追加できるようにする

### 12.2 採用手順

- ✅ 全ての GUI 文字列に対して `locales/ja-JP.ts` / `locales/zh-CN.ts` にキー定義を先行定義する
- ✅ `index.ts` / `languageStore.ts` / `useTranslation.ts` を元に導入し、API を一貫させる
- ✅ 既存のコンポーネントへ `useTranslation()` を hook 化して t() でラップする
- ✅ 診断・エラー・ダイアログ・ヒント等のメッセージ表示箇所に対して、動的翻訳フラグを付与・配置する
- ✅ テストが全て合格するまで自動テストを実行し、グローバル変数でトーストまたはログを出し、動作を検証する

## 13. 想定される問題と対策

| 問題 | 対策 |
|---|---|
| i18n dictionaries 所在使用箇所が不明で render error になる | 実装前に既存の `l10n-pts` 一覧を見て翻訳対象を洗い出し、類似表現でキーを生成する |
| ユーザー作成のメタデータ（manifestEditorMetadata.ts 手直し含む）が不整合になる | UIのみが t() を走ることを維持し、labels Keys を提案するためのリスト（雑学）を紛失しないように整理する |
| 起動時の IndexedDB await が時間をかける | `initializing` 状態表示（Loader）を短めに、失敗時は「設定なしでデフォルト」フォールバックするロジックを含める |
| Web版とTauri版での locale 動作差分 | 前提として `/workspace` 保存領域は共通とし、locale detection は共通ロジック（navigator usage など）とする |
| 開発・試験環境での databases injection 変更 | `ui-language` の保存前破棄時に短時間セッション leak を防ぐために wallet handling を早めに削除する |

## 14. 今回の完了条件

- i18nの具体的なディレクトリ構成が決定済み
- 翻訳API（グローバル t 関数と React Hook の統一設計）が確定
- Zustandストアの設計 and API（setLanguage / initialize / language 等）が確定
- IndexedDB保存・復旧の設計が確定（ui-language key、不正値フォールバック、navigator.languages の先頭優先処理が含む）
- 言語判定の仕様（優先順位、フォールバック) が確定
- Inspectorメタデータの動的翻訳方式が確定（labelKey/helpKey/descriptionKey の型拡張、レンダリング時の解決ロジック、移行期間の補完）
- データソース翻訳移行方法が確定（全箇所を t('dataSource.X') に置き換え、日本語・中国語の辞書同士を一定に保つ）
- 診断メッセージ動的翻訳方式が確定（Diagnostic 型拡張、messageKey 設定、既存文字列を保持したままラップ、エラーコード等は維持）
- 新規プロジェクト初期値の扱いが確定（一時的な defaultnameを翻訳辞書で提供しつつ、既存プロジェクトには影響せず維持する）
- テスト方針が確定（ディクショナリ整合性、関数正常動作、変数埋め込み、フォールバック、言語判定、永続化、再描画、明細翻訳、診断メッセージ、新規項目）
- 第3部以降で守るべき実装ルールが明確

以上で修正版の説明は完了である。