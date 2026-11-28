# VelaWatchFaceEditor 日本語化指示書 2/6 — i18n詳細設計・実装方式の確定（v5 最終確定版）

## 版次履歴

| 版次 | 日付 | 変更内容 |
|------|------|----------|
| v1 | 2026-11 | 調査レポート（第1部） |
| v2 | 2026-11 | 詳細設計レポート（初期案） |
| v3 | 2026-11 | 修正版（日本語辞書訂正、API一貫性） |
| v4 | 2026-11 | 修正版（型安全性・初期化・保存競合・データソース表） |
| v5 | 2026-11 | **最終確定版**（型定義の技術的誤り修正、データソース166件の実ソース照合、翻訳内容修正、API整合性確定） |

**本書は設計のみを対象とする。ソースコード・翻訳辞書・既存ファイルは一切変更していない。**

---

## 1. 目的と前提条件

### 1.1 目的

第1部の調査に基づき、VelaWatchFaceEditorへ日本語（ja-JP）・簡体字中国語（zh-CN）のUI言語切替を導入するための実装設計を確定する。第3部以降の実装担当者が独自判断せずに作業できる具体性を確保する。

### 1.2 確認済みの実行環境（`src/package.json` より）

| 項目 | バージョン |
|------|-----------|
| zustand | ^5.0.14 |
| react / react-dom | ^19.2.8 |
| typescript | ^7.0.2 |
| vitest | ^4.1.10 |
| jsdom（テスト環境） | ^30.0.1 |

### 1.3 対象リポジトリの構成上の注意

- `package.json` はリポジトリ直下ではなく `src/package.json` に存在する。
- 既存の IndexedDB 保存APIは `src/app/core/recentProject.ts` に存在する。
- 既存の `translationText()` / `watchfaceDisplayName()`（`src/app/core/model.ts`）は文字盤内部の `@Translation` 用であり、**GUI翻訳には流用しない**。

### 1.4 既存データ・既存機能の保護（変更禁止）

manifest.xml / description.xml の仕様、BINコンパイラー、バイナリ形式、画像変換・圧縮、デバイス定義の内部ID、リソース型、XML属性名、データソース内部ID、文字盤内 `@Translation`、Luaスクリプト、ユーザー入力文字列、既存プロジェクト名は変更しない。UI言語設定はプロジェクトデータ・XML・Undo/Redo履歴から完全に分離する。

---

## 2. ディレクトリ構成

```
src/app/i18n/
├── index.ts               # t(), translateOr(), interpolate(), 辞書取得, translateDataSource()
├── types.ts               # Language, LocaleContextPayload, DictionaryShape<T>
├── translationKeys.ts     # DeepKeys<T> と TranslationKey の導出
├── languageStore.ts       # Zustandストア（状態・初期化・永続化）
├── useTranslation.ts      # React Hook
└── locales/
    ├── ja-JP.ts           # 基準辞書 jaJP（as const）
    └── zh-CN.ts           # zhCN（as const satisfies DictionaryShape<typeof jaJP>）
```

`translationKeys.ts` は v5 で追加する補助ファイルである。`TranslationKey` の導出を辞書定義から分離し、循環依存を避ける。

### 2.1 各ファイルの責務

| ファイル | 責務 |
|---|---|
| `types.ts` | `Language`、`LocaleContextPayload`、辞書形状検証用の型 `DictionaryShape<T>`。ランタイム依存なし。 |
| `locales/ja-JP.ts` | 基準辞書 `jaJP`。他の i18n モジュールに依存しない。 |
| `locales/zh-CN.ts` | `zhCN`。`jaJP` の型を参照してキー構造を検証する。 |
| `translationKeys.ts` | `jaJP` から `DeepKeys` で `TranslationKey` を導出する。 |
| `languageStore.ts` | 言語状態（Zustand）。初期化・保存Queue・`setLanguage`。`index.ts` を参照しない。 |
| `index.ts` | 翻訳処理本体。`languageStore` から現在言語を取得。`t()`、`translateOr()`、`interpolate()`、`translateDataSource()`、`translateCategory()` を提供。 |
| `useTranslation.ts` | `languageStore` を購読し、`t` / `translateOr` / `language` / `initialized` / `setLanguage` を返す。 |

---

## 3. モジュール依存関係図

依存はすべて一方向であり、循環参照は発生しない。

```
types.ts  (依存なし)
   ↑
   ├── locales/ja-JP.ts        (依存なし・基準辞書)
   │        ↑
   │   locales/zh-CN.ts        (jaJP の型を参照)
   │        ↑
   │   translationKeys.ts      (jaJP から TranslationKey を導出)
   │
   ├── core/recentProject.ts   (既存。getWorkspaceValue/setWorkspaceValue)
   │        ↑
   │   languageStore.ts        (types + recentProject のみ参照)
   │        ↑
   │   index.ts                (languageStore + locales + translationKeys + device-definition)
   │        ↑
   │   useTranslation.ts       (languageStore + index)
   │
device-definition/dataSourceLabels.ts  (依存なし)
        ↑
   index.ts (translateDataSource)
```

要点:

- `languageStore.ts` は `index.ts` を参照しない（翻訳処理に依存しない）。
- `index.ts` は `languageStore.getState()` で現在言語を取得する。
- `useTranslation.ts` は `languageStore` を購読し、`index.ts` の関数を再公開する。
- `locales/ja-JP.ts` は何にも依存しないため、`translationKeys.ts` と `zh-CN.ts` の双方から安全に参照できる。

---

## 4. 型定義

### 4.1 Language と LocaleContextPayload

```typescript
// types.ts
export type Language = "ja-JP" | "zh-CN";

export type LocaleContextPayload = Record<string, string | number | boolean>;
```

### 4.2 辞書形状検証用の型（v4 の重大な誤りを修正）

v4 は `zhCN ... satisfies typeof jaJP` としていたが、`jaJP` は `as const` のため各値が**文字列リテラル型**（例: `"保存"`）になる。このため `satisfies typeof jaJP` は中国語の異なる文字列（例: `"取消"`）を代入できず、**実際には成立しない**。

v5 では値を `string` に広げた形状型で検証する。

```typescript
// types.ts
export type DictionaryShape<T> = {
  [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends readonly unknown[]
      ? never
      : T[K] extends (...args: never[]) => unknown
        ? never
        : T[K] extends object
          ? DictionaryShape<T[K]>
          : never;
};
```

これにより「キー構造とネストのみ一致」を検証し、値の文字列は自由にできる。

```typescript
// locales/zh-CN.ts
import type { DictionaryShape } from "../types";
import type { jaJP } from "./ja-JP";

export const zhCN = {
  common: { save: "保存", cancel: "取消", delete: "删除", close: "关闭" },
  inspector: { position: "位置", positionX: "X坐标", positionY: "Y坐标", size: "尺寸", alpha: "透明度", color: "颜色" },
  // …（jaJP と同一の全キー。dataSource 166件を含む。省略すると satisfies が失敗する）
} as const satisfies DictionaryShape<typeof jaJP>;
```

- キー不足 → コンパイルエラー
- 基準辞書にない余分なキー → `satisfies` の余剰プロパティ検査でコンパイルエラー
- 値の文字列が異なること自体はエラーにならない

> 注意: `import type { jaJP }` は型位置でのみ使う。`typeof jaJP` を使うため、実装上は `import { jaJP }` を用いる構成でもよい（`translationKeys.ts` と同様）。本設計では型検査の意図を明確にするため型参照として記載する。

---

## 5. DeepKeys による TranslationKey 導出

### 5.1 正しい再帰型

v4 の型はトップレベル値がオブジェクトであるため全キーが `never` になっていた。v5 では以下を採用する。

```typescript
// translationKeys.ts
import { jaJP } from "./locales/ja-JP";

type Join<K extends string, P extends string> = `${K}.${P}`;

export type DeepKeys<T> = {
  [K in keyof T & string]: T[K] extends string
    ? K
    : T[K] extends readonly unknown[]
      ? never
      : T[K] extends (...args: never[]) => unknown
        ? never
        : T[K] extends object
          ? Join<K, DeepKeys<T[K]>>
          : never;
}[keyof T & string];

export type TranslationKey = DeepKeys<typeof jaJP>;
```

### 5.2 保証内容

| 要件 | 実現方法 |
|---|---|
| ネストしたキーを取得 | `Join<K, DeepKeys<T[K]>>` の再帰 |
| 文字列の葉だけをキー化 | `T[K] extends string ? K` |
| 配列・関数を除外 | `readonly unknown[]` / 関数型の分岐で `never` |
| 空オブジェクトの安全な扱い | `DeepKeys<{}>` は `never`、`Join<K, never>` は `never` となり当該キーは消える |
| ドット区切りの生成 | テンプレートリテラル型（ユニオンは分配される） |

例: `{ common: { save: "保存" }, inspector: { position: "位置" } }` から
`"common.save" | "inspector.position"` が導出される。

### 5.3 型安全性のテスト（コンパイル時）

```typescript
// 有効
t("common.save");
t("inspector.position");
// 無効（コンパイルエラー）
// t("common.svae");
// t("unknown.value");
```

`t()` の引数を `string` に広げてはならない。

---

## 6. 動的データソースIDの型設計

### 6.1 問題

`t(\`dataSource.${id}\`)` は `id: string` のとき `TranslationKey` と一致せず、型アサーションで回避すると `t()` 全体の型安全性が崩れる。

### 6.2 採用方針

`DATA_SOURCE_LABELS` を `as const` にして ID のリテラルユニオンを導出する。

```typescript
// device-definition/dataSourceLabels.ts（変更後の設計）
export const DATA_SOURCE_LABELS = {
  timeHour: "小时",
  // … 全166件（第22節の対応表と一致）
} as const;

export type DataSourceId = keyof typeof DATA_SOURCE_LABELS;
```

> 既存は `Record<string, string>` 注釈付き。`as const` に変更すると任意文字列での添字アクセスが型エラーになるため、**直接添字している3ファイルを移行する**（第23節）。`Object.entries` はそのまま動作する。

### 6.3 専用翻訳関数

