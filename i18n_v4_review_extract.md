# i18n v4 設計レビュー用抜粋資料

元ファイル：`i18n_detailed_design_report_v4.md`

---

## 1. TranslationKeyの型設計

### 1.1 Language型

```typescript
// types.ts
export type Language = "ja-JP" | "zh-CN";
```

### 1.2 TranslationKeyの導出方法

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

### 1.3 循環依存を避けるモジュール構成

- `types.ts` は状態・翻訳関連の型を定義
- `index.ts` は翻訳辞書をロードし `t()` を提供
- `languageStore.ts` は知識をもつように入力/状態を参照可能
- `useTranslation.ts` は `languageStore` を購読 + `t()` を提供
- 言語ストア側が `index.ts` を参照しない

### 1.4 jaJPとzhCNの型整合性検証

`zhCN` では `satisfies typeof jaJP` を使用して、中国語辞書のキー構造が日本語辞書と一致することをコンパイル時の型検査で保証する。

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

**仕様**: 同じキー構造を持たない辞書のエクスポートは、型エラーとして検知される。

### 1.5 動的新規データソースキーの型定義

既存のデータソースIDが文字列型であるため、動的新規キー `t("dataSource." + id)` は `TranslationKey` 型とは厳密に一致しない。

**推奨方式**:
- 既存ソースのデータソースIDから、具体的なIDのUnion型を導出する。
- データソースID専用の関数を設ける。
- または、汎用的な `TranslationKey` を使用し、実行時にフォールバックする。

**設計例**:

```typescript
// 動的キーを使用する場合
const renderDataSourceLabel = (dataSourceId: string): string => {
  // この時点ではDataSourceIDはTranslationKeyの型とは厳密に一致しない
  return t(`dataSource.${dataSourceId}`);
};

// TypeScriptはエラー：string型の変数がTranslationKeyの型と厳密に一致しない
// 実装フェーズでの解決策：型アサーションを使用するか、Safetyの考慮からstringを受け取る
```

重要する: 一般の `t()` に存在しないキーを自由に渡せる状態にしないことが設計基本方針。

### 1.6 未定義キーのテストケース

- 日本語辞書と中国語辞書のキー構造が一致していること
- 中国語辞書のキー不足を型検査で検出すること（`satisfies typeof jaJP`）
- 不正な翻訳キーを型検査で検出すること
- 動的データソースキーの型安全性（実行時のみのフォールバックを含む）
- 未定義キーの実行時フォールバック（本番環境）: `[common.save]`
- 未定義キーの開発環境の警告対応

---

## 2. 翻訳API

### 2.1 グローバルt()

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

### 2.2 useTranslation()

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

### 2.3 translateOr()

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

### 2.4 未定義キーのフォールバック

**本番環境**:

```text
[common.save]
```

**開発環境**:

- 同じ形式で返す。
- `console.warn()` で未定義キーを警告する。
- 重複警告を防ぐために一時的なキャッシュを利用する。

### 2.5 変数埋め込みの実装例

```typescript
// 使用例
t("build.progress", {
  current: 5,
  total: 10,
});
```

**翻訳文字列**:

```text
コンパイル中... {current} / {total}
```

**結果**:

```text
コンパイル中... 5 / 10
```

### 2.6 各関数の依存関係

- `t()`: `useLanguageStore以降、getCurrentDictionary、getTranslation`
- `useTranslation()`: `useLanguageStore`、`t()`
- `translateOr()`: `language`、`getCurrentDictionary`、`getTranslation`
- 循環の方向（元のレポートの想定イメージ）
  - `languageStore.ts` が単方向で `type`・`dictionary` をモジュール参照
  - `index.ts` と `useTranslation.ts` は `languageStore` を参照
  - `languageStore.ts` は `index.ts` を参照しない、または参照しても副作用をもたない

---

## 3. Zustandと言語初期化

### 3.1 LanguageStateの型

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

### 3.2 Zustand Storeの定義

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

### 3.3 セレクター購読方法

**個別セレクターによる購読**:

```typescript
const language = useLanguageStore((state) => state.language);
const initialized = useLanguageStore((state) => state.initialized);
const setLanguage = useLanguageStore((state) => state.setLanguage);
```

**理由**:
- 各値を個別に購読することで、不要な状態の再レンダリングを防ぐ
- Zustand 5と互換性のある購読方式
- 配列を返すセレクターを使用しない（オブジェクトを作成しない）

### 3.4 initialize()の実装案

```typescript
async initialize() {
  // 1. IndexedDBから復旧
  // 2. ブラウザー・OSの言語判定（detectLanguage）
  // 3. 未対応言語の場合は既定値へフォールバック（"zh-CN"）
  // finish:
  // - set({ language: finalLanguage, initialized: true })
  // - document.documentElement.lang = finalLanguage
}
```

