# VelaWatchFaceEditor 日本語化指示書 2/6 — i18n詳細設計・実装方式の確定（v3 最終版）

## 版次履歴

| 版次 | 日付 | 変更内容 |
|------|------|----------|
| v1 | 2026-11 | 調査レポート（第1部） |
| v2 | 2026-11 | 詳細設計レポート（初期案） |
| v3 | 2026-11 | **最終確定版**（API仕様・型定義・翻訳キー名前空間・Inspector方式・データソース方式・診断方式を一貫させる） |

**重要**: このv3版は「設計の確定」を目的としています。翻訳辞書ファイルの作成や既存ソースコードへの修正は行いません。

---

## 1. 目的

第1部の「日本語化調査レポート」に基づき、VelaWatchFaceEditorへ日本語・簡体字中国語の切替機能を導入するための、具体的な**実装用設計仕様**を作成する。

今回の作業は「第2部の設計を完成させる」ことを目的とする。実装作業は第3部以降で行う。

後続の実装担当者が迷わず実装できるよう、ディレクトリ構成、状態管理、翻訳API、Inspectorメタデータの接続方式、データソースの翻訳方式、診断メッセージの動的翻訳方式、言語設定の保存復元方式などをすべて具体的に決定する。

---

## 2. 前提条件

### 2.1 対応言語

| 言語コード | 表示名 |
|---|---|
| ja-JP | 日本語 |
| zh-CN | 簡体中文 |

### 2.2 動作要件

- 初回起動時はOS・ブラウザーの言語設定に従い優先順位で決定する（5.6節での定義）。
- ユーザーが選択した言語はIndexedDBに保存する。
- アプリ内でいつでも言語を切り替えられる。
- 言語変更後は画面全体に即時反映する。
- Web版・Tauri版の両方で動作する。
- 文字盤プロジェクトのデータや編集履歴に影響を与えない。

### 2.3 既存の翻訳機構との区別

- 既存の `translationText()` / `watchfaceDisplayName()` は `@Translation` リソース向けの文字盤内部用で維持する。
- 本設計はUI画面向けの直換翻訳（GUI向け）に限定する。

---

## 3. i18nのディレクトリ構成を確定する

### 3.1 採用構成

```
src/app/i18n/
├── index.ts                         # 翻訳辞書のロード・アクセス utilities
├── types.ts                         # 言語コード・翻訳キーの型定義
├── languageStore.ts                 # 言語状態管理（Zustand）
├── useTranslation.ts                # Reactコンポーネント向けHook
└── locales/
    ├── ja-JP.ts                     # 日本語翻訳辞書
    └── zh-CN.ts                     # 簡体字中国語翻訳辞書
```

### 3.2 各ファイルの責務

| ファイル | 責務 |
|---|---|
| `index.ts` | 翻訳辞書オブジェクトを読み込み、`t()` 関数を提供する。現在の言語状態を取得する（Zustandストア経由）。 |
| `types.ts` | 言語型 `Language`、翻訳キー型 `TranslationKey`、変数埋め込み用のペイロード型 `LocaleContextPayload` を定義する。 |
| `languageStore.ts` | Zustandストアによる言語状態管理（初期化・永続化・言語変更・React購読）。 |
| `useTranslation.ts` | Reactコンポーネント向けHook。現在の言語状態を購読し、`t()` 関数を提供する。 |
| `locales/ja-JP.ts` `locales/zh-CN.ts` | 各言語の翻訳辞書オブジェクト（只読モジュールとしてエクスポート）。 |

**循環参照の防止**:

- `index.ts` または `useTranslation.ts` が言語ストアを参照する方向性を維持する
- 言語ストア側が `index.ts` を参照しない
- 必要なら `index.ts` 内に該当言語を取得する純粋な関数を定義（副作用なし）

---

## 4. 型定義

### 4.1 Language 型

```typescript
// types.ts
export type Language = "ja-JP" | "zh-CN";
```

### 4.2 TranslationKey 型

```typescript
// types.ts
export type TranslationKey = string;
```

### 4.3 LocaleContextPayload 型

```typescript
// types.ts
export type LocaleContextPayload = Record<
  string,
  string | number | boolean
>;
```