```typescript
// index.ts
import { DATA_SOURCE_LABELS, type DataSourceId } from "../device-definition/dataSourceLabels";
import { jaJP } from "./locales/ja-JP";
import type { TranslationKey } from "./translationKeys";

// 全データソースキーが基準辞書に存在することをコンパイル時に強制する。
// 不足があると AssertNever の制約違反になり、型エラーになる。
// 型検査専用のため実行時コードは生成されない（noUnusedLocals 対策で export する）。
type AssertNever<T extends never> = T;
export type DataSourceKeysAssertion = AssertNever<
  Exclude<DataSourceId, keyof typeof jaJP.dataSource>
>;

export function translateDataSource(id: DataSourceId): string {
  return translateOr(`dataSource.${id}` as TranslationKey, DATA_SOURCE_LABELS[id]);
}

export function translateDataSourceUnknown(id: string): string {
  return Object.prototype.hasOwnProperty.call(DATA_SOURCE_LABELS, id)
    ? translateDataSource(id as DataSourceId)
    : id;
}
```

- 既知ID: 辞書の翻訳。辞書に無ければ既存ラベルへフォールバック。
- 未知ID: IDそのものを表示（`[dataSource.xxx]` やクラッシュを避ける）。
- `AssertNever<Exclude<...>>` により、166件の `dataSource.*` キーが辞書に揃っていない場合はコンパイルエラーになる（型検査専用の export とし、`noUnusedLocals` に抵触する実行時変数は作らない）。
- `translateOr()` へ渡す直前の `as TranslationKey` は、上記の静的検査が通っている場合にのみ安全である。
- 内部IDの表現は変更しない。

### 6.4 `t(key) || fallback` を使わない

`t()` は未定義時に `[key]` という非空文字列を返すため、`t(key) || fallback` は常に `t()` の結果になり誤動作する。翻訳の有無は `getTranslation()` の戻り値 `string | undefined` で厳密に判定する。

---

## 7. グローバル `t()`

```typescript
// index.ts
import { useLanguageStore } from "./languageStore";
import { jaJP } from "./locales/ja-JP";
import { zhCN } from "./locales/zh-CN";
import type { TranslationKey } from "./translationKeys";
import type { Language, LocaleContextPayload } from "./types";

function dictionaryFor(language: Language) {
  return language === "ja-JP" ? jaJP : zhCN;
}

export function getTranslation(
  dictionary: unknown,
  key: string,
): string | undefined {
  let node: unknown = dictionary;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

export function interpolate(
  template: string,
  params?: LocaleContextPayload,
): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name)
      ? String(params[name])
      : match,
  );
}

const warnedKeys = new Set<string>();
function warnMissing(key: string): void {
  if (!import.meta.env.DEV) return;
  if (warnedKeys.has(key)) return;
  warnedKeys.add(key);
  console.warn(`[i18n] Missing translation key: ${key}`);
}

export function t(
  key: TranslationKey,
  params?: LocaleContextPayload,
): string {
  const language = useLanguageStore.getState().language;
  const translation = getTranslation(dictionaryFor(language), key);
  if (translation !== undefined) return interpolate(translation, params);
  warnMissing(key);
  return `[${key}]`;
}
```

仕様:

- 呼び出しごとに `getState()` で最新言語を取得（キャッシュしない）。
- React Hook を内部で呼ばない。同期関数。
- 未定義キーは `[key]` を返し、開発時のみ重複なしで警告。
- 空文字列の翻訳は `""` をそのまま返す（`undefined` と区別）。

---

## 8. `translateOr()`

```typescript
// index.ts
export function translateOr(
  key: TranslationKey | undefined,
  fallback: string,
  params?: LocaleContextPayload,
): string {
  if (key === undefined) return fallback;
  const language = useLanguageStore.getState().language;
  const translation = getTranslation(dictionaryFor(language), key);
  if (translation !== undefined) return interpolate(translation, params);
  warnMissing(key);
  return fallback;
}
```

仕様:

1. `key === undefined` → `fallback`。
2. 辞書に存在 → 補間して翻訳を返す。
3. 辞書に存在しない → `fallback`（`[key]` は返さない）。
4. 空文字列の翻訳 → `""` を返す。
5. `fallback` が空文字でも可。
6. `params` は `t()` と同じ補間規則。
7. 警告は `t()` と共通の重複防止。
8. 呼び出し時点の最新言語を参照。

v4 の `translateOr` は `language` 未定義の参照があり成立していなかった。v5 では `useLanguageStore.getState().language` を関数内で取得する。

---

## 9. `useTranslation()`

```typescript
// useTranslation.ts
import { useLanguageStore } from "./languageStore";
import { t, translateOr } from "./index";

export function useTranslation() {
  const language = useLanguageStore((state) => state.language);
  const initialized = useLanguageStore((state) => state.initialized);
  const setLanguage = useLanguageStore((state) => state.setLanguage);

  return { t, translateOr, language, initialized, setLanguage };
}
```

- 返却値に **`translateOr` を含む**（v4 の不整合を解消）。
- `language` / `initialized` / `setLanguage` は**個別セレクター**で購読（Zustand 5 対応）。
- `t` / `translateOr` はモジュールスコープの安定した関数参照をそのまま返す（毎レンダーで新しい関数を作らない）。言語の再描画は `language` の購読で発生する。

> Zustand 5 ではオブジェクトを返すセレクターは参照が毎回変わるため再描画を招く。`useShallow`（`zustand/react/shallow`）は本プロジェクトで未使用であり、複数値をまとめる必要がある場合のみ導入を検討する。本設計は個別購読で統一する。

---

## 10. 翻訳未定義時の処理

| 関数 | 未定義時の戻り値 | 開発時警告 |
|---|---|---|
| `t()` | `[common.save]` 形式 | あり（重複なし） |
| `translateOr()` | 呼び出し元の `fallback` | あり（重複なし） |
| `translateDataSource()` | 既存 `DATA_SOURCE_LABELS[id]` | あり（`translateOr` 経由） |
| `translateDataSourceUnknown()` | 未知IDはID文字列 | なし（未知IDは警告対象外） |

空文字列は「未定義」ではなく有効な翻訳として扱う。

---

## 11. 変数埋め込み

- プレースホルダー形式: `{name}`（`\w+`）。
- 値の文字列化: `String(value)`。
- 未指定パラメータ: プレースホルダーをそのまま残す（文字列を消失させない）。
- 余分なパラメータ: 無視。
- `0` / `false` / `""`: `String()` により `"0"` / `"false"` / `""` に変換。
- テンプレートが空文字: 空文字を返す。

例:

```typescript
// jaJP: "build": { "progress": "コンパイル中... {current} / {total}" }
t("build.progress", { current: 5, total: 10 }); // "コンパイル中... 5 / 10"
```

---

## 12. Zustand ストアの型定義

```typescript
// languageStore.ts
import { create } from "zustand";
import { getWorkspaceValue, setWorkspaceValue } from "../core/recentProject";
import type { Language } from "./types";

export interface LanguageState {
  language: Language;
  initialized: boolean;
  setLanguage: (language: Language) => void;
  initialize: () => Promise<void>;
}

const initialState: Pick<LanguageState, "language" | "initialized"> = {
  language: "zh-CN",
  initialized: false,
};
```

v4 の `satisfies LanguageState` は必須アクション欠落で型エラーになるため、`Pick<...>` で状態部分のみを型付けする。`setInitialized` は定義せず、初期化完了は `initialize()` 内の単一 `set()` で行う。

---

## 13. 初期化Promiseと多重実行対策

```typescript
let initializationPromise: Promise<void> | null = null;

export const useLanguageStore = create<LanguageState>((set, get) => ({
  ...initialState,

  initialize: () => {
    if (initializationPromise) return initializationPromise;
    initializationPromise = (async () => {
      let language: Language = "zh-CN";

      try {
        let fromStorage = false;

        try {
          const saved = await getWorkspaceValue<Language>("ui-language");
          if (isValidLanguage(saved)) {
            language = saved;
            fromStorage = true;
          } else if (saved !== undefined && import.meta.env.DEV) {
            console.warn(`[i18n] Invalid stored language: ${String(saved)}`);
          }
        } catch (error) {
          // IndexedDB 障害でもブラウザー判定へ進む
          if (import.meta.env.DEV) console.warn("[i18n] Failed to read language:", error);
        }

        if (!fromStorage) {
          language = detectLanguage() ?? "zh-CN";
        }
      } finally {
        // detectLanguage 等が万一失敗しても initialized を確定させる
        set({ language, initialized: true });
        syncHtmlLang(language);
      }
    })();

    return initializationPromise;
  },

  setLanguage: (language) => {
    if (!get().initialized) {
      if (import.meta.env.DEV) console.warn("[i18n] setLanguage ignored before initialization");
      return;
    }
    set({ language });
    syncHtmlLang(language);
    void persistLanguage(language).catch((error) => {
      console.error("[i18n] Failed to save language:", error);
    });
  },
}));

function isValidLanguage(value: unknown): value is Language {
  return value === "ja-JP" || value === "zh-CN";
}

function syncHtmlLang(language: Language): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = language;
  }
}
```

初期化の挙動:

| 状況 | 挙動 |
|---|---|
| 初回呼び出し | 初期化を開始し Promise を保持 |
| 初期化中の再呼び出し | 同じ Promise を返す（二重実行しない） |
| 初期化完了後の再呼び出し | 保持済み Promise（解決済み）を返す |
| 失敗時 | 内部で捕捉し `zh-CN` + `initialized: true` に確定（再試行は行わない） |

---

## 14. IndexedDB復旧と失敗時の処理

処理順序（`initialize()` 内）:

1. `getWorkspaceValue<Language>("ui-language")` を読む。
2. 読み取り失敗 → 警告のみ。ブラウザー判定へ進む。
3. 値が有効 → 採用（ブラウザー判定をスキップ）。
4. 値が不正 → 警告。ブラウザー判定へ進む。
5. ブラウザー判定が `null` → `zh-CN`。
6. 全経路で `initialized: true`。
7. `document.documentElement.lang` を確定言語へ同期（DOM非存在時はスキップ）。

**IndexedDB障害のみを理由に日本語環境で中国語へ固定されない。**

### 14.1 既存保存APIの実態（確認済み）

`src/app/core/recentProject.ts`:

```typescript
export async function getWorkspaceValue<T>(key: string): Promise<T | undefined>
export async function setWorkspaceValue<T>(key: string, value: T): Promise<void>
```

- 保存領域: IndexedDB `mi-watchface-editor` / ストア `workspace`。
- **削除用のエクスポート関数は存在しない**（内部で `store.delete` を使う箇所はあるが公開APIではない）。したがって「削除APIで不正値を消す」設計は行わない。不正値は無視し、以後の正常保存で上書きされる。

---

## 15. 初期化中の操作制御

