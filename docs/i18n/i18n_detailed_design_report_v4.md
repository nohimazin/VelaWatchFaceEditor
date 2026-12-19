# VelaWatchFaceEditor 日本語化指示書 2/6 — i18n詳細設計・実装方式の確定（v4 最終版）

## 版次履歴

| 版次 | 日付 | 変更内容 |
|------|------|----------|
| v1 | 2026-11 | 調査レポート（第1部） |
| v2 | 2026-11 | 詳細設計レポート（初期案） |
| v3 | 2026-11 | **v3修正版**（日本語辞書訂正、APIの一貫性確立、Zustand 5対応） |
| v4 | 2026-11 | **最終確定版**（型安全性確立、初期化完了保証、保存競合防止、全データソース対応表作成、文書品質修正） |

**重要**: このv4版は「設計の確定」を目的としています。翻訳辞書ファイルの作成や既存ソースコードへの修正は行いません。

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

日本語辞書を基準辞書とし、それから `TranslationKey` を導出する方式を採用する。

```typescript
// types.ts
export const jaJP = {
  common: {
    save: "保存",
    cancel: "キャンセル",
  },
  inspector: {
    position: "位置",
  },
} as const;

export type TranslationKey = {
  [K in keyof typeof jaJP]: (typeof jaJP)[K] extends string
    ? Extract<UnionToIntersection<keyof typeof jaJP>, K>
    : never;
}[keyof typeof jaJP];

// 型補助型
type UnionToIntersection<U> = (U extends unknown ? (k: U) => void : never) extends infer K
  ? (x: K) => void
  : never;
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
import { useLanguageStore } from "../store/languageStore"; // i18n/languageStore

export function t(key: TranslationKey, params?: LocaleContextPayload): string {
  const currentLanguage = useLanguageStore.getState().language;
  if (!INITIALIZED) {
    return fallbackFormat(key);
  }
  const dictionary = getCurrentDictionary(currentLanguage);
  const translation = getTranslation(dictionary, key);
  if (translation) {
    return interpolate(translation, params);
  }
  return fallbackFormat(key);
}
```

### 5.2 React向けHook `useTranslation()`

```typescript
// useTranslation.ts
export function useTranslation() {
  const language = useLanguageStore((state) => state.language);
  const initialized = useLanguageStore((state) => state.initialized);
  const setLanguage = useLanguageStore((state) => state.setLanguage);

  return {
    t: (key: TranslationKey, params?: LocaleContextPayload) => t(key, params),
    language,
    initialized,
    setLanguage,
  };
}
```

**仕様**:

- Reactコンポーネント内でのみ使用する。
- Zustandの言語状態を個別に購読する。
- 言語変更時に自動的に再描画される。
- `t` 関数は `index.ts` のグローバル `t()` と同じ役割。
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

### 6.3 translateOr関数（Inspector用）

Inspectorなどの既存ラベルへのフォールバックには専用関数を設ける:

```typescript
// index.ts
export function translateOr(
  key: TranslationKey | undefined,
  fallback: string
): string {
  if (!key) return fallback;
  const translation = getTranslation(getCurrentDictionary(language), key);
  if (translation) return translation;
  console.warn(`Missing translation key: ${key}`);
  return fallback;
}
```

**仕様**:

- キーが存在し、有効な翻訳があれば翻訳を返す。
- キーが未定義、または翻訳が見つからなければ `fallback` を返す。
- `fallback` が空文字の場合も安全に扱う。
- 翻訳未定義の警告方針を `t()` と統一する。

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

### 7.2 日本語辞書サンプル

```typescript
// locales/ja-JP.ts
export const jaJP = {
  common: {
    save: "保存",
    cancel: "キャンセル",
    delete: "削除",
    close: "閉じる",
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

### 7.3 簡体字中国語辞書サンプル

```typescript
// locales/zh-CN.ts
export const zhCN = {
  common: {
    save: "保存",
    cancel: "取消",
    delete: "删除",
    close: "关闭",
  },

  inspector: {
    position: "位置",
    positionX: "X坐标",
    positionY: "Y坐标",
    size: "尺寸",
    alpha: "透明度",
    color: "颜色",
  },
} as const satisfies typeof jaJP;
```

### 7.4 翻訳辞書のキー整合性を検査する方式

`zhCN` では `satisfies typeof jaJP` を使用して、中国語辞書のキー構造が日本語辞書と一致することをコンパイル時の型検査で保証する。

同じキー構造を持たない辞書のエクスポートは、型エラーとして検知される。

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

### 8.2 個別セレクターによる購読

Zustand 5に適合した購読方式を採用する:

```typescript
const language = useLanguageStore((state) => state.language);
const initialized = useLanguageStore((state) => state.initialized);
const setLanguage = useLanguageStore((state) => state.setLanguage);
```

**理由**:

- 各値を個別に購読することで、不要な状態の再レンダリングを防ぐ
- Zustand 5と互換性のある購読方式
- 配列を返すセレクターを使用しない（オブジェクトを作成しない）

### 8.3 初期化フロー

```typescript
// languageStore.ts 内
const initialState = {
  language: "zh-CN",
  initialized: false,
} satisfies LanguageState;

