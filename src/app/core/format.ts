import type { Language } from "../i18n/types";

/** 固定小数桁を指定言語の表記で整形する。 */
export function formatLocaleDecimal(
  value: number,
  language: Language,
  fractionDigits: number,
): string {
  return new Intl.NumberFormat(language, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

const BINARY_UNITS = ["KB", "MB", "GB", "TB"] as const;

/**
 * バイト数を 1024 進の単位へ自動変換する。
 * 1024 未満は整数の B 表記のまま返す。
 */
export function formatBinaryFileSize(
  bytes: number,
  language: Language,
  fractionDigits = 1,
): string {
  if (bytes < 1024) return `${bytes} B`;

  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < BINARY_UNITS.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }

  return `${formatLocaleDecimal(value, language, fractionDigits)} ${BINARY_UNITS[unitIndex]}`;
}

/** バイト数を KB 固定で整形する。 */
export function formatKilobyteSize(
  bytes: number,
  language: Language,
  fractionDigits = 1,
): string {
  return `${formatLocaleDecimal(bytes / 1024, language, fractionDigits)} KB`;
}