- `initialized === false` の間、言語選択UIを無効化する。
- アプリは `initialized` 完了まで最小限のローディング表示を出し、本体操作を開始しない。
- Store 側でも `setLanguage()` は `initialized === false` のとき無視する（UI無効化だけに依存しない）。
- これにより「初期化結果がユーザー選択を上書きする」競合を防ぐ。
- 非Reactコードから初期化前に `setLanguage()` が呼ばれた場合も、上記のガードで無視される（警告のみ）。

---

## 16. 保存Queueの実装仕様

```typescript
// languageStore.ts
let saveQueue: Promise<void> = Promise.resolve();

function persistLanguage(language: Language): Promise<void> {
  const currentSave = saveQueue
    .catch(() => undefined)          // 前回失敗を無視して継続
    .then(() => setWorkspaceValue("ui-language", language));

  saveQueue = currentSave.catch(() => undefined); // 内部Queueは失敗後も継続
  return currentSave;                 // 呼び出し元は個別にエラー処理可能
}
```

### 16.1 保証範囲（v4 の記述を正確化）

| 種別 | 保証内容 |
|---|---|
| UI状態 | 最後にユーザーが選んだ言語が画面へ同期反映される（保存完了を待たない） |
| 実行順序 | 保存処理は呼び出し順に直列実行される |
| 永続化（成功時） | **最後の保存が成功した場合**、IndexedDB には最後の操作言語が保存される |
| 永続化（失敗時） | **最後の保存が失敗した場合、IndexedDB の値が最後の操作と一致することは保証しない**（直前の成功値が残り得る） |

Queue が保証するのは「実行順序」であり、「最後の保存成功」ではない。この区別を明記する。

### 16.2 必須動作

- 画面反映は同期、保存は非同期。
- 途中の失敗が後続保存を止めない。
- 失敗しても画面の言語を戻さない。
- 失敗はログに記録し、呼び出し元でも捕捉可能。

### 16.3 初期化との競合

- 初期化中は `setLanguage()` を Store 側で拒否する（第15節）。
- したがって初期化完了前に保存Queueが走ることはない。
- 保存Queueの競合と初期化の競合は別問題として扱う。

---

## 17. ブラウザー言語判定

### 17.1 問題（v4）

`normalized.startsWith("zh") && normalized !== "zh-tw"` では `zh-HK` / `zh-MO` / `zh-Hant` 等を誤って `zh-CN` と判定する。また `navigator.languages` が全滅した場合に `navigator.language` を再確認していなかった。

### 17.2 判定仕様

候補順:

1. `navigator.languages` を先頭から順に判定。
2. 一致なし → `navigator.language` を判定。
3. それでもなし → `zh-CN`。

言語タグは `-` / `_` を正規化し、小文字化してサブタグを分解する。

| 入力 | 判定 |
|---|---|
| `ja` / `ja-JP` / `ja-jp` / `ja-Hira` | `ja-JP` |
| `zh` / `zh-CN` / `zh-SG` / `zh-Hans` / `zh-Hans-SG` | `zh-CN` |
| `zh-TW` / `zh-HK` / `zh-MO` / `zh-Hant` / `zh-Hant-TW` | スキップ |
| `en-US` など | スキップ |

### 17.3 実装

```typescript
// languageStore.ts
function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/_/g, "-");
}

function matchLanguage(tag: string): Language | null {
  const parts = normalizeTag(tag).split("-").filter(Boolean);
  const primary = parts[0];
  if (!primary) return null;

  if (primary === "ja") return "ja-JP";

  if (primary === "zh") {
    const rest = parts.slice(1);
    // 繁体字・繁体地域はスキップ
    if (rest.includes("hant")) return null;
    if (rest.includes("tw") || rest.includes("hk") || rest.includes("mo")) return null;
    // 簡体字として扱う
    if (rest.length === 0) return "zh-CN";
    if (rest.includes("hans")) return "zh-CN";
    if (rest.includes("cn") || rest.includes("sg")) return "zh-CN";
    return null; // 上記以外の zh-* は対応外
  }

  return null;
}

function detectLanguage(): Language | null {
  if (typeof navigator === "undefined") return null;

  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [];

  for (const tag of candidates) {
    const match = matchLanguage(tag);
    if (match) return match;
  }

  if (navigator.language) {
    const match = matchLanguage(navigator.language);
    if (match) return match;
  }

  return null;
}
```

判定テスト:

| 入力 | 期待 |
|---|---|
| `["ja-JP","en-US"]` | `ja-JP` |
| `["zh-CN"]` | `zh-CN` |
| `["zh-TW","ja-JP"]` | `ja-JP` |
| `["zh-Hant","en-US"]` | `null` → 最終 `zh-CN` |
| `["en-US"]`（`navigator.language=en-US`） | `null` → 最終 `zh-CN` |
| `["en-US"]`（`navigator.language=ja-JP`） | `ja-JP`（`navigator.language` フォールバック） |
| `[]`（`navigator.language=zh-SG`） | `zh-CN` |

---

## 18. HTML `lang` 属性の同期

- `syncHtmlLang(language)` が `document.documentElement.lang = language` を設定（`typeof document !== "undefined"` ガード）。
- 初期化確定時と `setLanguage` 時に呼ぶ。
- `src/index.html` の初期値 `lang="zh-CN"` はそのまま残し、初期化完了時に実際の言語へ上書きする。初期化完了までローディング表示を出すことで、中国語→日本語へのちらつきを防ぐ。
- ページタイトルは `App` が `language` を購読し、`useEffect` で `document.title = t("app.title")` に更新する（翻訳キーを追加）。初期化時と言語変更時の両方で追従する。`<meta name="description">` は実行時UIではないため今回は対象外とし、原文を維持する。

---

## 19. Inspector の動的翻訳

### 19.1 型拡張

`src/app/editor/manifestEditorSchema.ts` の既存型を確認済み。拡張は任意プロパティの追加であり、既存必須項目は変更しない。

```typescript
// 既存 EditorFieldDefinition に追加
labelKey?: TranslationKey;
helpKey?: TranslationKey;

// 既存 EditorResourceDefinition に追加
labelKey?: TranslationKey;
groupKey?: TranslationKey;
descriptionKey?: TranslationKey;

// 既存 FieldDefinition に追加
labelKey?: TranslationKey;
helpKey?: TranslationKey;

// 既存 ResourceDefinition に追加
labelKey?: TranslationKey;
groupKey?: TranslationKey;
descriptionKey?: TranslationKey;
```

### 19.2 `mergeFields()` の伝播

既存 `mergeFields()` は `label` / `help` をコピーしている。以下を追加して翻訳キーを失わないようにする。

```typescript
return {
  key: formatField.key,
  label: editorField.label,
  labelKey: editorField.labelKey,   // 追加
  kind: editorField.control,
  // …既存項目…
  help: editorField.help,
  helpKey: editorField.helpKey,     // 追加
  // …
} satisfies FieldDefinition;
```

リソース型レベルの `label` / `group` / `description` は `mergeFields()` ではなく `RESOURCE_DEFINITIONS` の `map` 内でコピーされているため、そちらにも追加する。

```typescript
return {
  type: format.type,
  label: editor.label,
  labelKey: editor.labelKey,             // 追加
  group: editor.group,
  groupKey: editor.groupKey,             // 追加
  description: editor.description,
  descriptionKey: editor.descriptionKey, // 追加
  // …
};
```

`DESCRIPTION_FIELDS` は `DESCRIPTION_EDITOR_FIELDS as unknown as FieldDefinition[]` でキャストされるため、メタデータにキーを追加すればそのまま通過する（`mergeFields` を通らない点に注意）。

### 19.3 Inspector での解決

```typescript
const { translateOr } = useTranslation();

const label = translateOr(field.labelKey, field.label);
const help = field.helpKey
  ? translateOr(field.helpKey, field.help ?? "")
  : field.help;
```

- 翻訳キーがあり辞書にあれば翻訳。
- なければ既存 `label` / `help` をフォールバック。
- `useTranslation()` 購読により言語変更で再描画。

---

## 20. Diagnostic の動的翻訳

### 20.1 型

```typescript
export interface Diagnostic {
  id: string;
  severity: DiagnosticSeverity;
  code: string;
  message: string;                       // 既存。フォールバックとして保持
  messageKey?: TranslationKey;           // 追加
  messageParams?: LocaleContextPayload;  // 追加
  location: string;
  boundary?: boolean;
}
```

`code` / `id` / `severity` / `location` は変更しない。

### 20.2 生成側

Diagnostic を生成する時点で `messageKey` と `messageParams` を設定する（翻訳自体は生成側で行わない）。`message` は既存の中国語文言をそのまま残す。

```typescript
diagnostics.push({
  ...item("error", "missing-attribute", `缺少必填属性 ${field.key}`, location),
  messageKey: "diagnostics.missing-attribute",
  messageParams: { field: field.key },
});
```

### 20.3 表示解決（原文を上書きしない）

```typescript
export interface DiagnosticDisplayInfo {
  diagnostic: Diagnostic;
  displayedMessage: string;
}

export function resolveDiagnosticDisplay(
  diagnostic: Diagnostic,
  translateOr: (key: TranslationKey | undefined, fallback: string, params?: LocaleContextPayload) => string,
): DiagnosticDisplayInfo {
  return {
    diagnostic,
    displayedMessage: translateOr(
      diagnostic.messageKey,
      diagnostic.message,
      diagnostic.messageParams,
    ),
  };
}
```

- 元の `Diagnostic.message` を変更しない（言語切替を繰り返しても原文が残る）。
- 表示コンポーネントは `useTranslation()` を購読し、言語変更で再解決する。
- `message` を翻訳キーとして扱わない（`t(messageKey ?? message)` は禁止）。

### 20.4 診断コード → messageKey 対応表

命名規則: `diagnostics.<code>`。`message` は常にフォールバックとして保持する。

**`src/app/core/validation.ts`（47件）**