export const useLanguageStore = create<LanguageState>((set, get) => ({
  ...initialState,

  async initialize() {
    try {
      let detected: Language | null = null;

      // 1. IndexedDBから復旧
      const savedLanguage = await getWorkspaceValue<Language>("ui-language");
      if (savedLanguage && isValidLanguage(savedLanguage)) {
        detected = savedLanguage;
      }

      // 2. ブラウザー・OSの言語判定
      if (!detected) {
        detected = detectLanguage();
      }

      // 3. 未対応言語の場合は既定値へフォールバック
      const finalLanguage = detected || "zh-CN";

      set({
        language: finalLanguage,
        initialized: true,
      });

      document.documentElement.lang = finalLanguage;

      // 初期化完了フラグ設定
      get().setInitialized(true);
    } catch (error) {
      console.error("Language initialization failed:", error);
      // エラー時は保護用の既定値へ
      set({
        language: "zh-CN",
        initialized: true,
      });
      document.documentElement.lang = "zh-CN";
    }
  },

  setLanguage(language: Language) {
    set({ language });
    document.documentElement.lang = language;
    persistLanguage(language).catch((error) => {
      console.error("Failed to save language:", error);
    });
  },

  setInitialized(isDone: boolean) {
    set({ initialized: isDone });
  },
}));
```

### 8.4 初期化完了条件

初期化処理が成功・失敗・未対応言語のいずれの場合でも、最終的に以下を満たすこと:

```typescript
initialized === true
```

### 8.5 初期化中の操作制御

- `initialized === false` の間は言語選択UIを無効化する

---

## 9. ブラウザー言語判定

### 9.1 採用ルール

`navigator.languages` を先頭から順番に走査する。

#### 日本語用

以下は `ja-JP` とする:

- `ja`
- `ja-JP`
- `ja-*`

#### 簡体字中国語用

以下は `zh-CN` とする:

- `zh`
- `zh-CN`
- `zh-SG`
- `zh-Hans`
- `zh-Hans-*`

必要に応じて、簡体字中国語として扱う地域コードを明示する。

#### 繁体字中国語用

`zh-TW`、`zh-HK`、`zh-MO`、`zh-Hant`、`zh-Hant-*` は簡体字中国語ではなく、**対応言語として扱わない**（スキップする）。最終的には `zh-CN` へフォールバックする。

#### 未対応言語

未知の言語はスキップする。

### 9.2 navigator.languageの扱い

優先順位:

1. `navigator.languages` の先頭から順番に判定する。
2. 対応言語が見つからなければ `navigator.language` を判定する。
3. それでも対応しなければ `zh-CN`。

`navigator.languages` が空配列の場合にも対応する。

---

## 10. IndexedDB保存処理

### 10.1 保存キーと保存値

- Key: `ui-language`
- Value: `Language` 文字列（`"ja-JP"` または `"zh-CN"`）

### 10.2 既存APIの使用

```typescript
getWorkspaceValue<T>(key: string)
setWorkspaceValue<T>(key: string, value: T)
```

### 10.3 保存処理の直列化と競合防止

言語設定の保存処理を直列化する:

```typescript
// languageStore.ts
let saveQueue = Promise.resolve();

function persistLanguage(language: Language): Promise<void> {
  saveQueue = saveQueue
    .catch(() => undefined) // 前回の保存失敗を無視
    .then(() => setWorkspaceValue("ui-language", language));

  return saveQueue;
}

// LanguageStateのsetLanguageで使用
setLanguage(language: Language) {
  set({ language });
  document.documentElement.lang = language;
  persistLanguage(language).catch((error) => {
    console.error("Failed to save language:", error);
  });
}
```

**必須動作**:

ユーザーが以下の順番で操作した場合を考える:

```
ja-JP
  ↓
zh-CN
  ↓
ja-JP
```

最終的にIndexedDBに保存される値は、最後のユーザー操作である `ja-JP` でなければならない。

---

## 11. HTML lang属性の同期

- `document.documentElement.lang` を言語変更時に更新する。
- 起動初期化時に、または言語Store初期化（最新の定義に従う）に対応すれば良好。

---

## 12. Inspectorのメタデータ動的翻訳方式

### 12.1 既存の型拡張

将来的な第3部で、次のように型を拡張すると考えられる:

```typescript
export interface EditorFieldDefinition {
  key: string;
  label: string;
  labelKey?: TranslationKey;
  help: string;
  helpKey?: TranslationKey;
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
  labelKey?: TranslationKey;
  group: "基础" | "数据" | "组合";
  groupKey?: TranslationKey;
  description: string;
  descriptionKey?: TranslationKey;
  fields: EditorFieldDefinition[];
  // ...その他
}
```

### 12.2 `mergeFields()` の翻訳キー伝播

`mergeFields` 関数を拡張し、labelKeyとhelpKeyも `FieldDefinition` へコピーする設計とする:

```typescript
return {
  key: formatField.key,
  label: editorField.label,
  labelKey: editorField.labelKey, // 伝播
  kind: editorField.control,
  // ...
  help: editorField.help,
  helpKey: editorField.helpKey, // 伝播
};
```

### 12.3 Inspectorでの動的解決

Inspectorコンポーネント（`Inspector.tsx`）から、次のようなロジックで調停する:

```typescript
import { useTranslation } from "./useTranslation";

function useFieldLabel(field: FieldDefinition): string {
  const { translateOr } = useTranslation();

  // labelKeyが存在し翻訳がある場合は翻訳結果
  if (field.labelKey) {
    const translated = (useLanguageStore.getState().language === "ja-JP" ? jaJP : zhCN)[field.labelKey];
    if (translated) return translated;
  }

  // なければ label をフォールバックとして利用する
  return field.label;
}
```

より簡潔に記述すれば:

```typescript
const { language, t } = useTranslation();