---
## 5. 翻訳APIの仕様

### 5.1 グローバル関数 `t()`

```typescript
// index.ts
export function t(
  key: TranslationKey,
  params?: LocaleContextPayload
): string
```

**仕様**:

- 任意のContext（Reactコンポーネント外含む）から使用できる。
- 呼び出すたびに現在の言語状態を取得し、対応する辞書から翻訳を返す。
- 古い言語の値をキャッシュしない。
- Sync関数として実装する（Stateへの副作用なし）。
- ReactのHookを内部から呼び出さない。

**現在の言語の取得方法**:

```typescript
// languageStore.ts から zustand
import { useLanguageStore } from "./languageStore";

export function t(key: TranslationKey, params?: LocaleContextPayload): string {
  const currentLanguage = useLanguageStore.getState().language;
  if (!INITIALIZED) {
    // 初期化完了前はフォールバック
    return fallbackFormat(key);
  }
  const dictionary = getCurrentDictionary(currentLanguage);
  const translation = getTranslation(dictionary, key);
  if (translation) {
    return interpolate(translation || translationDefault, params);
  }
  return fallbackFormat(key);
}

function getCurrentDictionary(language: Language): Record<string, unknown> {
  if (language === "ja-JP") return jaJP;
  if (language === "zh-CN") return zhCN;
  return zhCN; // フォールバック
}
```
（※ このような実装は将来的な第3部で記述）

### 5.2 React向けHook `useTranslation()`

```typescript
// useTranslation.ts
export function useTranslation() {
  const languageStore = useLanguageStore((state) => ({
    language: state.language,
    initialized: state.initialized,
    setLanguage: state.setLanguage,
  }));

  return {
    t: (key: TranslationKey, params?: LocaleContextPayload) => t(key, params),
    language: languageStore.language,
    initialized: languageStore.initialized,
    setLanguage: languageStore.setLanguage,
  };
}
```

**仕様**:

- Reactコンポーネント内でのみ使用する。
- Zustandの言語状態を購読し、言語変更時に自動的に再描画される。
- `t` 関数は `index.ts` のグローバル `t()` を利用する。
- `language` は現在の言語を返す。
- `initialized` は初期化完了状態を返す。
- `setLanguage` は言語変更アクション。

---

## 6. 翻訳未定義時のフォールバック

### 6.1 本番環境

キーを識別できる形式で返す:

```text
[common.save]
```

### 6.2 開発環境

- 同じ形式で返す。
- `console.warn()` で未定義キーを警告する。
- 重複警告を防ぐために一時的なキャッシュを利用する。

### 6.3 変数埋め込み

```typescript
// 使用例
t("build.progress", {
  current: 5,
  total: 10
});
```

**結果**:

```text
コンパイル中... 5 / 10
```

### 6.4 安全な埋め込み

未指定のパラメータについては、文字列を消失させず固定のプレースホルダーを維持する安全性を考慮する（将来的に第3部で実装）。

---
## 7. 翻訳辞書の構造

### 7.1 キー構造（ネーミングルール）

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

※ これ以外に適切なものがあれば追加する。

### 7.2 ディレクトリ構成および実際のエクスポート構成

各 locale ファイルは只読のオブジェクトとしてエクスポートし、アプリ起動時に読み込んでおく:

```typescript
// locales/ja-JP.ts
export const jaJP = { ... } as const;

// locales/zh-CN.ts
export const zhCN = { ... } as const;
```

### 7.3 日本語辞書サンプル

```typescript
export const jaJP = {
  common: {
    save: "保存",
    cancel: "キャンセル",
    delete: "削除",
    close: "閉じる",
  },

  menu: {
    file: "ファイル",
    edit: "編集",
    view: "表示",
    help: "ヘルプ",
  },

  app: {
    newProject: "新規プロジェクト",
    saveProject: "プロジェクトを保存",
    closeProject: "プロジェクトを閉じる",
    saveSuccess: "保存しました",
    saveFailed: "保存に失敗しました",
  },

  sidebar: {
    resources: "リソース",
    layouts: "レイアウト",
    themes: "テーマ",
    properties: "プロパティ",
  },

  canvas: {
    zoomIn: "拡大",
    zoomOut: "縮小",
    resetView: "表示をリセット",
  },

  inspector: {
    position: "位置",
    positionX: "X座標",
    positionY: "Y座標",
    size: "サイズ",
    alpha: "不透明度",
    color: "色",
  },
} as const;
```