| code | 重大度 | messageKey | params |
|---|---|---|---|
| invalid-data-source | error | diagnostics.invalid-data-source | field |
| odd-length-data-source | error | diagnostics.odd-length-data-source | field |
| unknown-data-source | error | diagnostics.unknown-data-source | value |
| unsupported-device-data-source | error | diagnostics.unsupported-device-data-source | device, value |
| invalid-reference-syntax | error | diagnostics.invalid-reference-syntax | field |
| missing-reference | error | diagnostics.missing-reference | field, value |
| wrong-reference-type | error | diagnostics.wrong-reference-type | field, expected, actual |
| unknown-manifest-attribute | error | diagnostics.unknown-manifest-attribute | target, key |
| unknown-manifest-tag | error | diagnostics.unknown-manifest-tag | type, tag |
| unknown-manifest-extension | error | diagnostics.unknown-manifest-extension | xml |
| unsupported-device-attribute | error | diagnostics.unsupported-device-attribute | device, target, key |
| unverified-manifest-value | error | diagnostics.unverified-manifest-value | device, target, key, value |
| missing-attribute | error | diagnostics.missing-attribute | field |
| field-not-applicable | error | diagnostics.field-not-applicable | field, condition |
| invalid-number | error | diagnostics.invalid-number | field |
| number-too-small | error | diagnostics.number-too-small | field, min |
| number-too-large | error | diagnostics.number-too-large | field, max |
| invalid-option | error | diagnostics.invalid-option | field, value |
| invalid-boolean | error | diagnostics.invalid-boolean | field |
| invalid-color | error | diagnostics.invalid-color | field |
| invalid-pattern | error | diagnostics.invalid-pattern | field |
| invalid-image-extension | error | diagnostics.invalid-image-extension | path |
| missing-asset | error | diagnostics.missing-asset | path |
| unsupported-device-resource | error | diagnostics.unsupported-device-resource | device, type |
| missing-name | error | diagnostics.missing-name | — |
| image-array-size-mismatch | error | diagnostics.image-array-size-mismatch | — |
| indexed8-color-check | info | diagnostics.indexed8-color-check | — |
| insufficient-digit-images | error | diagnostics.insufficient-digit-images | — |
| missing-decimal-image | warning | diagnostics.missing-decimal-image | — |
| unsorted-params | warning | diagnostics.unsorted-params | — |
| too-many-params | error | diagnostics.too-many-params | — |
| missing-recolor-table | error | diagnostics.missing-recolor-table | name? |
| recolor-target-not-enabled | warning | diagnostics.recolor-target-not-enabled | ref |
| invalid-color-table | error | diagnostics.invalid-color-table | key |
| duplicate-table-color | error | diagnostics.duplicate-table-color | key |
| cyclic-composite-reference | error | diagnostics.cyclic-composite-reference | path |
| device-width-mismatch | error | diagnostics.device-width-mismatch | width |
| device-height-mismatch | error | diagnostics.device-height-mismatch | height |
| invalid-canvas | error | diagnostics.invalid-canvas | — |
| invalid-canvas-radius | error | diagnostics.invalid-canvas-radius | — |
| unknown-color-group | error | diagnostics.unknown-color-group | name |
| missing-first-color-group | error | diagnostics.missing-first-color-group | name, color |
| duplicate-resource-name | error | diagnostics.duplicate-resource-name | name |
| missing-normal-theme | error | diagnostics.missing-normal-theme | — |
| invalid-aod-count | error | diagnostics.invalid-aod-count | — |
| missing-theme-preview | warning | diagnostics.missing-theme-preview | — |
| unused-asset | info | diagnostics.unused-asset | path |

> `field.patternErrorCode` はフォーマット定義側の任意コードを注入する。これらは `diagnostics.<patternErrorCode>` を辞書に追加するか、`messageKey` 未設定で既存 `message` にフォールバックさせる（未対応コードは原文表示）。

**`src/app/core/xml.ts`（9件）**

| code | 重大度 | messageKey | params |
|---|---|---|---|
| unsupported-attribute | warning | diagnostics.unsupported-attribute | name |
| unsupported-resource | warning | diagnostics.unsupported-resource | type |
| unsupported-child | warning | diagnostics.unsupported-child | type, tag |
| unsupported-theme-child | warning | diagnostics.unsupported-theme-child | tag |
| unsupported-root-child | warning | diagnostics.unsupported-root-child | tag |
| invalid-xml | error | diagnostics.invalid-xml | detail |
| invalid-root | error | diagnostics.invalid-root | root |
| duplicate-resources | error | diagnostics.duplicate-resources | — |
| missing-resources | error | diagnostics.missing-resources | — |

**`src/app/core/projectIO.ts`（4件）**

| code | 重大度 | messageKey | params |
|---|---|---|---|
| manifest-count | error | diagnostics.manifest-count | count, path |
| invalid-description | error | diagnostics.invalid-description | detail |
| unsupported-device | error | diagnostics.unsupported-device | detail |
| missing-description | warning | diagnostics.missing-description | — |

**`src/app/format-definition/semantic-rules.json`（9件、`semanticRules.ts` 経由）**

| code | messageKey | params |
|---|---|---|
| conflicting-color-tables | diagnostics.conflicting-color-tables | — |
| missing-text-source | diagnostics.missing-text-source | — |
| missing-value-start | diagnostics.missing-value-start | — |
| missing-value-range | diagnostics.missing-value-range | — |
| invalid-decimal-digits | diagnostics.invalid-decimal-digits | — |
| empty-image-array | diagnostics.empty-image-array | — |
| empty-translation | diagnostics.empty-translation | — |
| duplicate-language | diagnostics.duplicate-language | value |
| empty-widget-slot | diagnostics.empty-widget-slot | type |

> `semanticRules.ts` の `diagnostic()` は `rule.message` に `{type}` / `{value}` を埋め込む。i18n 化では `messageKey: \`diagnostics.${rule.code}\``、`messageParams: values` を設定し、`rule.message` をフォールバックに残す。

**その他（8件）**

| code | 発生元 | messageKey |
|---|---|---|
| compile-error | compiler/index.ts | diagnostics.compile-error |
| unsupported-png | compiler/png.ts | diagnostics.unsupported-png |
| project-changed-during-build | BuildBinDialog.tsx | diagnostics.project-changed-during-build |
| build-or-write-failed | BuildBinDialog.tsx | diagnostics.build-or-write-failed |
| directory-restore-error | App.tsx | diagnostics.directory-restore-error |
| directory-open-error | App.tsx | diagnostics.directory-open-error |
| directory-permission-denied | App.tsx | diagnostics.directory-permission-denied |
| directory-resume-error | App.tsx | diagnostics.directory-resume-error |

合計 77 コード（validation 47 + xml 9 + projectIO 4 + semantic-rules 9 + その他 8）。

---

## 21. DialogManager の翻訳

### 21.1 既存APIの実態（確認済み）

`src/app/core/dialog.ts` に存在するのは **`dialogManager.confirm` / `prompt` / `alert`** であり、v4 の `dialog.showConfirm` は存在しない。既存オプション型:

```typescript
ConfirmDialogOptions { title?; message; confirmText?; cancelText?; danger? }
PromptDialogOptions  { title?; message?; defaultValue?; placeholder?; confirmText?; cancelText?; validate? }
AlertDialogOptions   { title?; message; type?; confirmText? }
```

### 21.2 API拡張（互換維持）

各オプション型に任意フィールドを追加する（既存 `title` / `message` はフォールバックとして残す）。

```typescript
titleKey?: TranslationKey;
messageKey?: TranslationKey;
titleParams?: LocaleContextPayload;
messageParams?: LocaleContextPayload;
confirmTextKey?: TranslationKey;
cancelTextKey?: TranslationKey;
placeholderKey?: TranslationKey;
```

### 21.3 表示側の解決

ダイアログ表示コンポーネント（`src/app/components/ModalDialogHost.tsx`。既定値は `cancelText || "取消"` / `confirmText || "确定"`）が `useTranslation()` を購読し、`translateOr()` で解決する。

```typescript
const { translateOr } = useTranslation();

const titleText = translateOr(options.titleKey, options.title ?? "");
const messageText = translateOr(options.messageKey, options.message ?? "", options.messageParams);
const confirmText = translateOr(options.confirmTextKey, options.confirmText ?? "确定");
```

- 翻訳キーが無い、または辞書に無い場合は既存 `title` / `message` を表示（`[key]` を出さない）。
- 表示中に言語を切り替えても再描画で追従。
- `messageParams` / `titleParams` による補間に対応。

---

## 22. データソース全件対応表（166件・実ソース照合済み）

### 22.1 件数の整合性（v4 の不一致を解決）

実ソース `src/app/device-definition/dataSourceLabels.ts` を静的抽出した結果:

| 項目 | 件数 |
|---|---|
| 実ソースの `DATA_SOURCE_LABELS` キー数 | **166** |
| ユニークID数 | 166 |
| v4 本文の記載件数 | 70 |
| v4 対応表の掲載ID数 | 158 |
| v4 にのみ存在（実ソースに無い） | 4 |
| 実ソースにのみ存在（v4 に無い） | 12 |
| v5 採用ID数 | **166** |

**v4 にのみ存在した架空ID（削除）**: `dateWeekStringFullEN`, `dateWeekStringShortEN`, `dateMonthStringFullEN`, `dateMonthStringShortEN`

**v4 に欠落していた実ID（追加）**: `dateWeekStringFullPascalEN`, `dateWeekStringFullUpperEN`, `dateWeekStringFullLowerEN`, `dateWeekStringShortPascalEN`, `dateWeekStringShortUpperEN`, `dateWeekStringShortLowerEN`, `dateMonthStringFullPascalEN`, `dateMonthStringFullUpperEN`, `dateMonthStringFullLowerEN`, `dateMonthStringShortPascalEN`, `dateMonthStringShortUpperEN`, `dateMonthStringShortLowerEN`

検算: 158 − 4 + 12 = 166。**v5 のID集合 = 実ソースのID集合**。

### 22.2 カテゴリー割り当て規則（実ソース準拠）

`MetricsDrawer.tsx` の `DATA_SOURCE_CATEGORIES` の `prefix` に基づく。

| カテゴリーID | prefix |
|---|---|
| health | `health` |
| time | `time`, `date` |
| weather | `weather` |
| system | `system`, `misc` |

`systemSensor*` は `system` に一致する。`misc` で始まるIDは現存しない。

### 22.3 全166件

