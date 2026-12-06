import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const confirmSources = [
  { file: "../App.tsx", expected: 3 },
  { file: "./CanvasStage.tsx", expected: 1 },
  { file: "./AssetInspector.tsx", expected: 1 },
  { file: "./Inspector.tsx", expected: 7 },
  { file: "./Sidebar.tsx", expected: 2 },
] as const;

describe("dialogManager.confirm call-site translation metadata", () => {
  it("migrates all 14 audited calls and supplies fallbacks for every key", () => {
    const calls = confirmSources.flatMap(({ file, expected }) => {
      const source = readFileSync(resolve(process.cwd(), "app/components", file), "utf8");
      const blocks = [...source.matchAll(/dialogManager\.confirm\(\{([\s\S]*?)\n\s*\}\);/g)]
        .map((match) => match[1]);
      expect(blocks, file).toHaveLength(expected);
      return blocks;
    });

    expect(calls).toHaveLength(14);
    for (const options of calls) {
      expect(options).toMatch(/title:\s*"[^"]+"/);
      expect(options).toMatch(/titleKey:\s*"(?:dialog|file|canvas)\.[^"]+"/);
      expect(options).toMatch(/messageKey:\s*"(?:dialog|file|canvas)\.[^"]+"/);
      expect(options).toMatch(/message:\s*(?:"|`)/);
      if (/confirmText:\s*"/.test(options)) expect(options).toMatch(/confirmTextKey:\s*"[^"]+"/);
      if (/cancelText:\s*"/.test(options)) expect(options).toMatch(/cancelTextKey:\s*"[^"]+"/);
      if (/message:\s*`[^`]*\$\{/.test(options)) expect(options).toMatch(/messageParams:\s*\{/);
    }
  });
});