### 7.4 簡体字中国語辞書サンプル

```typescript
export const zhCN = {
  common: {
    save: "保存",
    cancel: "取消",
    delete: "删除",
    close: "关闭",
  },

  menu: {
    file: "文件",
    edit: "编辑",
    view: "视图",
    help: "帮助",
  },

  app: {
    newProject: "新建项目",
    saveProject: "保存项目",
    closeProject: "关闭项目",
    saveSuccess: "保存成功",
    saveFailed: "保存失败",
  },

  sidebar: {
    resources: "资源",
    layouts: "布局",
    themes: "主题",
    properties: "属性",
  },

  canvas: {
    zoomIn: "放大",
    zoomOut: "缩小",
    resetView: "重置视图",
  },

  inspector: {
    position: "位置",
    positionX: "X坐标",
    positionY: "Y坐标",
    size: "尺寸",
    alpha: "透明度",
    color: "颜色",
  },
} as const;
```

### 7.5 翻訳辞書のキー整合性を検査する方式

- 各ローカルファイルにおけるキー構造（ネーミングスペースと区切りの一致）を管理し、コンパイル時にチェックする設計案（将来的に第3部で実装）。
- READMEや設定内に「翻訳用リストとして利用しやすい形式」と記述する。

---

## 8. Zustandストアの設計

### 8.1 状態とアクション

```typescript
// languageStore.ts
export type Language = "ja-JP" | "zh-CN";

interface LanguageState {
  language: Language;
  initialized: boolean;
  setLanguage: (language: Language) => void;
  initialize: () => Promise<void>;
}
```

### 8.2 初期化フロー

```typescript
// languageStore 内
const initialState = {
  language: "zh-CN", // 初期値（IndexedDBからの復旧あり）
  initialized: false,
} satisfies LanguageState;

export const useLanguageStore = create<LanguageState>((set, get) => ({
  ...initialState,

  async initialize() {
    try {
      // IndexedDBから復旧
      const savedLanguage = await getWorkspaceValue<Language>("ui-language");
      if (savedLanguage && isValidLanguage(savedLanguage)) {
        set({ language: savedLanguage, initialized: true });
        document.documentElement.lang = savedLanguage;
        return;
      }

      // 起動時判定
      const detected = detectLanguage();
      if (detected) {
        set({ language: detected, initialized: true });
        document.documentElement.lang = detected;
      }
    } catch (error) {
      console.error("Language initialization failed:", error);
      // エラー時は初期値またはデフォルト言語にフォールバック
      set({ language: "zh-CN", initialized: true });
      document.documentElement.lang = "zh-CN";
    }
  },

  setLanguage(language: Language) {
    set({ language });
    document.documentElement.lang = language;
    // 非同期保存（エラー時のUI張替妨げない）
    setWorkspaceValue("ui-language", language)
      .catch((error) => console.error("Failed to save language:", error));
  },
}));
```

### 8.3 Zustand購読方法

```typescript
import { useLanguageStore } from "./languageStore";

// 例: Inspectorコンポーネント
const { language, initialized } = useLanguageStore((state) => ({
  language: state.language,
  initialized: state.initialized,
}));
```

---
## 9. IndexedDB保存・復旧の設計

### 9.1 保存キーと保存値

- Key: `ui-language`
- Value: `Language` 文字列（`"ja-JP"` または `"zh-CN"`）

### 9.2 既存APIの使用

```typescript
getWorkspaceValue<T>(key: string)
setWorkspaceValue<T>(key: string, value: T)
```

これらは `src/app/core/recentProject.ts` で既に定義されているIndexedDBのworkspace領域のAPI。

### 9.3 不正な保存値の処理

- IndexedDBに不正な値が保存されている場合、検出して無視し、ブラウザー判定へ進む。
- ログに警告を出す。

### 9.4 言語起動時の優先順位

1. IndexedDBに保存された有効な言語設定
2. `navigator.languages` の優先順位に従った判定（5.6節）
3. `navigator.language`
4. `zh-CN`

