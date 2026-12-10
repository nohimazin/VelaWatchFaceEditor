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

  function trigger(): HTMLButtonElement {
    const button = container.querySelector<HTMLButtonElement>(".language-settings-btn");
    if (!button) throw new Error("Language switch trigger not found");
    return button;
  }

  function openMenu(): void {
    act(() => trigger().click());
  }

  function options(): HTMLButtonElement[] {
    return [...document.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];
  }

  function pressKey(key: string): void {
    const target = document.activeElement ?? document.body;
    act(() =>
      target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })),
    );
  }

  it("opens the settings menu and switches the language", () => {
    render();

    expect(trigger().textContent).toContain("语言设置");
    expect(document.querySelector('[role="menu"]')).toBeNull();

    openMenu();

    expect(options().map((option) => option.textContent)).toEqual(["日语", "简体中文"]);
    expect(options()[1]?.getAttribute("aria-checked")).toBe("true");
    expect(options()[1]).toBe(document.activeElement);

    act(() => options()[0]!.click());

    expect(useLanguageStore.getState().language).toBe("ja-JP");
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(trigger().textContent).toContain("言語設定");
    expect(trigger()).toBe(document.activeElement);
  });

  it("closes on Escape and returns focus to the trigger", () => {
    render();
    openMenu();

    pressKey("Escape");

    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(trigger()).toBe(document.activeElement);
  });

  it("closes when clicking outside the menu", () => {
    render();
    openMenu();
    expect(document.querySelector('[role="menu"]')).not.toBeNull();

    act(() => {
      document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    });

    expect(document.querySelector('[role="menu"]')).toBeNull();
  });

  it("navigates options with arrow, Home, and End keys", () => {
    render();
    openMenu();
    expect(options()[1]).toBe(document.activeElement);

    pressKey("ArrowDown");
    expect(options()[0]).toBe(document.activeElement);

    pressKey("ArrowUp");
    expect(options()[1]).toBe(document.activeElement);

    pressKey("Home");
    expect(options()[0]).toBe(document.activeElement);

    pressKey("End");
    expect(options()[1]).toBe(document.activeElement);
  });

  it("stays disabled until the language store is initialized", () => {
    useLanguageStore.setState({ language: "zh-CN", initialized: false });
    render();

    expect(trigger().disabled).toBe(true);
  });

  it("shows Japanese labels and selection when Japanese is active", () => {
    useLanguageStore.setState({ language: "ja-JP", initialized: true });
    render();

    expect(trigger().textContent).toContain("言語設定");

    openMenu();

    expect(options().map((option) => option.textContent)).toEqual([
      "日本語",
      "簡体字中国語",
    ]);
    expect(options()[0]?.getAttribute("aria-checked")).toBe("true");
    expect(options()[1]?.getAttribute("aria-checked")).toBe("false");
  });
});
