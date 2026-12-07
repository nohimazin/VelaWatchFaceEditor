import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLanguageStore } from "../i18n/languageStore";
import { LanguageSwitcher } from "./LanguageSwitcher";

const mocks = vi.hoisted(() => ({
  getWorkspaceValue: vi.fn(),
  setWorkspaceValue: vi.fn(),
}));

vi.mock("../core/recentProject", () => mocks);

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("LanguageSwitcher", () => {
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

  function render(): void {
    act(() => root.render(React.createElement(LanguageSwitcher)));
  }

  function clickByText(text: string): void {
    const button = [...document.querySelectorAll("button")].find(
      (candidate) => candidate.textContent?.trim() === text,
    );
    if (!button) throw new Error(`Button not found: ${text}`);
    act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  }

  it("opens the settings menu and switches the language", () => {
    render();

    const trigger = container.querySelector<HTMLButtonElement>(".language-settings-btn");
    expect(trigger).not.toBeNull();
    expect(trigger!.textContent).toContain("语言设置");
    expect(document.querySelector('[role="listbox"]')).toBeNull();

    clickByText("语言设置");

    const options = [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')];
    expect(options.map((option) => option.textContent)).toEqual(["日语", "简体中文"]);
    expect(options[1]?.getAttribute("aria-selected")).toBe("true");

    clickByText("日语");

    expect(useLanguageStore.getState().language).toBe("ja-JP");
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(container.querySelector(".language-settings-btn")?.textContent).toContain("言語設定");
  });
});
