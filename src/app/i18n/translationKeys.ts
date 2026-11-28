import { jaJP } from "./locales/ja-JP";

type Join<K extends string, P extends string> = `${K}.${P}`;

/**
 * ネストした辞書からドット区切りの葉キーだけを抽出する。
 * 配列・関数・空オブジェクトはキーに含めない。
 */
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

/** 翻訳キー。基準辞書 `jaJP` のキー構造から導出する。 */
export type TranslationKey = DeepKeys<typeof jaJP>;