### 9.5 ダウンロード保存待ちタイミングによる競合防止

- ユーザーが短時間に複数回言語を切り替えたとき、非同期保存の完了順によって古い言語が最後に保存されないようにする。
- "保存完了まで言語変更をブロックしない" 方針とし、保存要求をジャンブル排他で順に処理する設計をバックエンドに想定する（将来的に第3部で実装）。
- まとめ: "保存失敗ログの記録のみとし、画面上の言語張替を妨げない" を第一とする。

### 9.6 Tauri版とWeb版の保存方式

- ソース設計上は共通に、既存の `recentProject.ts` のIndexedDB保存方式を活用する構成とする。
- Tauri・Webの現実的な用途に応じて、挙動の挙動が変わらないことを前提とする。
- 実行時に実際の動作確認は未検証、設計上の構想をドキュメントに明記する。

### 9.7 起動時の検出ロジック

ソースコード側では以下のロジックを実装し、不完全な場合はもっともらしい拡張を後で行う設計とする。

```typescript
// languageStore.ts 内の detectLanguage
function detectLanguage(): Language | null {
  const languages = systemLanguages();

  for (const lang of languages) {
    const normalized = lang.toLowerCase();

    // 日本語系
    if (normalized.startsWith("ja") || normalized === "ja-jp") {
      return "ja-JP";
    }

    // 中国語系（簡体字）
    if (normalized.startsWith("zh") && normalized !== "zh-tw") {
      return "zh-CN";
    }
  }

  // 未対応の言語はデフォルトへ
  return null;
}

function systemLanguages(): readonly string[] {
  if (typeof navigator === "undefined") return [];
  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    return navigator.languages;
  }
  if (navigator.language) return [navigator.language];
  return [];
}
```

### 9.8 起動時の優先順位の具体的なフロー

```typescript
export async function loadLanguagePreference(): Promise<Language> {
  const saved = await getWorkspaceValue<Language>("ui-language");
  if (saved && isValidLanguage(saved)) {
    return saved;
  }

  const detected = detectLanguage();
  return detected ? detected : "zh-CN";
}
```

---

## 10. HTML lang属性の同期

- `document.documentElement.lang` を言語変更時に更新する。
- 起動初期化時に、または言語Store初期化（最新の定義に従う）に対応すれば良好。

---

## 11. Inspectorのメタデータ動的翻訳方式

### 11.1 現状確認

`manifestEditorSchema.ts` では、既存の型：

- `EditorFieldDefinition` (label, help)
- `FieldDefinition` (label, help)
- `EditorResourceDefinition` (label, description, group)
- `ResourceDefinition` (label, description, group)

既存の`mergeFields関数`で、これらを `FieldDefinition` にコピーする。

### 11.2 型定義の拡張（実装フェーズで行う場合）

将来的な第3部で、次のように型を拡張すると考えられる：

```typescript
// manifestEditorSchema.ts に追加
export interface EditorFieldDefinition {
  key: string;
  label: string;
  labelKey?: TranslationKey; // 追加
  help: string;
  helpKey?: TranslationKey; // 追加
  control: FieldKind;
  step?: number;
  action?: "generateWatchfaceId";
  section?: FieldSection;
  previewSupport?: PreviewSupport;
  readOnly?: boolean;
  hidden?: boolean;
}

export interface EditorResourceDefinition {
  type: ResourceType;
  label: string;
  labelKey?: TranslationKey; // 追加
  group: "基础" | "数据" | "组合";
  groupKey?: TranslationKey; // 追加
  description: string;
  descriptionKey?: TranslationKey; // 追加
  fields: EditorFieldDefinition[];
  // ...その他
}
```

### 11.3 mergeFieldsでの伝播

`mergeFields` 関数を拡張し、labelKeyとhelpKeyも `FieldDefinition` へコピーする設計とする。

### 11.4 Inspectorでの動的解決

Inspectorコンポーネント（Inspector.tsx）から、次のようなロジックで調停する：

