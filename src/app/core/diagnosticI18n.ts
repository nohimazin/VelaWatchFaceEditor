import type { Diagnostic } from "./model";
import type { TranslationKey } from "../i18n/translationKeys";
import { translateOr } from "../i18n";

// Explicit code-to-key mapping keeps additions tied to keys present in the base locale.
export const DIAGNOSTIC_MESSAGE_KEYS = [
  ["invalid-data-source", "diagnostics.invalid-data-source"],
  ["odd-length-data-source", "diagnostics.odd-length-data-source"],
  ["unknown-data-source", "diagnostics.unknown-data-source"],
  ["unsupported-device-data-source", "diagnostics.unsupported-device-data-source"],
  ["invalid-reference-syntax", "diagnostics.invalid-reference-syntax"],
  ["missing-reference", "diagnostics.missing-reference"],
  ["wrong-reference-type", "diagnostics.wrong-reference-type"],
  ["unknown-manifest-attribute", "diagnostics.unknown-manifest-attribute"],
  ["unknown-manifest-tag", "diagnostics.unknown-manifest-tag"],
  ["unknown-manifest-extension", "diagnostics.unknown-manifest-extension"],
  ["unsupported-device-attribute", "diagnostics.unsupported-device-attribute"],
  ["unverified-manifest-value", "diagnostics.unverified-manifest-value"],
  ["missing-attribute", "diagnostics.missing-attribute"],
  ["field-not-applicable", "diagnostics.field-not-applicable"],
  ["invalid-number", "diagnostics.invalid-number"],
  ["number-too-small", "diagnostics.number-too-small"],
  ["number-too-large", "diagnostics.number-too-large"],
  ["invalid-option", "diagnostics.invalid-option"],
  ["invalid-boolean", "diagnostics.invalid-boolean"],
  ["invalid-color", "diagnostics.invalid-color"],
  ["invalid-pattern", "diagnostics.invalid-pattern"],
  ["invalid-watchface-id", "diagnostics.invalid-watchface-id"],
  ["invalid-image-extension", "diagnostics.invalid-image-extension"],
  ["missing-asset", "diagnostics.missing-asset"],
  ["unsupported-device-resource", "diagnostics.unsupported-device-resource"],
  ["missing-name", "diagnostics.missing-name"],
  ["image-array-size-mismatch", "diagnostics.image-array-size-mismatch"],
  ["indexed8-color-check", "diagnostics.indexed8-color-check"],
  ["insufficient-digit-images", "diagnostics.insufficient-digit-images"],
  ["missing-decimal-image", "diagnostics.missing-decimal-image"],
  ["unsorted-params", "diagnostics.unsorted-params"],
  ["too-many-params", "diagnostics.too-many-params"],
  ["missing-recolor-table", "diagnostics.missing-recolor-table"],
  ["recolor-target-not-enabled", "diagnostics.recolor-target-not-enabled"],
  ["invalid-color-table", "diagnostics.invalid-color-table"],
  ["duplicate-table-color", "diagnostics.duplicate-table-color"],
  ["cyclic-composite-reference", "diagnostics.cyclic-composite-reference"],
  ["device-width-mismatch", "diagnostics.device-width-mismatch"],
  ["device-height-mismatch", "diagnostics.device-height-mismatch"],
  ["invalid-canvas", "diagnostics.invalid-canvas"],
  ["invalid-canvas-radius", "diagnostics.invalid-canvas-radius"],
  ["unknown-color-group", "diagnostics.unknown-color-group"],
  ["missing-first-color-group", "diagnostics.missing-first-color-group"],
  ["duplicate-resource-name", "diagnostics.duplicate-resource-name"],
  ["missing-normal-theme", "diagnostics.missing-normal-theme"],
  ["invalid-aod-count", "diagnostics.invalid-aod-count"],
  ["missing-theme-preview", "diagnostics.missing-theme-preview"],
  ["unused-asset", "diagnostics.unused-asset"],
  ["unsupported-attribute", "diagnostics.unsupported-attribute"],
  ["unsupported-resource", "diagnostics.unsupported-resource"],
  ["unsupported-child", "diagnostics.unsupported-child"],
  ["unsupported-theme-child", "diagnostics.unsupported-theme-child"],
  ["unsupported-root-child", "diagnostics.unsupported-root-child"],
  ["invalid-xml", "diagnostics.invalid-xml"],
  ["invalid-root", "diagnostics.invalid-root"],
  ["duplicate-resources", "diagnostics.duplicate-resources"],
  ["missing-resources", "diagnostics.missing-resources"],
  ["manifest-count", "diagnostics.manifest-count"],
  ["manifest-location", "diagnostics.manifest-location"],
  ["invalid-description", "diagnostics.invalid-description"],
  ["unsupported-device", "diagnostics.unsupported-device"],
  ["missing-description", "diagnostics.missing-description"],
  ["conflicting-color-tables", "diagnostics.conflicting-color-tables"],
  ["missing-text-source", "diagnostics.missing-text-source"],
  ["missing-value-start", "diagnostics.missing-value-start"],
  ["missing-value-range", "diagnostics.missing-value-range"],
  ["invalid-decimal-digits", "diagnostics.invalid-decimal-digits"],
  ["empty-image-array", "diagnostics.empty-image-array"],
  ["empty-translation", "diagnostics.empty-translation"],
  ["duplicate-language", "diagnostics.duplicate-language"],
  ["empty-widget-slot", "diagnostics.empty-widget-slot"],
  ["compile-error", "diagnostics.compile-error"],
  ["unsupported-png", "diagnostics.unsupported-png"],
  ["project-changed-during-build", "diagnostics.project-changed-during-build"],
  ["build-or-write-failed", "diagnostics.build-or-write-failed"],
  ["directory-restore-error", "diagnostics.directory-restore-error"],
  ["directory-open-error", "diagnostics.directory-open-error"],
  ["directory-permission-denied", "diagnostics.directory-permission-denied"],
  ["directory-resume-error", "diagnostics.directory-resume-error"],
] as const satisfies readonly (readonly [string, TranslationKey])[];

export function diagnosticMessageKey(code: string): TranslationKey | undefined {
  return DIAGNOSTIC_MESSAGE_KEYS.find(([knownCode]) => knownCode === code)?.[1];
}

export function withDiagnosticMessageKey<T extends Pick<Diagnostic, "code">>(diagnostic: T): T & Partial<Pick<Diagnostic, "messageKey">> {
  const messageKey = diagnosticMessageKey(diagnostic.code);
  return messageKey ? { ...diagnostic, messageKey } : diagnostic;
}

/**
 * 診断の擬似ロケーション（XML パスではない表示名）を現在の言語で返す。
 * 実パスやファイル名はそのまま返す。
 */
const DIAGNOSTIC_LOCATION_KEYS: Record<string, TranslationKey> = {
  "editor-settings": "settings.editorSettings",
  "project-files": "file.projectFiles",
  "project-directory": "file.projectDirectory",
  "virtual-project-directory": "file.virtualProjectDirectory",
  "last-project-directory": "file.lastProjectDirectory",
  "virtual-file-system": "file.virtualFileSystem",
  "system-dialog": "file.systemDialog",
  "directory-selection": "file.directorySelection",
  "build-output": "build.title",
};

export function translateDiagnosticLocation(location: string): string {
  return translateOr(DIAGNOSTIC_LOCATION_KEYS[location], location);
}
