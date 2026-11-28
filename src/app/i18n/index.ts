import {
  DATA_SOURCE_LABELS,
  type DataSourceId,
} from "../device-definition/dataSourceLabels";
import {
  dataSourceTranslationKey,
  type CategoryId,
} from "./dataSourceTranslations";
import { useLanguageStore } from "./languageStore";
import { jaJP } from "./locales/ja-JP";
import { zhCN } from "./locales/zh-CN";
import type { TranslationKey } from "./translationKeys";
import type { Language, LocaleContextPayload } from "./types";

function dictionaryFor(language: Language): typeof jaJP | typeof zhCN {
  return language === "ja-JP" ? jaJP : zhCN;
}

/**
 * 辞書からドット区切りのキーで翻訳文字列を取得する。
 * プロトタイプチェーン上の値は翻訳として扱わない。
 */
export function getTranslation(
  dictionary: unknown,
  key: string,
): string | undefined {
  let node: unknown = dictionary;
  for (const part of key.split(".")) {
    if (typeof node !== "object" || node === null) return undefined;
    if (!Object.prototype.hasOwnProperty.call(node, part)) return undefined;
    node = (node as Record<string, unknown>)[part];
  }
  return typeof node === "string" ? node : undefined;
}

/**
 * `{name}` 形式のプレースホルダーを `params` の値で置換する。
 * 未指定のプレースホルダーはそのまま残し、余分なパラメーターは無視する。
 */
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

/**
 * 現在の言語で翻訳文字列を返す。React 外からも同期呼び出しできる。
 * 未定義のキーは `[key]` を返し、開発時のみ重複なしで警告する。
 */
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

/**
 * 翻訳が存在すれば翻訳を、存在しなければ `fallback` を返す。
 * 空文字の翻訳は有効な値としてそのまま返す。
 */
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

/**
 * 既知のデータソース ID を翻訳する。
 * 辞書に無ければ既存の中国語ラベルへフォールバックする。
 */
export function translateDataSource(id: DataSourceId): string {
  return translateOr(dataSourceTranslationKey(id), DATA_SOURCE_LABELS[id]);
}

/**
 * 任意の文字列 ID を翻訳する。未知の ID はそのまま返す。
 */
export function translateDataSourceUnknown(id: string): string {
  if (!Object.prototype.hasOwnProperty.call(DATA_SOURCE_LABELS, id)) return id;
  return translateDataSource(id as DataSourceId);
}

/** データソースのカテゴリー名を翻訳する。 */
export function translateCategory(id: CategoryId): string {
  return t(`metrics.category.${id}`);
}

/** アプリ起動時に一度だけ呼ぶ初期化エントリーポイント。 */
export function initializeI18n(): Promise<void> {
  return useLanguageStore.getState().initialize();
}

export type { Language, LocaleContextPayload } from "./types";
export type { TranslationKey } from "./translationKeys";
export type { CategoryId } from "./dataSourceTranslations";
export type { DataSourceId } from "../device-definition/dataSourceLabels";
export { useTranslation } from "./useTranslation";