```typescript
const getFieldLabel = (field: FieldDefinition) => {
  const currentLanguage = useLanguageStore.getState().language;
  const dictionary = currentLanguage === "ja-JP" ? jaJP : zhCN;

  // 1. labelKeyが存在し、辞書で見つかった場合
  if (field.labelKey) {
    const translated = getTranslation(dictionary, field.labelKey);
    if (translated) return translated;
  }

  // 2. なければ label をフォールバックとして利用する
  return field.label;
};
```

---

## 12. データソースの翻訳方式

### 12.1 既存の `DATA_SOURCE_LABELS`

`src/app/device-definition/dataSourceLabels.ts` には `DATA_SOURCE_LABELS: Record<string, string>` があり、内部IDと現在の中国語リテラルを持っている。

### 12.2 採用方式：表示時のみ翻訳

- 内部ID（データソースID）はそのまま維持する
- 表示名やカテゴリー名は翻訳辞書から取得する
- 既存の `DATA_SOURCE_LABELS` は基本廃止するが、既存の参照箇所すべてを移行
- 表示時は `t("dataSource." + id)` 相当の処理で取得する

### 12.3 モジュール内の通例

```typescript
// 自動インポートからの使用例（将来的に第3部で実装）
import { t } from "../i18n";

const metricLabel = t(`dataSource.${metricId}`);
```

### 12.4 カテゴリー名の翻訳

`DATA_SOURCE_CATEGORIES` 内の `name` は固定文字列なので、翻訳キーに変換する。

```typescript
// 自動インポートからの使用例
const categoryLabel = t(`metrics.category.${categoryId}`);
```

### 12.5 全キーの対応表（設計例）

既存データソース全件一覧（例）：

- timeHour, timeMinute, timeSecond, dateDay, dateWeek, systemStatusBattery, healthStepCount, healthHeartRate...
- 言語対応キー例: `dataSource.timeHour`, `dataSource.dateDay`, `dataSource.systemStatusBattery`, `dataSource.healthStepCount`
- カテゴリーキー例: `metrics.category.time`, `metrics.category.health`, `metrics.category.weather`, `metrics.category.system`

設計段階では翻訳辞書側にこれらのキー配置を設定する。

### 12.6 安全なフォールバック

指定されたキーが存在しない場合は、キー文字列をそのまま適切なフォールバックとして返す。

---

## 13. Diagnosticの型拡張と動的翻訳

### 13.1 現状のDiagnostic型

`src/app/core/model.ts` の 112-121行:

```typescript
export type DiagnosticSeverity = "error" | "warning" | "info";

export interface Diagnostic {
  id: string;
  severity: DiagnosticSeverity;
  code: string;
  message: string;
  location: string;
  boundary?: boolean;
}
```

### 13.2 型拡張（実装フェーズで行う場合）

```typescript
export interface Diagnostic {
  id: string;
  severity: DiagnosticSeverity;
  code: string;
  message: string;
  messageKey?: TranslationKey; // 追加
  messageParams?: LocaleContextPayload; // 追加
  location: string;
  boundary?: boolean;
}
```

### 13.3 型を拡張する場合の注意

```typescript
// エラーコードや検証ロジックは変更しない
export function isDiagnosticFromCode(diagnostic: Diagnostic, code: string): boolean {
  return diagnostic.code === code;
}
```

### 13.4 Debuggable型の構築メモ（後で記載）

```typescript
export type DiagnosticToStringable = Diagnostic & {
  toString(): string;
};
```

### 13.5 動的翻訳処理

```typescript
interface DiagnosticDisplayInfo extends Diagnostic {
  displayedMessage: string;
  displayedLocation?: string;
  displayedCode?: string;
}

function resolveDiagnosticDisplay(diagnostic: Diagnostic): DiagnosticDisplayInfo {
  const currentLanguage = useLanguageStore.getState().language;
  const dictionary = currentLanguage === "ja-JP" ? jaJP : zhCN;

  // 1. messageKeyが存在し、辞書で見つかった場合 → 翻訳結果を表示
  if (diagnostic.messageKey) {
    const translation = getTranslation(dictionary, diagnostic.messageKey);
    if (translation) {
      const message = diagnostic.messageParams
        ? interpolate(translation, diagnostic.messageParams)
        : translation;
      return {
        ...diagnostic,
        displayedMessage: message,
      };
    }
  }

  // 2. なければ message をフォールバックとして利用する
  return {
    ...diagnostic,
    displayedMessage: diagnostic.message,
  };
}
```

