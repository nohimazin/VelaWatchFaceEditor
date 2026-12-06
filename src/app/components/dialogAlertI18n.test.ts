import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getTranslation } from "../i18n";
import { jaJP } from "../i18n/locales/ja-JP";
import { zhCN } from "../i18n/locales/zh-CN";

const alertSources = [
  "App.tsx",
  "components/CanvasStage.tsx",
  "components/AssetInspector.tsx",
  "components/Sidebar.tsx",
  "components/dialogs/CodeEditorDialog.tsx",
] as const;

const alerts = alertSources.flatMap((file) => {
  const source = readFileSync(resolve(process.cwd(), "app", file), "utf8");
  return [...source.matchAll(/dialogManager\.alert\(\{([\s\S]*?)\}\);/g)].map((match) => ({ file, options: match[1] }));
});

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1]).sort();
}

function optionParams(options: string, field: "titleParams" | "messageParams"): string[] {
  const match = options.match(new RegExp(`${field}:\\s*(?:(?:err|error)\\s+instanceof\\s+Error\\s*\\?\\s*)?\\{([^}]*)\\}`));
  return match?.[1].split(",").map((entry) => entry.trim().match(/^([A-Za-z_]\w*)/)?.[1]).filter((name): name is string => Boolean(name)) ?? [];
}

describe("dialogManager.alert call-site translation metadata", () => {
  it("translates all 38 audited alerts and keeps their original title/message fallbacks", () => {
    expect(alerts).toHaveLength(38);
    expect(alerts.filter(({ file }) => file === "App.tsx")).toHaveLength(2);
    expect(alerts.filter(({ file }) => file === "components/CanvasStage.tsx")).toHaveLength(2);
    expect(alerts.filter(({ file }) => file === "components/AssetInspector.tsx")).toHaveLength(2);
    expect(alerts.filter(({ file }) => file === "components/dialogs/CodeEditorDialog.tsx")).toHaveLength(1);
    expect(alerts.filter(({ file }) => file === "components/Sidebar.tsx")).toHaveLength(31);

    for (const { options } of alerts) {
      expect(options).toMatch(/title:\s*"[^\"]+"/);
      expect(options).toMatch(/titleKey:\s*"dialog\.[A-Za-z0-9]+"/);
      expect(options).toMatch(/message:\s*(?:"|`|error\s+instanceof|msg)/);
      expect(options).toMatch(/messageKey:\s*(?:"dialog\.[A-Za-z0-9]+"|(?:err|error)\s+instanceof)/);
      const keys = [...options.matchAll(/"((?:dialog|file|canvas)\.[A-Za-z0-9]+)"/g)].map((match) => match[1]);
      for (const key of keys) {
        const jaText = getTranslation(jaJP, key);
        const zhText = getTranslation(zhCN, key);
        expect(jaText, key).toEqual(expect.any(String));
        expect(zhText, key).toEqual(expect.any(String));
        expect(placeholders(jaText!)).toEqual(placeholders(zhText!));
      }
      const keyedFields = [
        { regex: /titleKey:\s*"((?:dialog|file|canvas)\.[A-Za-z0-9]+)"/g, params: optionParams(options, "titleParams") },
        { regex: /messageKey:\s*(?:(?:err|error)\s+instanceof\s+Error\s*\?\s*)?"((?:dialog|file|canvas)\.[A-Za-z0-9]+)"/g, params: optionParams(options, "messageParams") },
      ];
      for (const { regex, params } of keyedFields) {
        for (const [, key] of options.matchAll(regex)) {
          const template = getTranslation(jaJP, key);
          expect(placeholders(template ?? "").every((name) => params.includes(name)), `${key} params`).toBe(true);
        }
      }
    }
  });

  it("passes dynamic error details and resource paths as parameters", () => {
    expect(alerts.filter(({ options }) => options.includes('"dialog.errorDetails"'))).toHaveLength(13);
    for (const { options } of alerts) {
      if (/message:\s*`[^`]*\$\{/.test(options)) expect(options).toContain("messageParams:");
    }
    expect(jaJP.dialog.errorDetails).toBe("{detail}");
    expect(zhCN.dialog.errorDetails).toBe("{detail}");
    expect(alerts.every(({ options }) => !options.includes("error.message}"))).toBe(true);
  });

  it("keeps confirm and prompt call-site counts intact", () => {
    const sidebar = readFileSync(resolve(process.cwd(), "app/components/Sidebar.tsx"), "utf8");
    expect([...sidebar.matchAll(/dialogManager\.prompt\(/g)]).toHaveLength(3);
    const confirmSources = ["App.tsx", "components/CanvasStage.tsx", "components/AssetInspector.tsx", "components/Inspector.tsx", "components/Sidebar.tsx"];
    const confirmCount = confirmSources.reduce((count, file) => {
      const source = readFileSync(resolve(process.cwd(), "app", file), "utf8");
      return count + [...source.matchAll(/dialogManager\.confirm\(/g)].length;
    }, 0);
    expect(confirmCount).toBe(14);
  });
});