| 内部ID | 翻訳キー | カテゴリー | 日本語訳 | 簡体字中国語訳（既存ラベル） |
|---|---|---|---|---|
| timeHour | dataSource.timeHour | time | 時 | 小时 |
| timeHourLow | dataSource.timeHourLow | time | 時（下位） | 小时（低位） |
| timeHourHigh | dataSource.timeHourHigh | time | 時（上位） | 小时（高位） |
| timeMinute | dataSource.timeMinute | time | 分 | 分钟 |
| timeMinuteLow | dataSource.timeMinuteLow | time | 分（下位） | 分钟（低位） |
| timeMinuteHigh | dataSource.timeMinuteHigh | time | 分（上位） | 分钟（高位） |
| timeSecond | dataSource.timeSecond | time | 秒 | 秒 |
| timeSecondLow | dataSource.timeSecondLow | time | 秒（下位） | 秒（低位） |
| timeSecondHigh | dataSource.timeSecondHigh | time | 秒（上位） | 秒（高位） |
| timeCentiSecond | dataSource.timeCentiSecond | time | 1/100秒 | 百分之一秒 |
| timeCentiSecondLow | dataSource.timeCentiSecondLow | time | 1/100秒（下位） | 百分之一秒（低位） |
| timeCentiSecondHigh | dataSource.timeCentiSecondHigh | time | 1/100秒（上位） | 百分之一秒（高位） |
| timeHour12H | dataSource.timeHour12H | time | 12時間制の時 | 12 小时制小时 |
| timeHour24H | dataSource.timeHour24H | time | 24時間制の時 | 24 小时制小时 |
| dateYear | dataSource.dateYear | time | 年 | 年 |
| dateYearDigit1 | dataSource.dateYearDigit1 | time | 年（1桁目） | 年（第 1 位数字） |
| dateYearDigit2 | dataSource.dateYearDigit2 | time | 年（2桁目） | 年（第 2 位数字） |
| dateYearDigit3 | dataSource.dateYearDigit3 | time | 年（3桁目） | 年（第 3 位数字） |
| dateYearDigit4 | dataSource.dateYearDigit4 | time | 年（4桁目） | 年（第 4 位数字） |
| dateMonth | dataSource.dateMonth | time | 月 | 月 |
| dateMonthLow | dataSource.dateMonthLow | time | 月（下位） | 月（低位） |
| dateMonthHigh | dataSource.dateMonthHigh | time | 月（上位） | 月（高位） |
| dateDay | dataSource.dateDay | time | 日 | 日 |
| dateDayLow | dataSource.dateDayLow | time | 日（下位） | 日（低位） |
| dateDayHigh | dataSource.dateDayHigh | time | 日（上位） | 日（高位） |
| dateWeek | dataSource.dateWeek | time | 曜日（数字） | 星期（数字） |
| dateLunarYear | dataSource.dateLunarYear | time | 旧暦の年 | 农历年 |
| dateLunarMonth | dataSource.dateLunarMonth | time | 旧暦の月 | 农历月 |
| dateLunarMonthLow | dataSource.dateLunarMonthLow | time | 旧暦の月（下位） | 农历月（低位） |
| dateLunarMonthHigh | dataSource.dateLunarMonthHigh | time | 旧暦の月（上位） | 农历月（高位） |
| dateLunarDay | dataSource.dateLunarDay | time | 旧暦の日 | 农历日 |
| dateLunarStringYear | dataSource.dateLunarStringYear | time | 旧暦の年（文字列） | 农历年（字符串） |
| dateLunarStringMonth | dataSource.dateLunarStringMonth | time | 旧暦の月（文字列） | 农历月（字符串） |
| dateLunarStringDay | dataSource.dateLunarStringDay | time | 旧暦の日（文字列） | 农历日（字符串） |
| dateWeekStringShortCN | dataSource.dateWeekStringShortCN | time | 曜日（中国語・略称） | 星期（中文缩写） |
| dateWeekStringFullCN | dataSource.dateWeekStringFullCN | time | 曜日（中国語・正式） | 星期（中文全称） |
| dateWeekStringFullPascalEN | dataSource.dateWeekStringFullPascalEN | time | 曜日（英語・正式・先頭大文字） | 星期（英文全称·首字母大写） |
| dateWeekStringFullUpperEN | dataSource.dateWeekStringFullUpperEN | time | 曜日（英語・正式・大文字） | 星期（英文全称·大写） |
| dateWeekStringFullLowerEN | dataSource.dateWeekStringFullLowerEN | time | 曜日（英語・正式・小文字） | 星期（英文全称·小写） |
| dateWeekStringShortPascalEN | dataSource.dateWeekStringShortPascalEN | time | 曜日（英語・略称・先頭大文字） | 星期（英文缩写·首字母大写） |
| dateWeekStringShortUpperEN | dataSource.dateWeekStringShortUpperEN | time | 曜日（英語・略称・大文字） | 星期（英文缩写·大写） |
| dateWeekStringShortLowerEN | dataSource.dateWeekStringShortLowerEN | time | 曜日（英語・略称・小文字） | 星期（英文缩写·小写） |
| dateMonthStringShortCN | dataSource.dateMonthStringShortCN | time | 月名（中国語・略称） | 月份（中文缩写） |
| dateMonthStringFullPascalEN | dataSource.dateMonthStringFullPascalEN | time | 月名（英語・正式・先頭大文字） | 月份（英文全称·首字母大写） |
| dateMonthStringFullUpperEN | dataSource.dateMonthStringFullUpperEN | time | 月名（英語・正式・大文字） | 月份（英文全称·大写） |
| dateMonthStringFullLowerEN | dataSource.dateMonthStringFullLowerEN | time | 月名（英語・正式・小文字） | 月份（英文全称·小写） |
| dateMonthStringShortPascalEN | dataSource.dateMonthStringShortPascalEN | time | 月名（英語・略称・先頭大文字） | 月份（英文缩写·首字母大写） |
| dateMonthStringShortUpperEN | dataSource.dateMonthStringShortUpperEN | time | 月名（英語・略称・大文字） | 月份（英文缩写·大写） |
| dateMonthStringShortLowerEN | dataSource.dateMonthStringShortLowerEN | time | 月名（英語・略称・小文字） | 月份（英文缩写·小写） |
| dateSexagenaryCycle | dataSource.dateSexagenaryCycle | time | 干支 | 干支纪年 |
| dateMoon | dataSource.dateMoon | time | 月齢（月相） | 月相 |
| dateMoonTomorrow | dataSource.dateMoonTomorrow | time | 月齢（明日） | 月相（明天） |
| dateMoonAfterTomorrow | dataSource.dateMoonAfterTomorrow | time | 月齢（明後日） | 月相（后天） |
| dateMoonThreeTomorrow | dataSource.dateMoonThreeTomorrow | time | 月齢（3日後） | 月相（三天后） |
| dateMoonFourDaysAgo | dataSource.dateMoonFourDaysAgo | time | 月齢（4日前） | 月相（四天前） |
| dateMoonFiveDaysAgo | dataSource.dateMoonFiveDaysAgo | time | 月齢（5日前） | 月相（五天前） |
| dateMoonSixDaysAgo | dataSource.dateMoonSixDaysAgo | time | 月齢（6日前） | 月相（六天前） |
| healthStepCount | dataSource.healthStepCount | health | 歩数 | 步数 |
| healthStepCountDigit1 | dataSource.healthStepCountDigit1 | health | 歩数（1桁目） | 步数（第 1 位数字） |
| healthStepCountDigit2 | dataSource.healthStepCountDigit2 | health | 歩数（2桁目） | 步数（第 2 位数字） |
| healthStepCountDigit3 | dataSource.healthStepCountDigit3 | health | 歩数（3桁目） | 步数（第 3 位数字） |
| healthStepCountDigit4 | dataSource.healthStepCountDigit4 | health | 歩数（4桁目） | 步数（第 4 位数字） |
| healthStepCountDigit5 | dataSource.healthStepCountDigit5 | health | 歩数（5桁目） | 步数（第 5 位数字） |
| healthStepProgress | dataSource.healthStepProgress | health | 歩数の進捗 | 步数进度 |
| healthStepKiloMeter | dataSource.healthStepKiloMeter | health | 距離（km） | 公里数 |
| healthStepTarget | dataSource.healthStepTarget | health | 歩数目標 | 步数目标 |
| healthHeartRate | dataSource.healthHeartRate | health | 心拍数 | 心率 |
| healthHeartRateZone | dataSource.healthHeartRateZone | health | 心拍ゾーン | 心率区间 |
| healthHeartRateMin | dataSource.healthHeartRateMin | health | 心拍数（最低） | 心率（最低） |
| healthHeartRateMax | dataSource.healthHeartRateMax | health | 心拍数（最高） | 心率（最高） |
| healthCalorieValue | dataSource.healthCalorieValue | health | カロリー | 卡路里 |
| healthCalorieValueDigit1 | dataSource.healthCalorieValueDigit1 | health | カロリー（1桁目） | 卡路里（第 1 位数字） |
| healthCalorieValueDigit2 | dataSource.healthCalorieValueDigit2 | health | カロリー（2桁目） | 卡路里（第 2 位数字） |
| healthCalorieValueDigit3 | dataSource.healthCalorieValueDigit3 | health | カロリー（3桁目） | 卡路里（第 3 位数字） |
| healthCalorieValueDigit4 | dataSource.healthCalorieValueDigit4 | health | カロリー（4桁目） | 卡路里（第 4 位数字） |
| healthCalorieValueDigit5 | dataSource.healthCalorieValueDigit5 | health | カロリー（5桁目） | 卡路里（第 5 位数字） |
| healthCalorieProgress | dataSource.healthCalorieProgress | health | カロリーの進捗 | 卡路里进度 |
| healthCalorieTarget | dataSource.healthCalorieTarget | health | カロリー目標 | 卡路里目标 |
| healthStandCount | dataSource.healthStandCount | health | 立ち上がり回数 | 站立次数 |
| healthStandCountDigit1 | dataSource.healthStandCountDigit1 | health | 立ち上がり回数（1桁目） | 站立次数（第 1 位数字） |
| healthStandCountDigit2 | dataSource.healthStandCountDigit2 | health | 立ち上がり回数（2桁目） | 站立次数（第 2 位数字） |
| healthStandProgress | dataSource.healthStandProgress | health | 立ち上がりの進捗 | 站立进度 |
| healthStandTarget | dataSource.healthStandTarget | health | 立ち上がり目標 | 站立目标 |
| healthOxygenSpO2 | dataSource.healthOxygenSpO2 | health | 血中酸素飽和度 | 血氧饱和度 |
| healthOxygenSpO2Max | dataSource.healthOxygenSpO2Max | health | 血中酸素飽和度（最高） | 血氧饱和度（最高） |
| healthOxygenSpO2Min | dataSource.healthOxygenSpO2Min | health | 血中酸素飽和度（最低） | 血氧饱和度（最低） |
| healthPressureIndex | dataSource.healthPressureIndex | health | ストレス指数 | 压力指数 |
| healthPressureMax | dataSource.healthPressureMax | health | ストレス（最高） | 压力（最高） |
| healthPressureMin | dataSource.healthPressureMin | health | ストレス（最低） | 压力（最低） |
| healthBloodDiastolicPressureMmhg | dataSource.healthBloodDiastolicPressureMmhg | health | 拡張期血圧（mmHg） | 舒张压（mmHg） |
| healthBloodSystolicPressureMmhg | dataSource.healthBloodSystolicPressureMmhg | health | 収縮期血圧（mmHg） | 收缩压（mmHg） |
| healthBloodDiastolicPressureKpa | dataSource.healthBloodDiastolicPressureKpa | health | 拡張期血圧（kPa） | 舒张压（kPa） |
| healthBloodSystolicPressureKpa | dataSource.healthBloodSystolicPressureKpa | health | 収縮期血圧（kPa） | 收缩压（kPa） |
| healthBloodPressureUnit | dataSource.healthBloodPressureUnit | health | 血圧単位 | 血压单位 |
| healthSleepDuration | dataSource.healthSleepDuration | health | 睡眠時間 | 睡眠时长 |
| healthSleepScore | dataSource.healthSleepScore | health | 睡眠スコア | 睡眠评分 |
| healthSleepTargetProgress | dataSource.healthSleepTargetProgress | health | 睡眠目標の進捗 | 睡眠目标进度 |
| healthSleepQuality | dataSource.healthSleepQuality | health | 睡眠の質 | 睡眠质量 |
| healthSleepTarget | dataSource.healthSleepTarget | health | 睡眠目標 | 睡眠目标 |
| healthExerciseDuration | dataSource.healthExerciseDuration | health | 運動時間 | 运动时长 |
| healthExerciseDurationDigit1 | dataSource.healthExerciseDurationDigit1 | health | 運動時間（1桁目） | 运动时长（第 1 位数字） |
| healthExerciseDurationDigit2 | dataSource.healthExerciseDurationDigit2 | health | 運動時間（2桁目） | 运动时长（第 2 位数字） |
| healthExerciseDurationDigit3 | dataSource.healthExerciseDurationDigit3 | health | 運動時間（3桁目） | 运动时长（第 3 位数字） |
| healthExerciseProgress | dataSource.healthExerciseProgress | health | 運動の進捗 | 运动进度 |
| healthExerciseTarget | dataSource.healthExerciseTarget | health | 運動目標 | 运动目标 |
| healthEnergyConsumed | dataSource.healthEnergyConsumed | health | 消費エネルギー | 消耗能量 |
| healthMiscRecoveryTime | dataSource.healthMiscRecoveryTime | health | 回復時間 | 恢复时间 |
| healthMiscRunPowerIndex | dataSource.healthMiscRunPowerIndex | health | ランニングパワー指数 | 跑步功率指数 |
| healthMiscTodayVitalityValue | dataSource.healthMiscTodayVitalityValue | health | 今日の活力値 | 今日活力值 |
| healthMiscSevenDaysVitalityValue | dataSource.healthMiscSevenDaysVitalityValue | health | 7日間の活力値 | 七日活力值 |
| healthBloodSugarValue | dataSource.healthBloodSugarValue | health | 血糖値 | 血糖值 |
| healthBloodSugarUpdateTsString | dataSource.healthBloodSugarUpdateTsString | health | 血糖値の更新時刻 | 血糖更新时间 |
| healthMenstrualCountdown | dataSource.healthMenstrualCountdown | health | 生理予定日までのカウントダウン | 生理期倒计时 |
| weatherTemperatureUnit | dataSource.weatherTemperatureUnit | weather | 温度単位 | 温度单位 |
| weatherCurrentTemperatureFeel | dataSource.weatherCurrentTemperatureFeel | weather | 体感温度 | 体感温度 |
| weatherCurrentTemperature | dataSource.weatherCurrentTemperature | weather | 現在の気温 | 当前温度 |
| weatherCurrentHumidity | dataSource.weatherCurrentHumidity | weather | 現在の湿度 | 当前湿度 |
| weatherCurrentWeather | dataSource.weatherCurrentWeather | weather | 現在の天気 | 当前天气 |
| weatherCurrentWindAngle | dataSource.weatherCurrentWindAngle | weather | 現在の風向角度 | 当前风向角度 |
| weatherCurrentWindSpeed | dataSource.weatherCurrentWindSpeed | weather | 現在の風速 | 当前风速 |
| weatherCurrentWindLevel | dataSource.weatherCurrentWindLevel | weather | 現在の風力階級 | 当前风力等级 |
| weatherCurrentAirQualityIndex | dataSource.weatherCurrentAirQualityIndex | weather | 現在の空気質指数 | 当前空气质量指数 |
| weatherCurrentAirQualityLevel | dataSource.weatherCurrentAirQualityLevel | weather | 現在の空気質レベル | 当前空气质量等级 |
| weatherCurrentChanceOfRain | dataSource.weatherCurrentChanceOfRain | weather | 現在の降水確率 | 当前降雨概率 |
| weatherCurrentPressure | dataSource.weatherCurrentPressure | weather | 現在の気圧 | 当前气压 |
| weatherCurrentVisibility | dataSource.weatherCurrentVisibility | weather | 現在の視程 | 当前能见度 |
| weatherCurrentUVIndex | dataSource.weatherCurrentUVIndex | weather | 現在のUV指数 | 当前紫外线指数 |
| weatherCurrentDressIndex | dataSource.weatherCurrentDressIndex | weather | 現在の服装指数 | 当前穿衣指数 |
| weatherCurrentDrivePlateRestriction | dataSource.weatherCurrentDrivePlateRestriction | weather | 現在のナンバー規制 | 当前限行 |
| weatherCurrentAlert | dataSource.weatherCurrentAlert | weather | 現在の気象警報 | 当前天气预警 |
| weatherCurrentAlertLevel | dataSource.weatherCurrentAlertLevel | weather | 現在の気象警報レベル | 当前天气预警等级 |
| weatherCurrentUpdateTime | dataSource.weatherCurrentUpdateTime | weather | 天気の更新時刻 | 天气更新时间 |
| weatherCurrentWindDirection | dataSource.weatherCurrentWindDirection | weather | 現在の風向 | 当前风向 |
| weatherCurrentSunRiseHour | dataSource.weatherCurrentSunRiseHour | weather | 日の出（時） | 日出（时） |
| weatherCurrentSunRiseMinute | dataSource.weatherCurrentSunRiseMinute | weather | 日の出（分） | 日出（分） |
| weatherCurrentSunSetHour | dataSource.weatherCurrentSunSetHour | weather | 日の入り（時） | 日落（时） |
| weatherCurrentSunSetMinute | dataSource.weatherCurrentSunSetMinute | weather | 日の入り（分） | 日落（分） |
| weatherCurrentTemperatureFahrenheit | dataSource.weatherCurrentTemperatureFahrenheit | weather | 現在の気温（華氏） | 当前温度（华氏） |
| weatherCurrentSunRise | dataSource.weatherCurrentSunRise | weather | 日の出時刻 | 日出时间 |
| weatherCurrentSunSet | dataSource.weatherCurrentSunSet | weather | 日の入り時刻 | 日落时间 |
| weatherTodayTemperatureMax | dataSource.weatherTodayTemperatureMax | weather | 今日の最高気温 | 今日最高温度 |
| weatherTodayTemperatureMin | dataSource.weatherTodayTemperatureMin | weather | 今日の最低気温 | 今日最低温度 |
| weatherTodayTemperatureMaxFahrenheit | dataSource.weatherTodayTemperatureMaxFahrenheit | weather | 今日の最高気温（華氏） | 今日最高温度（华氏） |
| weatherTodayTemperatureMinFahrenheit | dataSource.weatherTodayTemperatureMinFahrenheit | weather | 今日の最低気温（華氏） | 今日最低温度（华氏） |
| weatherTomorrowTemperatureMax | dataSource.weatherTomorrowTemperatureMax | weather | 明日の最高気温 | 明日最高温度 |
| weatherTomorrowTemperatureMin | dataSource.weatherTomorrowTemperatureMin | weather | 明日の最低気温 | 明日最低温度 |
| weatherTomorrowTemperatureMaxFahrenheit | dataSource.weatherTomorrowTemperatureMaxFahrenheit | weather | 明日の最高気温（華氏） | 明日最高温度（华氏） |
| weatherTomorrowTemperatureMinFahrenheit | dataSource.weatherTomorrowTemperatureMinFahrenheit | weather | 明日の最低気温（華氏） | 明日最低温度（华氏） |
| weatherTomorrowWeatherFrom | dataSource.weatherTomorrowWeatherFrom | weather | 明日の天気（開始） | 明日天气（起） |
| weatherTomorrowWeatherTo | dataSource.weatherTomorrowWeatherTo | weather | 明日の天気（終了） | 明日天气（止） |
| weatherTomorrowWindDirectionFrom | dataSource.weatherTomorrowWindDirectionFrom | weather | 明日の風向（開始） | 明日风向（起） |
| weatherTomorrowWindDirectionTo | dataSource.weatherTomorrowWindDirectionTo | weather | 明日の風向（終了） | 明日风向（止） |
| weatherTomorrowWindSpeedFrom | dataSource.weatherTomorrowWindSpeedFrom | weather | 明日の風速（開始） | 明日风速（起） |
| weatherTomorrowWindSpeedTo | dataSource.weatherTomorrowWindSpeedTo | weather | 明日の風速（終了） | 明日风速（止） |
| weatherTomorrowAirQualityIndex | dataSource.weatherTomorrowAirQualityIndex | weather | 明日の空気質指数 | 明日空气质量指数 |
| weatherTomorrowChanceOfRain | dataSource.weatherTomorrowChanceOfRain | weather | 明日の降水確率 | 明日降雨概率 |
| systemStatusBattery | dataSource.systemStatusBattery | system | バッテリー残量 | 电池电量 |
| systemStatusCharge | dataSource.systemStatusCharge | system | 充電状態 | 充电状态 |
| systemStatusDisturb | dataSource.systemStatusDisturb | system | サイレントモード | 勿扰模式 |
| systemStatusBluetooth | dataSource.systemStatusBluetooth | system | Bluetooth状態 | 蓝牙状态 |
| systemStatusWifi | dataSource.systemStatusWifi | system | Wi-Fi状態 | WiFi 状态 |
| systemStatusScreenLock | dataSource.systemStatusScreenLock | system | 画面ロック | 屏幕锁定 |
| systemStatusVolume | dataSource.systemStatusVolume | system | 音量 | 音量 |
| systemSensorFusionAltitude | dataSource.systemSensorFusionAltitude | system | 標高 | 海拔高度 |
| systemSensorCompass | dataSource.systemSensorCompass | system | コンパスの方位 | 指南针方向 |
| systemSensorAtmosphericPressure | dataSource.systemSensorAtmosphericPressure | system | 気圧 | 大气压强 |