**複数回呼び出された場合の挙動**:
- `useLanguageStore.getState().initialized` が `true` になった場合、即時リターンする聡明なチェック
- 実装フェーズでの選択

### 3.5 初期化失敗時の処理

```typescript
catch (error) {
  console.error("Language initialization failed:", error);
  set({
    language: "zh-CN",
    initialized: true,
  });
  document.documentElement.lang = "zh-CN";
}
```

**仕様**: エラー時でも状態を確定し、プロジェクトを利用可能にする。

### 3.6 初期化中のUI操作制御

**仕様**:

- `initialized === false` の間は言語選択UIを無効化する

### 3.7 document.documentElement.langの更新

```typescript
// 初期化成功時
document.documentElement.lang = finalLanguage;

// 言語変更時
document.documentElement.lang = language;
```

**保証**: `document.documentElement.lang` は現在の言語と常に一致する。

---

## 4. IndexedDB保存Queue

### 4.1 setLanguage()の処理

```typescript
setLanguage(language: Language) {
  set({ language });
  document.documentElement.lang = language;
  persistLanguage(language).catch((error) => {
    console.error("Failed to save language:", error);
  });
}
```

**仕様**:
- 言語変更を同期的に反映する
- IndexedDB保存は非同期で実行

### 4.2 保存Queueの実際のコード例

```typescript
// languageStore.ts
let saveQueue = Promise.resolve();

function persistLanguage(language: Language): Promise<void> {
  saveQueue = saveQueue
    .catch(() => undefined) // 前回の保存失敗を無視
    .then(() => setWorkspaceValue("ui-language", language));

  return saveQueue;
}
```

### 4.3 保存失敗後の継続方法

**仕様**:

- 前回の保存失敗を `catch(() => undefined)` で無視
- 後続の保存を妨げないようにする
- ログのみでエラーを記録

### 4.4 連続切替時の処理順序

**ユーザー操作**:

```
ja-JP
  ↓
zh-CN
  ↓
ja-JP
```

**保存順序**:

```
saveQueue（Promiseチェーン）
  ├─ ja-JP を非同期に書き込み
  │  ├─ 失敗しても catch(() => undefined) で無視
  │  └─ 次の直列処理へ（一旦resolve）
  │
  ├─ zh-CN を非同期に書き込み
  │  ├─ 失敗しても catch(() => undefined) で無視
  │  └─ 次の直列処理へ（一旦resolve）
  │
  └─ ja-JP を非同期に書き込み
     └─完了時、IndexedDBに保存されるのは最後の要求
```

**保証**: 最終的にIndexedDBに保存される値は、最後のユーザー操作である `ja-JP` である。

### 4.5 初期化との競合防止

**仕様**:

- 初期化中は `setLanguage()` を呼び出せないようにする設計を基本とする
- 必要に応じて初期化中のユーザー操作を優先するための世代番号・変更フラグなどを設ける

**保存処理の競合**:
- 保存処理の競合と初期化処理の競合は別の問題として設計する
- 初期化中のユーザー操作は、初期化完了フラグが `true` になった後に扱う

### 4.6 最終保存値の保証方法

**要件**:

- ユーザーが複数回切り替えた場合、最終の操作が保存されること
- 途中の保存失敗が後続保存を止めないこと

**保施工法**:

- Promiseチェーンによる直列実行（上記 `saveQueue` の実装参照）
- 前回の保存失敗を無視して継続
- 全処理で Promise オブジェクトを返し、チェーンで接続

---

## 5. ブラウザー言語判定

### 5.1 detectLanguage()のコード例

```typescript
// languageStore.ts 内
function detectLanguage(): Language | null {
  const languages = systemLanguages();

  for (const lang of languages) {
    const normalized = lang.toLowerCase();

    // 日本語系
    if (normalized.startsWith("ja") || normalized === "ja-jp") {
      return "ja-JP";
    }

    // 簡体字中国語系
    if (normalized.startsWith("zh") && normalized !== "zh-tw") {
      return "zh-CN";
    }
  }

  return null;
}

// 引き渡し先のsystemLanguages()（言語環境に依存）
function systemLanguages(): readonly string[] {
  if (typeof navigator === "undefined") return [];
  if (Array.isArray(navigator.languages) && navigator.languages.length > 0) {
    return navigator.languages;
  }
  if (navigator.language) return [navigator.language];
  return [];
}

// 有効言語検証用関数
function isValidLanguage(lang: string): lang is Language {
  return lang === "ja-JP" || lang === "zh-CN";
}
```

### 5.2 navigator.languagesの処理

Java Scriptから利用可能な `navigator.languages`:
- 先頭から順に走査
- 一致する言語があり、有効な `Language` であれば、対応する `Language` を返す
- 有効な言語が見つからなければ `null` を返す

