/**
 * アプリがサポートする UI 言語。
 */
export type Language = "ja-JP" | "zh-CN";

/**
 * 補間パラメーター。`{name}` 形式のプレースホルダーへ埋め込む値。
 */
export type LocaleContextPayload = Record<string, string | number | boolean>;

/**
 * 基準辞書 `T` と同じキー構造を持ち、葉をすべて `string` に置き換えた型。
 * `zh-CN` 辞書を `satisfies DictionaryShape<typeof jaJP>` で検査するために使う。
 */
export type DictionaryShape<T> = {
  [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends object
      ? DictionaryShape<T[K]>
      : never;
};