件数内訳: time 57 / health 56 / weather 43 / system 10 = **166**。

### 22.4 カテゴリー全件対応表

| 内部カテゴリーID | 現在の表示名 | 翻訳キー | 日本語訳 | 簡体字中国語訳 |
|---|---|---|---|---|
| health | 健康与运动 | metrics.category.health | 健康・運動 | 健康与运动 |
| time | 时间与日期 | metrics.category.time | 時刻・日付 | 时间与日期 |
| weather | 天气与环境 | metrics.category.weather | 天気・環境 | 天气与环境 |
| system | 系统状态 | metrics.category.system | システム状態 | 系统状态 |

### 22.5 表示方式と移行

- 内部IDは不変。
- 表示時は `translateDataSource(id)` / `translateDataSourceUnknown(id)` で取得。
- カテゴリー表示は型付きの `translateCategory(id)` で取得する。`MetricsDrawer.tsx` の `DATA_SOURCE_CATEGORIES` の `id` を `string` から `CategoryId` に変更する。

```typescript
// index.ts
export type CategoryId = "health" | "time" | "weather" | "system";

export function translateCategory(id: CategoryId): string {
  return t(`metrics.category.${id}`);
}
```

- 全箇所移行後に `DATA_SOURCE_LABELS` の直接表示を廃止する（内部ID表としての定義は維持）。