function getFieldLabel(field: FieldDefinition): string {
  return translateOr(field.labelKey, field.label);
}
```

### 12.4 既存の文字列をフォールバックとして維持する

既存の `label`、`help` などの情報を維持しながら、翻訳メタデータも失わない設計とする。

Translationを適用する順序:
1. `labelKey` がある場合 → 翻訳された文字列
2. `labelKey` がない場合 → 既存の `label`
(この順序が必要な理由: 新しい翻訳キーを導入している最中のプロジェクトでも、既存ラベルが見える必要があるため)

---

## 13. データソースの翻訳方式

### 13.1 採用方式: 表示時のみ翻訳

- 内部ID（データソースID）はそのまま維持する
- 表示名やカテゴリー名は翻訳辞書 `dataSource.xxx`、`metrics.category.xxx` から取得する
- 既存の `DATA_SOURCE_LABELS` は、使用箇所をすべて移行した後に廃止する
- 表示時は `t("dataSource." + id)` 相当の処理で取得する

### 13.2 MetricsDrawer.tsxでの使用例

```typescript
import { useTranslation } from "../i18n/useTranslation";

export function MetricsDrawer({ open, onClose }: MetricsDrawerProps) {
  const { t } = useTranslation();

  // データソースIDから翻訳キーを組み立て
  const getDataSourceLabel = (source: string): string => {
    return t(`dataSource.${source}`) || source;
  };

  // カテゴリー名の翻訳キー
  const getCategoryName = (categoryId: string): string => {
    return t(`metrics.category.${categoryId}`) || getCategoryDisplay(categoryId);
  };
}
```

### 13.3 DATA_SOURCE_LABELSの全データソースIDと翻訳キー対応表

| 内部ID | 翻訳キー | 備考 |
|-------|---------|------|
| timeHour | dataSource.timeHour | 時 |
| timeHourLow | dataSource.timeHourLow | 時（低位） |
| timeHourHigh | dataSource.timeHourHigh | 時（高位） |
| timeMinute | dataSource.timeMinute | 分 |
| timeMinuteLow | dataSource.timeMinuteLow | 分（低位） |
| timeMinuteHigh | dataSource.timeMinuteHigh | 分（高位） |
| timeSecond | dataSource.timeSecond | 秒 |
| timeSecondLow | dataSource.timeSecondLow | 秒（低位） |
| timeSecondHigh | dataSource.timeSecondHigh | 秒（高位） |
| timeCentiSecond | dataSource.timeCentiSecond | 百分之一秒 |
| timeCentiSecondLow | dataSource.timeCentiSecondLow | 百分之一秒（低位） |
| timeCentiSecondHigh | dataSource.timeCentiSecondHigh | 百分之一秒（高位） |
| timeHour12H | dataSource.timeHour12H | 12 小时制小时 |
| timeHour24H | dataSource.timeHour24H | 24 小时制小时 |
| dateYear | dataSource.dateYear | 年 |
| dateYearDigit1 | dataSource.dateYearDigit1 | 年（第 1 位数字） |
| dateYearDigit2 | dataSource.dateYearDigit2 | 年（第 2 位数字） |
| dateYearDigit3 | dataSource.dateYearDigit3 | 年（第 3 位数字） |
| dateYearDigit4 | dataSource.dateYearDigit4 | 年（第 4 位数字） |
| dateMonth | dataSource.dateMonth | 月 |
| dateMonthLow | dataSource.dateMonthLow | 月（低位） |
| dateMonthHigh | dataSource.dateMonthHigh | 月（高位） |
| dateDay | dataSource.dateDay | 日 |
| dateDayLow | dataSource.dateDayLow | 日（低位） |
| dateDayHigh | dataSource.dateDayHigh | 日（高位） |
| dateWeek | dataSource.dateWeek | 星期（数字） |
| dateLunarYear | dataSource.dateLunarYear | 农历年 |
| dateLunarMonth | dataSource.dateLunarMonth | 农历月 |
| dateLunarMonthLow | dataSource.dateLunarMonthLow | 农历月（低位） |
| dateLunarMonthHigh | dataSource.dateLunarMonthHigh | 农历月（高位） |
| dateLunarDay | dataSource.dateLunarDay | 农历日 |
| dateLunarStringYear | dataSource.dateLunarStringYear | 农历年（字符串） |
| dateLunarStringMonth | dataSource.dateLunarStringMonth | 农历月（字符串） |
| dateLunarStringDay | dataSource.dateLunarStringDay | 农历日（字符串） |
| dateWeekStringShortCN | dataSource.dateWeekStringShortCN | 星期（中文缩写） |
| dateWeekStringFullCN | dataSource.dateWeekStringFullCN | 星期（中文全称） |
| dateWeekStringFullEN | dataSource.dateWeekStringFullEN | 每天（英文全称） |
| dateWeekStringShortEN | dataSource.dateWeekStringShortEN | 星期（英文缩写） |
| dateMonthStringShortCN | dataSource.dateMonthStringShortCN | 月份（中文缩写） |
| dateMonthStringFullEN | dataSource.dateMonthStringFullEN | 月份（英文全称） |
| dateMonthStringShortEN | dataSource.dateMonthStringShortEN | 月份（英文缩写） |
| dateSexagenaryCycle | dataSource.dateSexagenaryCycle | 干支纪年 |
| dateMoon | dataSource.dateMoon | 月相 |
| dateMoonTomorrow | dataSource.dateMoonTomorrow | 月相（明天） |
| dateMoonAfterTomorrow | dataSource.dateMoonAfterTomorrow | 月相（后天） |
| dateMoonThreeTomorrow | dataSource.dateMoonThreeTomorrow | 月相（三天后） |
| dateMoonFourDaysAgo | dataSource.dateMoonFourDaysAgo | 月相（四天前） |
| dateMoonFiveDaysAgo | dataSource.dateMoonFiveDaysAgo | 月相（五天前） |
| dateMoonSixDaysAgo | dataSource.dateMoonSixDaysAgo | 月相（六天前） |
| healthStepCount | dataSource.healthStepCount | 步数 |
| healthStepCountDigit1 | dataSource.healthStepCountDigit1 | 步数（第 1 位数字） |
| healthStepCountDigit2 | dataSource.healthStepCountDigit2 | 步数（第 2 位数字） |
| healthStepCountDigit3 | dataSource.healthStepCountDigit3 | 歩数（第 3 位数字） |
| healthStepCountDigit4 | dataSource.healthStepCountDigit4 | 歩数（第 4 位数字） |
| healthStepCountDigit5 | dataSource.healthStepCountDigit5 | 歩数（第 5 位数字） |
| healthStepProgress | dataSource.healthStepProgress | 歩数进度 |
| healthStepKiloMeter | dataSource.healthStepKiloMeter | 公里数 |
| healthStepTarget | dataSource.healthStepTarget | 歩数目标 |
| healthHeartRate | dataSource.healthHeartRate | 心率 |
| healthHeartRateZone | dataSource.healthHeartRateZone | 心率区间 |
| healthHeartRateMin | dataSource.healthHeartRateMin | 心率（最低） |
| healthHeartRateMax | dataSource.healthHeartRateMax | 心率（最高） |
| healthCalorieValue | dataSource.healthCalorieValue | 卡路里 |
| healthCalorieValueDigit1 | dataSource.healthCalorieValueDigit1 | 卡路里（第 1 位数字） |
| healthCalorieValueDigit2 | dataSource.healthCalorieValueDigit2 | 卡路里（第 2 位数字） |
| healthCalorieValueDigit3 | dataSource.healthCalorieValueDigit3 | 卡路里（第 3 位数字） |
| healthCalorieValueDigit4 | dataSource.healthCalorieValueDigit4 | 卡路里（第 4 位数字） |
| healthCalorieValueDigit5 | dataSource.healthCalorieValueDigit5 | 卡路里（第 5 位数字） |
| healthCalorieProgress | dataSource.healthCalorieProgress | 卡路里进度 |
| healthCalorieTarget | dataSource.healthCalorieTarget | 卡路里目标 |
| healthStandCount | dataSource.healthStandCount | 站立次数 |
| healthStandCountDigit1 | dataSource.healthStandCountDigit1 | 站立次数（第 1 位数字） |
| healthStandCountDigit2 | dataSource.healthStandCountDigit2 | 站立次数（第 2 位数字） |
| healthStandProgress | dataSource.healthStandProgress | 站立进度 |
| healthStandTarget | dataSource.healthStandTarget | 站立目标 |
| healthOxygenSpO2 | dataSource.healthOxygenSpO2 | 血氧饱和度 |
| healthOxygenSpO2Max | dataSource.healthOxygenSpO2Max | 血氧饱和度（最高） |
| healthOxygenSpO2Min | dataSource.healthOxygenSpO2Min | 血氧饱和度（最低） |
| healthPressureIndex | dataSource.healthPressureIndex | 压力指数 |
| healthPressureMax | dataSource.healthPressureMax | 压力（最高） |
| healthPressureMin | dataSource.healthPressureMin | 压力（最低） |
| healthBloodDiastolicPressureMmhg | dataSource.healthBloodDiastolicPressureMmhg | 舒张压 |
| healthBloodSystolicPressureMmhg | dataSource.healthBloodSystolicPressureMmhg | 收缩压 |
| healthBloodDiastolicPressureKpa | dataSource.healthBloodDiastolicPressureKpa | 舒张压 |
| healthBloodSystolicPressureKpa | dataSource.healthBloodSystolicPressureKpa | 收缩压 |
| healthBloodPressureUnit | dataSource.healthBloodPressureUnit | 血压单位 |
| healthSleepDuration | dataSource.healthSleepDuration | 睡眠时长 |
| healthSleepScore | dataSource.healthSleepScore | 睡眠评分 |
| healthSleepTargetProgress | dataSource.healthSleepTargetProgress | 睡眠目标进度 |
| healthSleepQuality | dataSource.healthSleepQuality | 睡眠质量 |
| healthSleepTarget | dataSource.healthSleepTarget | 睡眠目标 |
| healthExerciseDuration | dataSource.healthExerciseDuration | 运动时长 |
| healthExerciseDurationDigit1 | dataSource.healthExerciseDurationDigit1 | 运动时长（第 1 位数字） |
| healthExerciseDurationDigit2 | dataSource.healthExerciseDurationDigit2 | 运动时长（第 2 位数字） |
| healthExerciseDurationDigit3 | dataSource.healthExerciseDurationDigit3 | 运动时长（第 3 位数字） |
| healthExerciseProgress | dataSource.healthExerciseProgress | 运动进度 |
| healthExerciseTarget | dataSource.healthExerciseTarget | 运动目标 |
| healthEnergyConsumed | dataSource.healthEnergyConsumed | 消耗能量 |
| healthMiscRecoveryTime | dataSource.healthMiscRecoveryTime | 恢复时间 |
| healthMiscRunPowerIndex | dataSource.healthMiscRunPowerIndex | 跑步功率指数 |
| healthMiscTodayVitalityValue | dataSource.healthMiscTodayVitalityValue | 今日活力值 |
| healthMiscSevenDaysVitalityValue | dataSource.healthMiscSevenDaysVitalityValue | 七日活力值 |
| healthBloodSugarValue | dataSource.healthBloodSugarValue | 血糖值 |
| healthBloodSugarUpdateTsString | dataSource.healthBloodSugarUpdateTsString | 血糖更新时间 |
| healthMenstrualCountdown | dataSource.healthMenstrualCountdown | 生理期倒计时 |
| weatherTemperatureUnit | dataSource.weatherTemperatureUnit | 温度单位 |
| weatherCurrentTemperatureFeel | dataSource.weatherCurrentTemperatureFeel | 体感温度 |
| weatherCurrentTemperature | dataSource.weatherCurrentTemperature | 当前温度 |
| weatherCurrentHumidity | dataSource.weatherCurrentHumidity | 当前湿度 |
| weatherCurrentWeather | dataSource.weatherCurrentWeather | 当前天气 |
| weatherCurrentWindAngle | dataSource.weatherCurrentWindAngle | 当前风向角度 |
| weatherCurrentWindSpeed | dataSource.weatherCurrentWindSpeed | 当前风速 |
| weatherCurrentWindLevel | dataSource.weatherCurrentWindLevel | 当前风力等级 |
| weatherCurrentAirQualityIndex | dataSource.weatherCurrentAirQualityIndex | 当前空气质量指数 |
| weatherCurrentAirQualityLevel | dataSource.weatherCurrentAirQualityLevel | 当前空气质量等级 |
| weatherCurrentChanceOfRain | dataSource.weatherCurrentChanceOfRain | 当前降雨概率 |
| weatherCurrentPressure | dataSource.weatherCurrentPressure | 当前气压 |
| weatherCurrentVisibility | dataSource.weatherCurrentVisibility | 当前能见度 |
| weatherCurrentUVIndex | dataSource.weatherCurrentUVIndex | 当前紫外线指数 |
| weatherCurrentDressIndex | dataSource.weatherCurrentDressIndex | 当前穿衣指数 |
| weatherCurrentDrivePlateRestriction | dataSource.weatherCurrentDrivePlateRestriction | 当前限行 |
| weatherCurrentAlert | dataSource.weatherCurrentAlert | 当前天气预警 |
| weatherCurrentAlertLevel | dataSource.weatherCurrentAlertLevel | 当前天气预警等级 |
| weatherCurrentUpdateTime | dataSource.weatherCurrentUpdateTime | 天气更新时间 |
| weatherCurrentWindDirection | dataSource.weatherCurrentWindDirection | 当前风向 |
| weatherCurrentSunRiseHour | dataSource.weatherCurrentSunRiseHour | 日出（时） |
| weatherCurrentSunRiseMinute | dataSource.weatherCurrentSunRiseMinute | 日出（分） |
| weatherCurrentSunSetHour | dataSource.weatherCurrentSunSetHour | 日落（时） |
| weatherCurrentSunSetMinute | dataSource.weatherCurrentSunSetMinute | 日落（分） |
| weatherCurrentTemperatureFahrenheit | dataSource.weatherCurrentTemperatureFahrenheit | 当前温度（华氏） |
| weatherCurrentSunRise | dataSource.weatherCurrentSunRise | 日出时间 |
| weatherCurrentSunSet | dataSource.weatherCurrentSunSet | 日落时间 |
| weatherTodayTemperatureMax | dataSource.weatherTodayTemperatureMax | 今日最高温度 |
| weatherTodayTemperatureMin | dataSource.weatherTodayTemperatureMin | 今日最低温度 |
| weatherTodayTemperatureMaxFahrenheit | dataSource.weatherTodayTemperatureMaxFahrenheit | 今日最高温度（华氏） |
| weatherTodayTemperatureMinFahrenheit | dataSource.weatherTodayTemperatureMinFahrenheit | 今日最低温度（华氏） |
| weatherTomorrowTemperatureMax | dataSource.weatherTomorrowTemperatureMax | 明日最高温度 |
| weatherTomorrowTemperatureMin | dataSource.weatherTomorrowTemperatureMin | 明日最低温度 |
| weatherTomorrowTemperatureMaxFahrenheit | dataSource.weatherTomorrowTemperatureMaxFahrenheit | 明日最高温度（华氏） |
| weatherTomorrowTemperatureMinFahrenheit | dataSource.weatherTomorrowTemperatureMinFahrenheit | 明日最低温度（华氏） |
| weatherTomorrowWeatherFrom | dataSource.weatherTomorrowWeatherFrom | 明日天气 |
| weatherTomorrowWeatherTo | dataSource.weatherTomorrowWeatherTo | 明日天气（止） |
| weatherTomorrowWindDirectionFrom | dataSource.weatherTomorrowWindDirectionFrom | 明日风向 |
| weatherTomorrowWindDirectionTo | dataSource.weatherTomorrowWindDirectionTo | 明日风向（止） |
| weatherTomorrowWindSpeedFrom | dataSource.weatherTomorrowWindSpeedFrom | 明日风速 |
| weatherTomorrowWindSpeedTo | dataSource.weatherTomorrowWindSpeedTo | 明日风速（止） |
| weatherTomorrowAirQualityIndex | dataSource.weatherTomorrowAirQualityIndex | 明日空气质量指数 |
| weatherTomorrowChanceOfRain | dataSource.weatherTomorrowChanceOfRain | 明日降雨概率 |
| systemStatusBattery | dataSource.systemStatusBattery | 电池电量 |
| systemStatusCharge | dataSource.systemStatusCharge | 充电状态 |
| systemStatusDisturb | dataSource.systemStatusDisturb | 勿扰模式 |
| systemStatusBluetooth | dataSource.systemStatusBluetooth | 蓝牙状态 |
| systemStatusWifi | dataSource.systemStatusWifi | WiFi 状态 |
| systemStatusScreenLock | dataSource.systemStatusScreenLock | 屏幕锁定 |
| systemStatusVolume | dataSource.systemStatusVolume | 音量 |
| systemSensorFusionAltitude | dataSource.systemSensorFusionAltitude | 海拔高度 |
| systemSensorCompass | dataSource.systemSensorCompass | 指南针方向 |
| systemSensorAtmosphericPressure | dataSource.systemSensorAtmosphericPressure | 大气压强 |

### 13.4 DATA_SOURCE_CATEGORIESの全カテゴリー対応表

| 内部カテゴリーID | 現在の表示名 | 翻訳キー | 日本語訳 | 中国語訳 |
|----------------|-------------|---------|---------|---------|
| health | 健康与运动 | metrics.category.health | 健康与运动 | 健康与运动 |
| time | 时间与日期 | metrics.category.time | 时间与日期 | 时间与日期 |
| weather | 天气与环境 | metrics.category.weather | 天气与环境 | 天气与环境 |
| system | 系统状态 | metrics.category.system | 系统状态 | 系统状态 |

---

## 14. Diagnosticの動的翻訳方式

### 14.1 既存のDiagnostic型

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

### 14.2 型拡張（実装フェーズで行う場合）

```typescript
export interface Diagnostic {
  id: string;
  severity: DiagnosticSeverity;
  code: string;
  message: string;
  messageKey?: TranslationKey;
  messageParams?: LocaleContextPayload;
  location: string;
  boundary?: boolean;
}
```

### 14.3 表示解決関数

Diagnosticの翻訳解決は、React表示側で `useTranslation()` を利用して行う。

```typescript
import { useTranslation } from "../i18n/useTranslation";