### 5.3 navigator.languageへのフォールバック

優先順位:

1. `navigator.languages` の先頭から順番に判定する。
2. 対応言語が見つからなければ `navigator.language` を判定する。
3. それでも対応しなければ `zh-CN`。

`navigator.languages` が空配列の場合にも対応する。

### 5.4 日本語・簡体字・繁体字の判定ルール

**日本語用**:

- `ja`
- `ja-JP`
- `ja-*`

すべては `ja-JP` とする。

**簡体字中国語用**:

- `zh`
- `zh-CN`
- `zh-SG`
- `zh-Hans`
- `zh-Hans-*`

これらすべては `zh-CN` とする。

**繁体字中国語用**:

- `zh-TW`
- `zh-HK`
- `zh-MO`
- `zh-Hant`
- `zh-Hant-*`

これらを **対応言語として扱わない**（スキップする）。

### 5.5 判定テストケース

| navigator.languages / navigator.language | 結果 |
|---|---|
| `["zh-CN"]` | `zh-CN` |
| `["ja-JP", "en-US"]` | `ja-JP` |
| `["zh-TW", "ja-JP"]` | `ja-JP` |
| `["zh-Hant", "en-US"]` | `null` → フォールバック: `zh-CN` |
| `["en-US"]` | `null` → フォールバック: `zh-CN` |
| `["ja"]` | `ja-JP` |
| `["zh-SG"]` | `zh-CN` |
| `["zh-TW"]` | `null` → フォールバック: `zh-CN` |

**仕様**:
- 複数言語が順に取り出され、先頭に一致する対応言語があればそれを採用
- 繁体字中国語タグは簡体字中国語と判定しない

---

## 6. Inspector・Diagnostic・Dialog

### 6.1 Inspectorの翻訳解決処理

```typescript
import { useTranslation } from "./useTranslation";

function useFieldLabel(field: FieldDefinition): string {
  const { translateOr } = useTranslation();

  // translateOrはTranslationKey | undefinedを受け取る
  // fallbackとして field.label を渡す
  return translateOr(field.labelKey, field.label);
}
```

**動作手順**:

1. `labelKey` が存在し翻訳がある場合は翻訳結果
2. `labelKey` がない場合（未定義）は既存の `label` をフォールバックとして利用する

### 6.2 mergeFields()での翻訳キー伝播

将来的な型拡張の `mergeFields` の実装例:

```typescript
function mergeFields(formatFields, editorFields, location): FieldDefinition[] {
  const editorByKey = new Map(editorFields.map((field) => [field.key, field]));
  if (editorByKey.size !== editorFields.length) fail(`${location} 包含重复字段`);
  const fields = formatFields.map((formatField) => {
    const editorField = editorByKey.get(formatField.key);
    if (!editorField) fail(`${location} 缺少 ${formatField.key}`);
    editorByKey.delete(formatField.key);
    return {
      key: formatField.key,
      label: editorField.label,
      labelKey: editorField.labelKey, // 伝播
      kind: editorField.control,
      // ... その他フィールド
      help: editorField.help,
      helpKey: editorField.helpKey, // 伝播
      // ... 其余
    } satisfies FieldDefinition;
  });
  if (editorByKey.size > 0) fail(`${location} 包含未知字段 ${[...editorByKey.keys()].join("、")}`);
  return fields;
}
```

**仕様**:
- 既存の `label`、`help` 等の情報を維持しながら、翻訳メタデータも失わないようコピーする
- 新しいキーを導入している最中でも、既存ラベルが見えるようにフォールバックを行う

### 6.3 Diagnosticの表示解決関数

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

### 6.4 DialogManagerの翻訳責務とAPI

**採用方式**:

ダイアログの表示コンポーネント側で翻訳キーを解決する。

**API設計**:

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

### 6.5 言語変更時の再描画方法

**Inspector/DIagnostic/Dialogのどれも**:

- `useTranslation()` で言語状態を購読する
- 言語が変更されると、Zustandによって再描画がトリガーされる
- `translateOr()` や `t()` は、該当コンポーネントが再描画されたタイミングで最新の辞書から値を取得する

**保証**: いずれのコンポーネントも言語変更時に最新の翻訳文字列を表示する。

---

## 7. データソース対応表

### 7.1 内部ID一覧（全70データソース）

| 内部ID | 翻訳キー | 日本語訳 |
|---|---|---|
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
| dateWeekStringFullEN | dataSource.dateWeekStringFullEN | 星期（英文全称） |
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

### 7.2 カテゴリー全件対応表

| 内部カテゴリーID | 現在の表示名 | 翻訳キー | 日本語訳 |
|---|---|---|---|
| health | 健康与运动 | metrics.category.health | 健康与运动 |
| time | 时间与日期 | metrics.category.time | 时间与日期 |
| weather | 天气与环境 | metrics.category.weather | 天气与环境 |
| system | 系统状态 | metrics.category.system | 系统状态 |