---

## 23. 既存ソースとの整合性

### 23.1 確認したファイル（読み取りのみ）

| ファイル | 確認内容 |
|---|---|
| `src/package.json` | zustand 5.0.14 / vitest 4.1.10 / typescript 7.0.2 |
| `src/app/core/recentProject.ts` | `getWorkspaceValue<T>` / `setWorkspaceValue<T>` の実在とシグネチャ。削除APIが無いこと。IndexedDB `mi-watchface-editor` / `workspace`。 |
| `src/app/core/model.ts` | `Diagnostic` 型、`createBlankProject(device)`、`watchface.name: "未命名表盘"`、`translationText` / `watchfaceDisplayName` |
| `src/app/core/validation.ts` | 47件の診断コードとメッセージ |
| `src/app/core/xml.ts` | 9件の診断コード |
| `src/app/core/projectIO.ts` | 4件の診断コード、`createBlankProject` 呼び出し |
| `src/app/core/semanticRules.ts` | `semantic-rules.json` の9コードと `{type}`/`{value}` 補間 |
| `src/app/core/dialog.ts` | `dialogManager.confirm/prompt/alert`、オプション型。`showConfirm` は存在しない。 |
| `src/app/editor/manifestEditorMetadata.ts` | `MANIFEST_EDITOR_METADATA` / `DESCRIPTION_EDITOR_FIELDS` の label/help 構造 |
| `src/app/editor/manifestEditorSchema.ts` | `EditorFieldDefinition` / `FieldDefinition` / `EditorResourceDefinition` / `ResourceDefinition` / `mergeFields` / `RESOURCE_DEFINITIONS` |
| `src/app/device-definition/dataSourceLabels.ts` | 166件のIDと既存中国語ラベル |
| `src/app/components/MetricsDrawer.tsx` | `DATA_SOURCE_CATEGORIES`（4件、prefix）と `Object.entries(DATA_SOURCE_LABELS)` |
| `src/app/components/Inspector.tsx` | `DATA_SOURCE_LABELS[name]` 直接参照（959行付近） |
| `src/app/components/FieldInput.tsx` | `DATA_SOURCE_LABELS[name]` 直接参照（722行付近） |
| `src/app/core/metrics.ts` | `DATA_SOURCE_LABELS[source]` 直接参照（38行付近） |
| `src/app/App.tsx` | `createBlankProject(project.device)`（259行）、`resetProject(project.device)`（448行）、診断4コード |
| `src/app/store/editorStore.ts` | `initialProject = createBlankProject()`（357行）、`resetProject`（406行） |
| `src/index.html` | `<html lang="zh-CN">`、title、meta description |

### 23.2 DATA_SOURCE_LABELS の全参照箇所（移行対象）

| ファイル | 行 | 現状 | 移行後 |
|---|---|---|---|
| `core/metrics.ts` | 38 | `DATA_SOURCE_LABELS[source] ?? source` | `translateDataSourceUnknown(source)` |
| `components/FieldInput.tsx` | 722 | `DATA_SOURCE_LABELS[name] ?? name` | `translateDataSourceUnknown(name)` |
| `components/Inspector.tsx` | 959 | `DATA_SOURCE_LABELS[name] ?? name` | `translateDataSourceUnknown(name)` |
| `components/MetricsDrawer.tsx` | 61 | `Object.entries(DATA_SOURCE_LABELS)` の label を表示 | `Object.entries(...).map(([source]) => ({ source, label: translateDataSourceUnknown(source) }))` に変更（未使用の `label` を作らない）。カテゴリーは `translateCategory(id)`、`id` の型を `CategoryId` に変更 |

### 23.3 既存APIと新規APIの区別（v4 の誤りを修正）

| 種別 | 名称 | 状態 |
|---|---|---|
| 既存 | `getWorkspaceValue` / `setWorkspaceValue` | 既存（変更しない） |
| 既存 | `DATA_SOURCE_LABELS` | 既存（`as const` 化のみ） |
| 既存 | `dialogManager.confirm/prompt/alert` | 既存（オプション型に任意項目を追加） |
| 既存 | `Diagnostic` | 既存（任意項目 `messageKey` / `messageParams` を追加） |
| 既存 | `createBlankProject(device?)` | 既存（任意の第2引数を追加） |
| **新規** | `t()` | 新規導入 |
| **新規** | `translateOr()` | 新規導入 |
| **新規** | `useTranslation()` | 新規導入 |
| **新規** | `translateDataSource()` / `translateDataSourceUnknown()` / `translateCategory()` | 新規導入 |
| **新規** | `LanguageState` / `useLanguageStore` | 新規導入 |

v4 は `t()` / `useTranslation()` / `translateOr()` を「既存API」と記載していたが、すべて新規である。

---

## 24. 既存機能保護と新規プロジェクト初期名

### 24.1 既存プロジェクトの保護

- 既存プロジェクト名を自動翻訳しない。
- GUI言語を切り替えても既存プロジェクト名を変更しない。
- 作成後の言語切替で初期名を変更しない。
- UI言語設定をプロジェクトデータ・XML・Undo/Redo履歴へ保存しない。

### 24.2 `createBlankProject` の互換維持

既存シグネチャ:

```typescript
export function createBlankProject(device: DeviceType = "O66"): WatchfaceProject
```

53箇所の呼び出し（テスト含む）を壊さないため、**任意の第2引数を追加**する。

```typescript
export interface CreateBlankProjectOptions {
  watchfaceName?: string;
}

export function createBlankProject(
  device: DeviceType = "O66",
  options: CreateBlankProjectOptions = {},
): WatchfaceProject {
  // …
  watchface: {
    id,
    name: options.watchfaceName ?? "未命名表盘",
  },
}
```

- 第2引数省略時は従来どおり `"未命名表盘"`（既存テスト互換）。
- `model.ts` は i18n に依存しない。

### 24.3 呼び出し側

| 呼び出し | 方針 |
|---|---|
| `App.tsx:259`（新規プロジェクト作成） | `createBlankProject(project.device, { watchfaceName: t("project.untitled") })` |
| `App.tsx:448`（`resetProject`） | `resetProject(project.device, t("project.untitled"))` へ拡張 |
| `editorStore.ts:357`（モジュール初期化） | 既定値のまま（言語初期化前のため） |
| `editorStore.ts:407`（`resetProject`） | 第2引数 `watchfaceName?: string` を追加し、既定は従来値 |
| `xml.ts:229`（manifest解析） | 既定値のまま（直後に manifest の属性で上書きされる） |
| `projectIO.ts:349`（manifest無し） | 既定値のまま（`applyDescription` で description の name を適用） |
| テスト群 | 既定値のまま（互換維持） |

初期化完了前に新規作成が呼ばれた場合は `t("project.untitled")` が未初期化言語（`zh-CN`）を返すが、`initialized` まで本体操作を開始しない設計のため実運用では発生しない。

---

## 25. Web版・Tauri版の扱い

- 言語設定は既存 `getWorkspaceValue` / `setWorkspaceValue`（IndexedDB `workspace`）を共通利用する。
- ソースコード上の設計確認は完了。
- **Web版・Tauri版の実動作確認は未実施（未検証）**。Tauri で IndexedDB が利用可能であることを「確認済み」とは記載しない。
- Tauri 固有の追加実装は行わない（既存 `recentProject.ts` の方式に従う）。

---

## 26. テスト仕様

既存 Vitest（`vitest run`、jsdom）に合わせる。

### 26.1 型・辞書

1. `DeepKeys` がネストキーを正しく導出する
2. ネストされた翻訳キーが `TranslationKey` に含まれる
3. 不正キー（`common.svae` 等）がコンパイルエラーになる（型テスト）
4. jaJP と zhCN のキー構造が完全一致（`satisfies DictionaryShape`）
5. 動的データソースキー `DataSourceTranslationKey` が `TranslationKey` に包含される
6. 未定義キーの実行時フォールバック `[key]`
7. 空文字翻訳が `""` として返る

### 26.2 翻訳API

8. `t()` が言語別に正しい文字列を返す
9. `translateOr()` のフォールバック（キー無し・未定義）
10. `useTranslation()` の返却に `t` / `translateOr` / `language` / `initialized` / `setLanguage` が含まれる
11. `translateOr()` の `params` 補間
12. 未指定・余分なパラメータ
13. 警告の重複防止

### 26.3 Zustand・初期化

14. `LanguageState` と初期状態の型整合
15. `initialize()` の多重呼び出しで同一 Promise
16. 初期化中の再呼び出し
17. IndexedDB読み込み失敗後もブラウザー判定が実行される
18. 全経路で `initialized === true`
19. 初期化中の `setLanguage()` 無視
20. `document.documentElement.lang` 同期
21. `document` / `navigator` 非存在環境で安全

