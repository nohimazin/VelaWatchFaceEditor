import { describe, expect, it } from "vitest";
import { diagnosticMessageKey, DIAGNOSTIC_MESSAGE_KEYS, translateDiagnosticLocation, withDiagnosticMessageKey } from "./diagnosticI18n";
import { translateOr } from "../i18n";
import { jaJP } from "../i18n/locales/ja-JP";
import { zhCN } from "../i18n/locales/zh-CN";
import { useLanguageStore } from "../i18n/languageStore";

const diagnosticCodes = Object.keys(jaJP.diagnostics).filter((key) =>
  !["title", "close", "resize", "jump", "passed", "passedHint", "empty", "severity"].includes(key),
);

describe("Diagnostic translation keys", () => {
  it("explicitly maps every diagnostic dictionary key in both locales", () => {
    expect([...new Set(DIAGNOSTIC_MESSAGE_KEYS.map(([, key]) => key))].map((key) => key.slice("diagnostics.".length)).sort()).toEqual(diagnosticCodes.sort());
    expect(diagnosticMessageKey("invalid-watchface-id")).toBe("diagnostics.invalid-watchface-id");
    for (const code of diagnosticCodes) {
      const key = diagnosticMessageKey(code);
      expect(key).toBe(`diagnostics.${code}`);
      expect(key && key.slice("diagnostics.".length) in jaJP.diagnostics).toBe(true);
      expect(key && key.slice("diagnostics.".length) in zhCN.diagnostics).toBe(true);
    }
  });

  it("returns the original message for unknown codes and does not mutate it", () => {
    const original = { code: "not-in-dictionaries", message: "original diagnostic" };
    const translated = withDiagnosticMessageKey(original);
    expect(translated).toEqual(original);
    expect(translated.message).toBe(original.message);
    expect(diagnosticMessageKey(original.code)).toBeUndefined();
    expect(translateOr(undefined, original.message)).toBe("original diagnostic");
  });

  it("interpolates params and switches the displayed language without changing source message", () => {
    const diagnostic = withDiagnosticMessageKey({
      code: "duplicate-language", message: "Language xx repeats", messageParams: { value: "xx" },
    });
    expect(diagnostic.message).toBe("Language xx repeats");
    useLanguageStore.setState({ language: "ja-JP", initialized: true });
    expect(translateOr(diagnostic.messageKey, diagnostic.message, diagnostic.messageParams)).toBe("言語 xx が重複しています");
    useLanguageStore.setState({ language: "zh-CN", initialized: true });
    expect(translateOr(diagnostic.messageKey, diagnostic.message, diagnostic.messageParams)).toBe("语言 xx 重复");
    expect(diagnostic.message).toBe("Language xx repeats");
  });

  it("renders the watchface ID pattern error without the spec's Chinese detail", () => {
    const diagnostic = withDiagnosticMessageKey({
      code: "invalid-watchface-id",
      message: "表盘 ID 必须为 9 位或 12 位数字",
      messageParams: { field: "id", detail: "表盘 ID 必须为 9 位或 12 位数字" },
    });
    useLanguageStore.setState({ language: "ja-JP", initialized: true });
    expect(translateOr(diagnostic.messageKey, diagnostic.message, diagnostic.messageParams)).toBe(
      "id は 9 桁または 12 桁の数字である必要があります",
    );
    useLanguageStore.setState({ language: "zh-CN", initialized: true });
  });

  it("localizes pseudo locations and leaves real paths unchanged", () => {
    expect(translateDiagnosticLocation("editor-settings")).toBe("编辑器设置");
    useLanguageStore.setState({ language: "ja-JP", initialized: true });
    expect(translateDiagnosticLocation("editor-settings")).toBe("エディター設定");
    expect(translateDiagnosticLocation("project-files")).toBe("プロジェクトファイル");
    expect(translateDiagnosticLocation("last-project-directory")).toBe("前回のプロジェクトディレクトリ");
    expect(translateDiagnosticLocation("virtual-file-system")).toBe("仮想ファイルシステム");
    expect(translateDiagnosticLocation("system-dialog")).toBe("システムダイアログ");
    expect(translateDiagnosticLocation("directory-selection")).toBe("ディレクトリ選択");
    expect(translateDiagnosticLocation("build-output")).toBe("BIN コンパイル");
    expect(translateDiagnosticLocation("Resources/Image[@name='x']")).toBe("Resources/Image[@name='x']");
    useLanguageStore.setState({ language: "zh-CN", initialized: true });
    expect(translateDiagnosticLocation("build-output")).toBe("编译BIN");
  });
});