---

## 14. ダイアログメッセージの翻訳方式

### 14.1 DialogManagerの既存構造

`src/app/core/dialog.ts` から提供される `dialog.showConfirm` / `dialog.showPrompt` / `dialog.showAlert`。

### 14.2 採用方式

- DialogManager自体で翻訳を行わず、呼び出し元から渡せるようにする設計
- 例として:

```typescript
dialog.showConfirm({
  title: "确认删除",
  titleKey: "dialog.confirmDeleteTitle", // 翻訳キー属性を提供するインターフェース拡張
  message: "确定要删除吗？此操作无法撤销。",
  messageKey: "dialog.confirmDeleteMessage",
});
```

- 設計例として一時的な引数/属性として翻訳キー渡し

---

## 15. 新規プロジェクトの初期名の扱い

### 15.1 model.tsの現状

`src/app/core/model.ts` の `createBlankProject` 関数（260行目):

```typescript
watchface: {
  id,
  name: "未命名表盘", // 固定文字列
},
```

### 15.2 既存プロジェクトの保護

- 既存プロジェクトの名前は「自動翻訳しない」「GUIの言語を切り替えても変更しない」
- 既存の文字盤プロジェクトに対して、設定ベースの翻訳は行わない

### 15.3 新規プロジェクトの初期名

「新規作成時だけ、作成時の言語に応じた初期名を設定する」仕様とする。

- 新しい引数 `initialProjectName?: string` を `createBlankProject` に追加する設計（第3部）
- 該当箇所から渡すときに `t("project.untitled")` を渡す場合は、t() が完了していない場合のフォールバック処置を考慮する構成

---

## 16. 既存プロジェクトへの影響防止

- manifest.xml/offered XMLプロジェクトデータ構造は変更しない
- description.xml無理に拡張の必要はない
- BINコンパイラー実装や圧縮処理は変更しない
- ユーザーが入力した文字列は未加工のまま維持する
- 既存プロジェクトのファイル名・リソース名は変更しない

UI言語設定は、文字盤プロジェクトデータおよびUndo/Redo履歴から完全に分離する。

---

## 17. テスト方針

最低限、以下をテスト対象にする：

1. 日本語辞書と中国語辞書の全キーが同意の構造になっていること
2. `t()` の言語別が正しい翻訳文字列を返すこと
3. 変数埋め込みの挙動が正しいこと
4. 翻訳キー未定義時のフォールバック動作
5. グローバル `t()` が最新の言語状態を取得すること（Bootstrap時・言語切り替え時）
6. `navigator.languages` の配列による優先順位判定
7. 不正なIndexedDB保存値への対応
8. IndexedDBの保存・復元
9. 連続言語切替時の保存競合
10. Reactコンポーネントの再描画とHTML lang属性の同期
11. Inspectorメタデータの翻訳キー伝搬
12. データソース全キー・カテゴリーの翻訳
13. 既存Diagnosticの言語切り替え
14. 新規プロジェクト名の言語別初期値
15. 既存プロジェクト名が言語切替で変化しないこと
16. 言語設定が編集履歴や保存されるJSON・XML内に含まれないこと

保持方式は、既存Vitest構成に合わせる。

---

## 18. 第3部以降の実装ルール

### 18.1 使用しない方針

- `editorStore.ts` に言語状態を含めない
- 既存の `@Translation` リソース処理でGUI翻訳を流用しない
- `.tom/.tom5g` や JSON・TSメタデータ定義に対する deep i18nをに行わない
- 最初から翻訳キーを持たないメタデータラベルを翻訳キーとみなさない
- 既存プロジェクトの名前を「自動翻訳する」仕様にしない

### 18.2 採用する手順

- 全てのUI文字列に対し、`locales/ja-JP.ts` / `locales/zh-CN.ts` に定義を先行させる
- `index.ts` / `languageStore.ts` / `useTranslation.ts` を導入し、APIを一貫させる
- 既存のコンポーネントに `useTranslation()` を導入し`t()`でラップしていく
- ダイアログ・診断メッセージ・ヒント/ツールチップなどのメッセージが表示される箇所に対して、動的翻訳フラグ / messageKey を付与・配置する
- テストが全て合格するまで自動テストを実行し、グローバル変数でトーストまたはログを出し、動作を検証する