### 26.4 保存Queue

22. 複数回切替の実行順
23. 失敗後の後続保存
24. 最後の保存成功時の最終値
25. 最後の保存失敗時もUI言語を維持
26. 初期化との競合防止

### 26.5 ブラウザー言語

27. 日本語タグ
28. 簡体字タグ
29. 繁体字タグの除外
30. `navigator.languages` の複数候補
31. `navigator.language` フォールバック
32. 最終フォールバック `zh-CN`

### 26.6 Inspector・Diagnostic・Dialog

33. Inspector の動的翻訳
34. `labelKey` / `helpKey` / `descriptionKey` / `groupKey` の伝播
35. `translateOr` による既存ラベルへのフォールバック
36. Diagnostic の原文保持（表示後も `message` 不変）
37. Diagnostic の `messageParams`
38. Diagnostic の言語変更追従
39. Dialog 表示中の言語変更
40. Dialog の `title` / `message` フォールバック
41. Dialog のパラメータ補間

### 26.7 データソース

42. 実ソース166件と対応表の全件一致
43. ID数の一致（166）
44. カテゴリー割り当ての一致（prefix規則）
45. 日本語訳の品質（中国語混入なし）
46. 中国語訳の一致
47. 未知IDの安全なフォールバック（ID表示）

### 26.8 既存機能保護

48. 新規プロジェクト初期名（言語別）
49. 既存プロジェクト名の維持
50. UI言語設定がプロジェクトデータへ混入しない
51. Undo/Redo履歴へ混入しない

---

## 27. 第3部以降の実装手順・注意点

1. `types.ts` / `translationKeys.ts` を追加（型のみ）。
2. `locales/ja-JP.ts`（基準）→ `locales/zh-CN.ts`（`satisfies DictionaryShape`）を整備。
3. `languageStore.ts` を実装（初期化Promise、保存Queue、DOMガード）。
4. `index.ts`（`t` / `translateOr` / `interpolate` / `getTranslation` / `translateDataSource`）を実装。
5. `useTranslation.ts` を実装（個別セレクター購読）。
6. `App` で `initialized` までローディング表示し、`initialize()` を一度だけ呼ぶ。
7. `DATA_SOURCE_LABELS` を `as const` 化し、4参照箇所を移行。
8. Inspector 型拡張と `mergeFields` / `RESOURCE_DEFINITIONS` の伝播。
9. Diagnostic 生成側へ `messageKey` / `messageParams` を付与（第20.4節の77コード）。
10. Dialog オプション型拡張と表示側 `translateOr` 適用。
11. `createBlankProject` 第2引数と `resetProject` 第2引数を追加し、新規作成のみ翻訳名を渡す。
12. テスト追加と `npm run typecheck` / `npm test` 実行。

注意点:

- `t()` の引数を `string` に広げない。
- `t(key) || fallback` を使わない。
- Diagnostic の `message` を翻訳キーとして扱わない。
- 保存Queueは「順序保証」であり「最終成功保証」ではない。
- 繁体字中国語を簡体字と判定しない。
- 既存プロジェクト名を翻訳しない。

---

## 28. 未検証事項

| 項目 | 状態 |
|---|---|
| Web版での実動作確認 | 未検証 |
| Tauri版での IndexedDB 実動作確認 | 未検証 |
| 翻訳辞書読み込みの性能（166件＋UI文字列） | 未検証（設計上は静的オブジェクト参照で問題ない見込み） |
| `patternErrorCode` を持つ全フォーマット定義コードの網羅 | 未検証（未対応コードは原文フォールバック） |
| 英語など追加言語への拡張 | 設計対象外 |

---

## 29. v4 からの変更点

| # | 項目 | v4 | v5 |
|---|---|---|---|
| 1 | TranslationKey 導出 | トップレベルが文字列でないため全 `never` | `DeepKeys` 再帰型で正しく導出 |
| 2 | 辞書キー検証 | `satisfies typeof jaJP`（リテラル型のため不成立） | `satisfies DictionaryShape<typeof jaJP>` |
| 3 | 辞書配置・依存 | 不明確 | `translationKeys.ts` 追加、依存図を明示 |
| 4 | 動的データソース型 | `t(\`dataSource.${id}\`)` と型アサーション | `DataSourceId` ＋専用関数＋静的包含検査 |
| 5 | `translateOr` | `language` 未定義で不成立 | `getState().language` を関数内取得 |
| 6 | `useTranslation` | `translateOr` を含まない | 含める |
| 7 | 空文字翻訳 | 判定不能 | `string \| undefined` で厳密判定 |
| 8 | Zustand 初期状態 | `satisfies LanguageState` で型エラー | `Pick<LanguageState, "language" \| "initialized">` |
| 9 | `setInitialized` | 未定義呼び出し | 削除し単一 `set()` |
| 10 | 初期化多重実行 | 未確定 | `initializationPromise` 共有 |
| 11 | IndexedDB失敗 | ブラウザー判定までスキップ | 失敗時もブラウザー判定へ |
| 12 | DOM非存在 | 未考慮 | `typeof document` ガード |
| 13 | 保存Queue保証 | 最終値保存を保証する記述 | 順序保証のみ、最終失敗時は非保証と明記 |
| 14 | 繁体字判定 | `startsWith("zh")` で誤認 | サブタグ分解で除外 |
| 15 | Inspector API | Hook に `translateOr` 無し | `useTranslation()` から取得 |
| 16 | Diagnostic 表示 | 翻訳で `message` を上書き | 原文保持＋`displayedMessage` |
| 17 | Diagnostic 生成 | 「message のみ設定」 | `messageKey` / `messageParams` を設定 |
| 18 | Dialog API | 存在しない `showConfirm`、`[key]` 表示 | `dialogManager.confirm` 等、`translateOr` 使用 |
| 19 | データソース件数 | 見出し70・表158で不一致 | 実ソース166に一致、差分を明示 |
| 20 | 架空ID | 4件混入 | 削除 |
| 21 | 欠落ID | 12件欠落 | 追加 |
| 22 | 日本語訳 | 中国語が残存 | 全件を日本語化 |
| 23 | 中国語訳 | 独立列なし | 独立列を追加 |
| 24 | カテゴリー割り当て | 推測 | prefix規則で全件割当 |
| 25 | 既存/新規API | 新規を既存と記載 | 明確に区別 |
| 26 | `createBlankProject` | 言語依存の不明確な案 | 任意第2引数で互換維持 |
| 27 | 未検証事項 | 重複記載 | 統合 |
| 28 | `useTranslation` の関数参照 | 毎レンダーでラッパー生成 | モジュールスコープの `t` / `translateOr` を返す安定参照 |
| 29 | ページタイトル | 初期化時のみ更新 | `language` 購読の `useEffect` で言語切替にも追従 |
| 30 | カテゴリー翻訳 | `as TranslationKey` の場当たり的キャスト | `CategoryId` ＋ `translateCategory()` で型安全に統一 |

---

## 30. 最終サマリー

### 30.1 修正した問題

- ネスト辞書に対応しない `TranslationKey` 型を再帰型へ修正。
- リテラル型のため成立しない `satisfies typeof jaJP` を `DictionaryShape` 検証へ修正。
- `translateOr` の未定義参照、`useTranslation` の欠落、空文字翻訳の誤判定を修正。
- Zustand 初期状態の型エラーと未定義 `setInitialized` を解消。
- 初期化の多重実行・IndexedDB失敗時のスキップ・DOM非存在を修正。
- 保存Queueの保証範囲を正確化。
- 繁体字中国語の誤判定を修正。
- Inspector / Diagnostic / Dialog の翻訳APIを一貫化。
- データソースの件数不一致（70/158/166）を実ソース166件に統一し、架空4件を削除、欠落12件を追加。
- 日本語訳の中国語混入を全件修正し、中国語訳列を追加。
- カテゴリー割り当てを実ソースの prefix 規則に一致。
- 既存APIと新規APIの区別を修正。

### 30.2 最終的に採用した設計

- `Language = "ja-JP" | "zh-CN"`、`TranslationKey = DeepKeys<typeof jaJP>`。
- `t(key, params?)`：`useLanguageStore.getState().language` を毎回参照。
- `translateOr(key?, fallback, params?)`：未定義時は fallback。
- `useTranslation()`：`{ t, translateOr, language, initialized, setLanguage }`、個別セレクター購読、関数は安定参照。
- Zustand：`initialize()` は Promise 共有、全経路で `initialized: true`。
- 保存Queue：Promise チェーンで直列化（順序保証）。
- ブラウザー判定：サブタグ分解で ja / zh-Hans系 / 繁体除外。
- Inspector：`labelKey`/`helpKey`/`descriptionKey`/`groupKey` を型拡張し `mergeFields` で伝播、`translateOr` で解決。
- Diagnostic：`messageKey`/`messageParams` を追加、原文保持、表示時に解決。
- Dialog：既存 `dialogManager` のオプション型にキーを追加、表示側で `translateOr`。
- データソース：`DataSourceId` ＋ `translateDataSource` / `translateDataSourceUnknown`。
- カテゴリー：`CategoryId` ＋ `translateCategory`。
- ページタイトル：`language` 購読の `useEffect` で `document.title` を更新。
- 新規プロジェクト名：`createBlankProject(device, { watchfaceName })` の任意引数で互換維持。

### 30.3 既存コードとの整合性

- 既存 IndexedDB API・DialogManager・Diagnostic・manifestEditorSchema の実在シグネチャを確認済み。
- 変更は「任意プロパティ追加」「任意引数追加」「`as const` 化」に限定し、既存呼び出しを破壊しない。
- `DATA_SOURCE_LABELS` の参照4箇所を特定済み。

### 30.4 データソース確認結果

- 実ソース166件、v4表158件、差分（v4のみ4件／ソースのみ12件）を特定。
- v5 は166件全件を日本語・中国語・カテゴリー付きで掲載。
- 内訳: time 57 / health 56 / weather 43 / system 10。

### 30.5 未検証事項

- Web版・Tauri版の実動作、翻訳辞書の性能、`patternErrorCode` の全網羅、追加言語対応。

### 30.6 ソースコード変更の有無

- **ソースコード・既存データ・package.json・ロックファイル・テストは一切変更していない。** 本作業は設計レポートの作成のみ。

---

**本書は第2部の設計確定を示す v5 最終版である。第3部の実装には進んでいない。**
