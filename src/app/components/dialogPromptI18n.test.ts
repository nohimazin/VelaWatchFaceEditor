import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { jaJP } from "../i18n/locales/ja-JP";
import { zhCN } from "../i18n/locales/zh-CN";

const sidebarSource = readFileSync(resolve(process.cwd(), "app/components/Sidebar.tsx"), "utf8");
const promptBlocks = [...sidebarSource.matchAll(/dialogManager\.prompt\(\{([\s\S]*?)\n\s*\}\);/g)]
  .map((match) => match[1]);

const promptKeys = [
  "createFolderTitle", "createFolderMessage", "createFolderPlaceholder",
  "renameFolderTitle", "renameResourceMessage", "renameFolderPlaceholder",
  "renameFileTitle", "renameFilePlaceholder",
  "folderNameRequired", "fileNameRequired", "invalidFolderNameCharacters",
  "invalidFileNameCharacters", "reservedFolderName", "pathAlreadyExists",
] as const;

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{([^{}]+)\}/g)].map((match) => match[1]).sort();
}

describe("Sidebar prompt translation metadata", () => {
  it("translates all three prompts and preserves fallback/default values", () => {
    expect(promptBlocks).toHaveLength(3);
    const titleKeys = ["createFolderTitle", "renameFolderTitle", "renameFileTitle"];
    const messageKeys = ["createFolderMessage", "renameResourceMessage", "renameResourceMessage"];
    const placeholderKeys = ["createFolderPlaceholder", "renameFolderPlaceholder", "renameFilePlaceholder"];

    promptBlocks.forEach((options, index) => {
      expect(options).toMatch(/title:\s*"[^"]+"/);
      expect(options).toContain(`titleKey: "dialog.${titleKeys[index]}"`);
      expect(options).toMatch(/message:\s*`[^`]+`/);
      expect(options).toContain(`messageKey: "dialog.${messageKeys[index]}"`);
      expect(options).toContain(`placeholderKey: "dialog.${placeholderKeys[index]}"`);
      expect(options).toMatch(/defaultValue:\s*(?:"[^"]+"|currentName|t\("dialog\.newFolderDefault"\))/);
      expect(options).toContain("validate:");
    });
  });

  it("returns translated validation errors while retaining all current validation conditions", () => {
    expect(promptBlocks[0]).toContain('messageKey: "dialog.folderNameRequired"');
    expect(promptBlocks[0]).toContain('messageKey: "dialog.invalidFolderNameCharacters"');
    expect(promptBlocks[0]).toContain('messageKey: "dialog.reservedFolderName"');
    expect(promptBlocks[0]).toContain('messageKey: "dialog.pathAlreadyExists"');
    expect(promptBlocks[0]).toContain("params: { path }");
    expect(promptBlocks[1]).toContain('messageKey: "dialog.folderNameRequired"');
    expect(promptBlocks[1]).toContain('messageKey: "dialog.invalidFolderNameCharacters"');
    expect(promptBlocks[1]).toContain('messageKey: "dialog.reservedFolderName"');
    expect(promptBlocks[2]).toContain('messageKey: "dialog.fileNameRequired"');
    expect(promptBlocks[2]).toContain('messageKey: "dialog.invalidFileNameCharacters"');

    expect(sidebarSource).toContain('trimmed === "." || trimmed === ".."');
    expect(sidebarSource).toContain("isReservedAssetFolder(trimmed)");
    expect(sidebarSource).toContain("(project.assetFolders ?? []).includes(path) || project.assets[path]");
    expect(sidebarSource).toContain("if (!newName || newName === currentName) return;");
  });

  it("defines matching Japanese and Chinese keys with matching interpolation parameters", () => {
    for (const key of promptKeys) {
      expect(jaJP.dialog[key]).toEqual(expect.any(String));
      expect(zhCN.dialog[key]).toEqual(expect.any(String));
      expect(placeholders(jaJP.dialog[key])).toEqual(placeholders(zhCN.dialog[key]));
    }
    expect(placeholders(jaJP.dialog.createFolderMessage)).toEqual(["directory"]);
    expect(placeholders(jaJP.dialog.renameResourceMessage)).toEqual(["path"]);
    expect(placeholders(jaJP.dialog.pathAlreadyExists)).toEqual(["path"]);
  });
});