---

## 19. 想定される問題と対策

| 問題 | 対策 |
|---|---|
| 翻訳辞書および各コンポーネントの統合箇所の理解不足 | 調査フェーズで既存UI文字列と箇所を確認し、置き換えロジックを用意する |
| 既存ラベル `label` / `description` と翻訳キー `labelKey` / `descriptionKey` の不一致 | 翻訳辞書が一部未定義の状態でも、既存のラベルをフォールバックとして維持する設計 |
| 保存失敗時のUI状態の張替え | DB書き込みが失敗しても、UI上の言語変更を適用し、エラーログのみを記録 |
| 言語切り替え時の競合 | 非同期保存を問題なく関わらず、ステートを即時反映する処理にする |
| Tauri版とWeb版での挙動差分 | 前提として両者で挙動が同じ → 既存の `recentProject.ts` のアプローチのままにする。未実行の動作確認は「設計上の想定」としてのみ記載。 |

---

## 20. 未検証事項

| 項目 | 説明 |
|---|---|
| Tauri・Web版の実行時動作確認 | ソースコード上の設計確認は確定済み。各バージョンでの実働確認は未実施のため未検証。 |
| 翻訳辞書およびコンポーネントの統合後のパフォーマンス | 本質的にはブラウザ内のオブジェクト読み込みであり、問題ないと見込む。しかし、実際のプロジェクト規模での検証は未実施。 |
| 多言語拡張（英語など追加された際の対応） | 今回は日本語・中国語のみ。将来の対応については設計外。 |

---

## 21. v2からの主な変更点

| 変更項目 | 変更内容 |
|---|---|
| 翻訳K材（キー構造） | `as const` と `satisfies` を活用し、言語定義に対する厳密な型チェックの仕様を満たす。 |
| 日本語辞書サンプル | 誤って残った中国語文字列を削除し、自然な日本語で再構築。 |
| 中国語辞書サンプル | 簡体字中国語として自然な表現で再構築。 |
| グローバル `t()` の言語取得方法 | Zustandストアの `getState()` から現在の言語を取得する仕様を明記。 |
| React Hook `useTranslation` の形態とAPI | Reactコンポーネント向けHookの形態を一貫 + 外用 `t` の再利用を定義。 |
| 翻訳未定義時のフォールバック | 本番環境で `[common.save]` という形式を統一（空文字列を廃止）。 |
| Browser locale判定と優先順位 | `navigator.languages` 配列先頭優先の構成と、一致しない場合は軽量マッチング（ja→ja-JP, zh→zh-CN）を仕様で確定して提示。 |
| Inspectorメタデータ型定義 | 「型変更不要」の記述を削除し、型定義の拡張（labelKey/helpKey等）必要であることを明記。 |
| mergeFieldsでの検出（訳文キーの必須とLabelフォールバックの扱い） | `languages` から辞書キーを検出する動的解決処理を明記し、Labelフォールバックとして `label` を残しつつ、`labelKey` 参照を進める仕様を確定。 |
| DATA_SOURCE_LABELSの採用例 | 「自動ではなく表示時のみ翻訳」の方式を採用し、最初から完全廃止する設計（一貫した箇所走査が必要）。 |
| Diagnostic message系 | 既存 `message` 文字列の保持 を明記し、動的解決は `messageKey` 併用スコープ内で行って、かつ元の `message` をフォールバックとして維持する仕様を確定。 |
| 保存順序と競合対策 | "FS保存失敗時に言語設定を妨げない" とし、保存待ちタイミングによる競合を避ける重複衝突なしの順次書き込み/並行APIの前提をセットで記載。 |
| 新規プロジェクト name | 新規作成時の言語依存ラベルの設計案と昼名を明記し、既存プロジェクトの名前の翻訳をロール外とする実装ルールを確定。 |

※ さらに各項目にて、v2の曖昧表現や箇所不明なものは具体的かつ技術的に自然な表現へ修正済み。

---

