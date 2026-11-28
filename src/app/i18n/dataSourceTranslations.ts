import type { DataSourceId } from "../device-definition/dataSourceLabels";
import { jaJP } from "./locales/ja-JP";
import type { TranslationKey } from "./translationKeys";

/** `T` が `never` のときだけ成立する型制約。 */
type AssertNever<T extends never> = T;

/**
 * すべての `DataSourceId` が基準辞書の `dataSource` 名前空間に存在することを
 * コンパイル時に強制する。不足があると型エラーになる。
 * 型検査専用のため実行時コードは生成しない（noUnusedLocals 対策で export）。
 */
export type DataSourceKeysAssertion = AssertNever<
  Exclude<DataSourceId, keyof typeof jaJP.dataSource>
>;

/** データソースのカテゴリー ID。 */
export type CategoryId = "health" | "time" | "weather" | "system";

/**
 * データソース ID に対応する翻訳キーを返す。
 * `DataSourceKeysAssertion` により辞書側の欠落はコンパイル時に検出される。
 */
export function dataSourceTranslationKey(id: DataSourceId): TranslationKey {
  return `dataSource.${id}`;
}