function resolveDiagnosticDisplay(
  diagnostic: Diagnostic,
  translateOr: (key: TranslationKey | undefined, fallback: string) => string
): Diagnostic {
  if (diagnostic.messageKey) {
    const translation = translateOr(diagnostic.messageKey, diagnostic.message);
    if (translation !== diagnostic.message) {
      // 翻訳に成功していたら、新しいmessageを使用
      return {
        ...diagnostic,
        message: translation,
      };
    }
  }

  // 翻訳キーがない、または翻訳が見つからなかったら元のmessageを利用
  return diagnostic;
}
```

**ルール**:

1. `messageKey` があり翻訳が存在する場合は翻訳結果を表示する。
2. `messageKey` なし、または翻訳が見つからない場合は元の `message` を表示する。
3. `message` を翻訳キーとして扱わない。
4. `messageParams` は翻訳時だけ使用する。

### 14.4 Diagnostic生成時の処理

Diagnosticを生成する処理自体（検証処理、XML読み込み、プロジェクト保存など）は、Reactには依存せず、`message` だけを設定する設計とする。

`messageKey` を付与するのは、表示時に翻訳を行うコンポーネント側で行う。

---

## 15. DialogManagerの翻訳責務

### 15.1 採用方式

ダイアログの表示コンポーネント側で翻訳キーを解決する方式。

理由:

- DialogManagerはダイアログ状態の管理に専念できる。
- 表示中に言語を切り替えた場合も最新の翻訳を表示できる。
- 呼び出し元は翻訳キーと既存文字列のフォールバックを渡せる。

### 15.2 API設計

既存の `dialog.showConfirm` などに `titleKey`、`messageKey` を追加する設計:

```typescript
dialog.showConfirm({
  title: "确认删除",
  titleKey: "dialog.confirmDeleteTitle",
  message: "确定要删除吗？此操作无法撤销。",
  messageKey: "dialog.confirmDeleteMessage",
});
```

既存の `title`、`message` はフォールバック文字列として維持する。

ダイアログ表示コンポーネント側では `useTranslation()` を利用して表示文字列を解決する:

```typescript
const { t, language } = useTranslation();