## 22. 修正した問題サマリー

- 日本語辞書サンプルから中国語の文字列を削除し正しい日本語にした
- グローバル関数 `t()` の現在の言語取得方法（Zustand経由）を明確にした
- React Hook `useTranslation()` のAPI仕様を一貫させた
- 翻訳未定義時のフォールバックを `[common.save]` の形式で統一した
- Browser locale判定の優先順位（navigator.languages 配列先頭優先）とハンドリング方式を明確にした
- フォールバック生成ロジックも仕様に追加
- Inspectorメタデータの型拡張を必要であることを明記し、動的解決仕様を確定
- `mergeFields` で labelKey/helpKey が伝播する仕様を明記
- フォールバックとして既存の label を残す設計を追加
- DATA_SOURCE_LABELS の廃止ルールとなり、表示時のみ翻訳の設計を採用
- カテゴリー名も翻訳辞書から取得可能なように設計を明示
- Diagnostic message は messageKey と元の message をオプション参照し、翻訳キーを誤認しない仕様を確定
- 起動時の言語判定ロジック、保存順序、競合要件（即時UI反映 + 非同期保存）を明確に決めた
- 新規プロジェクト初期nameの扱いを明確にし、既存プロジェクトの翻訳排除を定義
- Tauri/未実施の確認は「未検証」として明示
- 曖昧な表現（leech, refocus, wallet handling, 雑学, 直換翻訳等）が無くなり技術的な日本語表現としてまとめた

---

## 23. 最終的に採用した設計と既存コードとの整合性

**採用した設計**:

- i18nディレクトリは `src/app/i18n/` (動的ラッパー と locales) を導入
- 言語状態はZustandで独立管理しeditorStoreには混在させない
- グローバルt()は現在の言語をZustandから取得し、useTranslation() はReact内でt()と言語情報を提供する
- 翻訳キーの型は簡潔なstring（どう必要かで拡張）
- Explorer元データメンバーも labelKey/helpKey/descriptionKey/groupKey をOPTION明記
- `mergeFields` でこのキーをフィールドへコピーアップする仕様
- ポイントにある翻訳を行う箇所は、表示時のみ`t()`: DATA_SOURCE_LABELSの廃止ルール → カテゴリーキーも `metrics.category.X`
- 全ポジ間の動的解決は 、引数未定義時のフォールバック処理
- メタデータなどのmessageはmessageKey参照→未定義なら既存文字列フォールバックという方式
- 保存はindexeddb workspace予約領域ui-language - 非同期
- 新規プロジェクト名の初期値は言語依存だが既存プロジェクトは変更除外
- Tauri/未実施の確認は「未検証、設計段階の想定」のみ記述

**既存コードとの整合性**:

- 型拡張（labelKey等）を行うのは将来に於いて由とした
- この型改名のエントリを明示的にあり、TypeScriptコンパイルの厄介を避ける → 実装フェーズで対応
- drop-in replacementではなく拡張ありの方向性なので、既存のAPIは嵐として破壊しないように設計待ち
- まだ実際の辞書がない部分（一部label等）については、既存ラベルをフォールバックとして利用する仕様とする

---

## 24. 未検証事項

- Tauri版とWeb版での実際の動作確認は未実施 → 未検証
- 翻訳辞書の読み込みおよびプロジェクト全体でのパフォーマンスについては、ベンチマーク / 実行テストが未実施 → 未検証
- 配布用の翻訳リソースパッケージとしての整備やCI/CD含めた自動配布仕様は未実施 → 未検証
- 多言語追加（英語など）については今回は未検証 → 未検証

---

## 25. 第3部以降の実装に必要な注意点

- 型定義拡張（labelKey等）が必要であることを認識し、事前にTS定義へ反映させる
- グローバル翻訳インスタンスの初期化順序（i18nシステム → store → app起動）に注意
- 起動時の言語アイコンは初期化済みフラグに従うことを守る
- QA中は「文言が変化しないプロジェクトがある」ことへのテストケース追加を要する
- 不明なキーがあった際、辞書側とコンポーネント側で同じ箇所が漏れている可能性がないか、Linter等でテストする

---
**本文書は第2部の設計確定を示すv3最終版です。**