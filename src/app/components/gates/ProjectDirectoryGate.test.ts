import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLanguageStore } from "../../i18n/languageStore";
import { ProjectDirectoryGate } from "./ProjectDirectoryGate";

const mocks = vi.hoisted(() => ({
  getWorkspaceValue: vi.fn(),
  setWorkspaceValue: vi.fn(),
}));

vi.mock("../../core/recentProject", () => ({
  ...mocks,
  MAX_DISPLAYED_RECENT_PROJECTS: 5,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("ProjectDirectoryGate language access", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    mocks.getWorkspaceValue.mockReset().mockResolvedValue(undefined);
    mocks.setWorkspaceValue.mockReset().mockResolvedValue(undefined);
    useLanguageStore.setState({ language: "zh-CN", initialized: true });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("renders the language switcher on the start screen", () => {
    act(() =>
      root.render(
        React.createElement(ProjectDirectoryGate, {
          diagnostics: [],
          restoring: false,
          recentProjects: [],
          onOpenDirectory: vi.fn(),
          onOpenRecent: vi.fn(),
        }),
      ),
    );

    const switcher = container.querySelector<HTMLButtonElement>(
      ".project-directory-gate .directory-gate-language .language-settings-btn",
    );
    expect(switcher).not.toBeNull();
    expect(switcher!.textContent).toContain("语言设置");
  });
});