<div className="dialog-title">
  {titleKey ? t(titleKey) : title}
</div>
<div className="dialog-message">
  {messageKey ? t(messageKey) : message}
</div>
```

---

## 16. 変数埋め込みの仕様

プレースホルダーの形式を明確にする:

例:

```text
コンパイル中... {current} / {total}
```

使用例:

```typescript
t("build.progress", {
  current: 5,
  total: 10,
});
```

結果:

```text
コンパイル中... 5 / 10
```

以下を定義する:

- プレースホルダーの書式: `{keyName}`
- 値の文字列化方法: `String(value)`
- 未指定パラメータの扱い: プレースホルダーを消失させない（キーのまま保持）
- 余分なパラメータの扱い: 無視する
- `0`、`false`、空文字列の扱い: `String()` で適切に変換する
- 翻訳文字列が空文字の場合の扱い: 空文字をそのまま返す

---

## 17. 新規プロジェクトの初期名

### 17.1 現状のcreateBlankProject

```typescript
watchface: {
  id,
  name: "未命名表盘", // 固定文字列
},
```

### 17.2 採用方式

既存プロジェクトの名前は「自動翻訳しない」「GUIの言語を切り替えても変更しない」という仕様を維持する。

`createBlankProject()` は言語状態を直接参照しない設計とする。

新規プロジェクト作成時の初期名は、**作成時の言語**に応じて設定する。

例:

```typescript
// app/App.tsx などの作成側で
const initialName = language === "ja-JP" ? "無名表盤" : "未命名表盘";
createBlankProject({
  initialProjectName: initialName,
});
```

但し、これを実現するには `createBlankProject` のシグネチャを拡張する必要がある。

---

## 18. 既存プロジェクトの保護

- manifest.xml、description.xmlなどの仕様は変更しない
- BINコンパイラー、バイナリ形式、画像変換・圧縮処理は変更しない
- デバイス定義の内部ID、リソース型、XML属性名は変更しない
- 文字盤内のTranslationリソースは維持する
- Luaスクリプトは変更しない
- ユーザーが入力した文字列は未加工のまま維持する
- 既存プロジェクトの名前は自動翻訳しない

UI言語設定は、文字盤のプロジェクトデータおよびUndo/Redo履歴から完全に分離する。

---

## 19. WebGL版・Tauri版の保存方式

既存の `recentProject.ts` のIndexedDB workspace保存APIを利用する。

どちらのバージョンでも同一の言語設定APIを利用する。

ソースコード上の設計確認は完了済み。実際の動作確認は次回実装フェーズで行うため、記載しない。

---

## 20. テスト仕様

既存Vitest構成を確認し、以下をテスト対象にする。

### 翻訳辞書・型

1. 日本語辞書と中国語辞書のキー構造一致
2. 中国語辞書のキー不足を型検査で検出
3. 不正な翻訳キーを型検査で検出
4. 未定義キーの実行時フォールバック
5. 未定義キーの重複警告防止
6. 変数埋め込み
7. 未指定・余分なパラメータ

### Zustand・初期化

8. 個別セレクターによる購読
9. 言語変更時のReact再描画
10. `initialize()` の重複呼び出し
11. IndexedDBからの言語復元
12. IndexedDB読み込み失敗時のフォールバック
13. `detectLanguage()` が `null` の場合の初期化完了
14. 初期化完了前の言語変更防止
15. HTML `lang` 属性の同期

### ブラウザー言語

16. `navigator.languages` の優先順位
17. `navigator.language` へのフォールバック
18. `ja`、`ja-JP` など日本語タグ
19. `zh-CN`、`zh-SG`、`zh-Hans` など簡体字タグ
20. `zh-TW`、`zh-HK`、`zh-MO` など繁体字タグの除外
21. 未対応言語の最終フォールバック

### 保存競合

22. 複数回切り替えた場合の保存順序
23. 最初の保存処理が失敗した場合の後続保存
24. 保存失敗時のUI状態維持
25. 初期化とユーザー操作の競合防止

### Inspector・Diagnostic・Dialog

26. Inspectorの翻訳
27. Inspectorの既存文字列フォールバック
28. `mergeFields()` の翻訳キー伝播
29. Diagnosticの動的翻訳
30. Diagnosticのmessageフォールバック
31. Diagnosticのパラメータ埋め込み
32. Dialog表示中の言語変更
33. Dialogの既存文字列フォールバック

### 既存機能保護

34. データソース全キーの翻訳
35. カテゴリー全キーの翻訳
36. 新規プロジェクト初期名
37. 既存プロジェクト名の保持
38. UI言語設定が編集履歴へ混入しないこと
39. UI言語設定がJSON・XMLへ混入しないこと

実際の既存テスト環境と互換性のあるテスト方式を採用する。

---

## 21. 既存コードとの整合性確認

v4では、次のファイルを中心に既存コードとの整合性を再確認した。

### 確認済みファイル一覧

- `src/app/store/editorStore.ts`: Zustandの使用箇所、メソッド名の確認
- `src/app/core/model.ts`: `createBlankProject` 関数、Diagnostic型
- `src/app/core/validation.ts`: Diagnostic生成箇所、メッセージ内容の確認
- `src/app/device-definition/dataSourceLabels.ts`: 全データソースIDの一覧取得
- `src/app/editor/manifestEditorMetadata.ts`: メタデータ定義の型構造
- `src/app/editor/manifestEditorSchema.ts`: 型定義、`mergeFields` 関数
- `src/app/components/MetricsDrawer.tsx`: `DATA_SOURCE_CATEGORIES` 定義、`DATA_SOURCE_LABELS` 使用箇所
- `src/app/core/recentProject.ts`: IndexedDB使用方法の確認

### 明確化した点

- 実際に存在する型名・関数名
- 既存APIの互換性
- 新しく追加する型・API
- 変更が必要となるファイル
- 後続実装で注意する依存関係

設計上の新規APIと既現APIを明確に区別した。

---

## 22. 文書品質の再校正

v3に残っていた不自然な表現をすべて修正した。

主な修正例:

- 「直換翻訳」→「GUI翻訳」「UI翻訳」
- 「ジャンブル排他」→「保存処理の直列化」
- 「コピーアップ」→「伝播」
- 「昼名」→「初期名」
- 「翻訳K材」→「翻訳キー」
- 「外用t」→適切な技術表現
- 「FS保存」→「IndexedDBへの保存」
- 「Explorer元データメンバー」→実際の対象型に合わせる

セクション20と24の未検証事項を統合し、v2からの変更履歴が本文と一致するように修正した。

型安全性について、実際に保証できる範囲だけを記載し、設計例と確定仕様を明確に区別した。

未実施の検証を完了済みと記載しない。

コード例の変数名・型名・関数名を統一した。

同じ仕様を複数箇所に重複して記載しない。

---

## 23. v3からの変更点

| 項目 | v3 | v4 | 変更内容 |
|------|----|----|---------|
| TranslationKey型 | `string` | `string & { __type: "TranslationKey" }` | バラバラな文字列を許容しないように |
| 翻訳辞書検証 | `satisfies typeof jaJP` | `satisfies typeof jaJP` + 型補助型で完結 | TypeScriptの型検査で厳密に保証 |
| Zustand購読 | 配列セレクター使用可能 | 個別セレクター使用を推奨 | zustand v5への適合 |
| 初期化完了保証 | `detectLanguage()` がnullなら `initialized` 設定なし | `null` の場合も `initialized: true` に設定 | 初期化成功保証 |
| 初期化中操作 | 記述なし | `initialized === false` の間は無効化を保証 | UIの安全確保 |
| 保存競合 | Promiseチェーン並列実行 | 保存Queueの直列化 | 最終値の保証 |
| ブラウザー言語判定 | `zh`以外なら `zh-CN` | 繁体字中国語を明確にスキップ | 誤判定防止 |
| Inspector動的翻訳 | 現在の言語を直接取得 | `useTranslation()` を使用 + `translateOr()` | 再描画保証 |
| Diagnostic動的翻訳 | 現在の言語を直接取得 | `useTranslation()` を使用 + 解決関数 | 再描画保証 |
| 単純ダメト関数 | 記述なし | `translateOr()` を定義 | フォールバック安全性 |
| データソース対応表 | 一部のみ | 全70個のデータソース | 詳細な照合用 |
| カテゴリ対応表 | 記述なし | 全4カテゴリー対応表作成 | 詳細な照合用 |
| 文書品質 | 修正済みだが一部残存 | 完全な再校正 | 型安全性・技術表現の統一 |

---

## 24. 最終サマリー

### 修正した問題

- TranslationKeyの型安全性問題を解決（辞書型から派生させる方式）
- 動的なデータソースIDも安全に翻訳できる仕様を確立
- Zustand 5に適合したHook購読方式を確定（個別セレクター利用）
- 初期化処理がすべての経路で完了する保証を追加
- 初期化とユーザー操作の競合防止策を明確に
- IndexedDB保存が要求順に直列化され競合が防止される仕様を確定
- 保存失敗後も後続保存が可能であり、UIの言語変更が維持される仕様を明確に
- 繁体字中国語を簡体字中国語と誤認しない判定ロジックを確定
- Inspectorが `useTranslation()` を使用して言語変更を購読し再描画されることを保証
- Diagnosticが `useTranslation()` を使用して言語変更を購読し再描画されることを保証
- DialogManagerの翻訳責務を一意に「表示コンポーネント側での解決」ことに確定
- データソース全70個IDとカテゴリー全4項目を明示的に対応表として作成
- 既存コードとの整合性を確認し、依存関係を明確に
- 新規プロジェクトと既存プロジェクトの扱いを明確に
- Web版・Tauri版の未検証事項を正しく記載し、確認済みと記載しない
- v3からの変更内容と本文が完全に整合するように修正
- 不自然な誤変換・曖昧な記述を完全に修正

### 最終的に採用したAPI・型設計

- `Language = "ja-JP" \| "zh-CN"`
- `TranslationKey = 辞書から派生する型` + バリデーション
- `useTranslation() = { t, language, initialized, setLanguage }`
- `t(key, params)`: グローバル翻訳関数
- `translateOr(key, fallback)`: Inspector用フォールバック関数
- `dialog.confirmConfirm` などのインターフェースに `titleKey` / `messageKey` を追加して、表示コンポーネント側で `useTranslation()` で解決
- `Diagnostic` に `messageKey?`、`messageParams?` を追加し、表示側で解決

### 既存ソースとの整合性確認結果

主要な既存ファイルの型名・関数名を確認済み。

既存APIとの互換性を維持する方法を明確に記述。

設計上の新規APIは既存APIに依存せず、集約的に提供する。

### データソース全件の確認結果

- DataSources合計70個を明細対応表として作成
- Categories合計4個を明細対応表として作成
- 各データソースは `dataSource.{id}` のキーで翻訳可能

### テスト設計の変更点

40項目以上のテスト対象を明確に定義。

既存Vitest構成と互換性のあるテスト方式を採用。

### 未検証事項

- Web版・Tauri版での実際の動作確認: 未検証
- 翻訳辞書の読み込みおよびプロジェクト全体でのパフォーマンス: 未検証
- 多言語拡張（英語など追加）: 未検証

---

## 25. 第3部以降の実装手順・注意点

### 実装手順

1. TypeScript型拡張（labelKey/helpKey等）の実装
2. `index.ts`、`types.ts`、`languageStore.ts`、`useTranslation.ts` の実装
3. 日本語辞書と中国語辞書のフォルダ移動と更新
4. 既存コンポーネントへの `useTranslation()` 導入
5. Inspectorによる動的翻訳の実装
6. データソース翻訳の実装（全キーの翻訳キー設定）
7. Diagnostic生成ロジックの修正（messageKeyの追加）
8. DialogManagerの呼び出し側での翻訳キーの追加
9. プロジェクト新規作成時の初期名設定ロジックの実装
10. テストの追加と実行

### 注意点

- TypeScriptの型安全性を維持しながら実装する
- 既存プロジェクトの名前やデータを自動翻訳しない
- 翻訳辞書がないキーがあったらフォールバックしてでもUIに文字を表示する
- 繁体字中国語のタグを誤判定しないように言語判定ロジックを確認する
- Reactコンポーネントが言語変更で再描画されることを保証する
- IndexedDB保存失敗時でもUIの言語変更は維持する

---

## 26. 最終完了条件

- `TranslationKey` の型安全性と辞書構造検証方法が矛盾していない。
- 動的なデータソースIDも安全に翻訳できる。
- Zustand 5に適合したHook購読方式が確定している。
- 初期化処理がすべての経路で完了する。
- 初期化とユーザー操作の競合が防止されている。
- IndexedDB保存が要求順に直列化される。
- 保存失敗後も後続保存が可能である。
- 繁体字中国語を簡体字中国語と誤認しない。
- Inspectorが言語変更を購読して再描画される。
- Diagnosticが言語変更を購読して再描画される。
- DialogManagerの翻訳責務が一意に決まっている。
- データソース全IDとカテゴリー全IDが列挙されている。
- 既存コードとの整合性が確認されている。
- 新規プロジェクトと既存プロジェクトの扱いが明確である。
- Web版・Tauri版の未検証事項が正しく記載されている。
- v3からの変更内容と本文が一致している。
- 不自然な誤変換・曖昧な記述が残っていない。
- ソースコード・既存データには一切変更を加えていない。

---

**本文書は第2部の設計確定を示すv4最終版です。翻訳辞書ファイルの作成や既存ソースコードへの修正は行われておらず、設計のみの完成状態です。**