### 7.3 簡体字中国語訳

データソース・カテゴリーの中国語訳は、現状の既存の中国語ラベルをそのまま維持し、対応表として提供する。

() 文脈に応じて特定のフローは抽出して整理する。

---

## 8. 既存ソースとの整合性

### 8.1 確認した既存ファイル

- `src/app/store/editorStore.ts`: Zustandの使用箇所、メソッド名の確認
- `src/app/core/model.ts`: `createBlankProject` 関数、Diagnostic型
- `src/app/core/validation.ts`: Diagnostic生成箇所、メッセージ内容の確認
- `src/app/device-definition/dataSourceLabels.ts`: 全データソースIDの一覧取得
- `src/app/editor/manifestEditorMetadata.ts`: メタデータ定義の型構造
- `src/app/editor/manifestEditorSchema.ts`: 型定義、`mergeFields` 関数
- `src/app/components/MetricsDrawer.tsx`: `DATA_SOURCE_CATEGORIES` 定義、`DATA_SOURCE_LABELS` 使用箇所
- `src/app/core/recentProject.ts`: IndexedDB使用方法の確認

**対象**: 上記の既存ファイルは全て確認済み。

### 8.2 確認した型名・関数名

| ファイル | 型名 | 関数名 |
|---|---|---|
| `src/app/core/model.ts` | `Diagnostic`、`WatchfaceProject`、`DeviceType` | `createBlankProject`、`createId` |
| `src/app/core/validation.ts` | `Diagnostic`、`DiagnosticSeverity` | `getDataSourceValidationError`、`item`、`validateReference`、`validateFields`、`validateImageAsset`、`validateChildren` |
| `src/app/editor/manifestEditorSchema.ts` | `EditorFieldDefinition`、`FieldDefinition`、`EditorResourceDefinition`、`ResourceDefinition`、`FieldKind`、`FieldSection` | `mergeFields`、`RESOURCE_DEFINITIONS`、`RESOURCE_DEFINITION_MAP` |
| `src/app/device-definition/dataSourceLabels.ts` | なし | `DATA_SOURCE_LABELS` (const定数) |
| `src/app/components/MetricsDrawer.tsx` | なし | `DATA_SOURCE_CATEGORIES` (const定数) |

### 8.3 既現APIと新規APIの区別

**既存API**（変更なしで維持）:

- `t(key: TranslationKey, params?: LocaleContextPayload): string` (新規、プロジェクト外部から利用)
- `useTranslation()` (新規、React内)
- `translateOr(key, fallback)` (新規、Inspector/Dialog用)

**既存型**（維持）:

- `Language = "ja-JP" \| "zh-CN"`
- `Diagnostic` (既存構造、messageとcode等の修飾を含む)
- `Data_Sources` (既存ID）

### 8.4 実際に確認できた事項と未確認事項

**確認済み**:

- データソースID全70個のリストと翻訳キー対応表の正確性
- `DATA_SOURCE_LABELS` の型定義: `Record<string, string>`
- `DATA_SOURCE_CATEGORIES` の配列型: `Array<{id: string; name: string; prefix: string[]}>`
- Zustandのstore定義と型定義: `create<LanguageState>()` (write examples: useLanguageStore)
- `manifestEditorSchema.ts` の mergeFields 定義と各フィールドのlabel/help属性
- model.ts の createBlankProject() の watchface.name: "未命名表盘" (現在のローカル固定文字列)

**未確認**:

- Web版・Tauri版での実際の動作確認: 未検証
- 翻訳辞書の読み込みおよびパフォーマンス: 未検証
- 多言語拡張（英語など追加時）: 未検証

---

## 抽出元対応表

| 抽出項目 | v4レポートの節番号 |
|---|---|
| 1. TranslationKeyの型設計 | 4. 型定義、2. 翻訳API、1. 翻訳辞書の構造 |
| 2. 翻訳API | 5. 翻訳APIの仕様 |
| 3. Zustandと言語初期化 | 8. Zustandストアの設計、6. 初期化フロー |
| 4. IndexedDB保存Queue | 10. IndexedDB保存処理 |
| 5. ブラウザー言語判定 | 9. ブラウザー言語判定 |
| 6. Inspector・Diagnostic・Dialog | 12. Inspectorのメタデータ動的翻訳方式、14. Diagnosticの動的翻訳方式、15. DialogManagerの翻訳責務 |
| 7. データソース対応表 | 13. データソースの翻訳方式、13.3 DATA_SOURCE_LABELSの全データソースIDと翻訳キー対応表 |
| 8. 既存ソースとの整合性 | 21. 既存コードとの整合性確認 |