import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PREVIEW_BG_OPTIONS, PreviewBackgroundDropdown } from "./PreviewBackgroundDropdown";
import { useEditorStore } from "../store/editorStore";
import { useLanguageStore } from "../i18n/languageStore";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("PreviewBackgroundDropdown", () => {
  it("包含 4 种预设底色，默认浅色棋盘格", () => {
    expect(PREVIEW_BG_OPTIONS).toHaveLength(4);
    const keys = PREVIEW_BG_OPTIONS.map((opt) => opt.key);
    expect(keys).toEqual(["light-checker", "dark-checker", "black", "white"]);
    expect(PREVIEW_BG_OPTIONS.find((opt) => opt.key === "light-checker")?.label).toBe("浅色棋盘格");
    expect(PREVIEW_BG_OPTIONS.find((opt) => opt.key === "dark-checker")?.label).toBe("深色棋盘格");
    expect(PREVIEW_BG_OPTIONS.find((opt) => opt.key === "black")?.label).toBe("黑色");
    expect(PREVIEW_BG_OPTIONS.find((opt) => opt.key === "white")?.label).toBe("白色");
  });

  it("切换底色可更新 store 及 document 属性", () => {
    useEditorStore.getState().setPreviewBackground("black");
    expect(useEditorStore.getState().previewBackground).toBe("black");
    expect(document.documentElement.getAttribute("data-preview-bg")).toBe("black");

    useEditorStore.getState().setPreviewBackground("dark-checker");
    expect(useEditorStore.getState().previewBackground).toBe("dark-checker");
    expect(document.documentElement.getAttribute("data-preview-bg")).toBe("dark-checker");

    useEditorStore.getState().setPreviewBackground("white");
    expect(useEditorStore.getState().previewBackground).toBe("white");
    expect(document.documentElement.getAttribute("data-preview-bg")).toBe("white");

    useEditorStore.getState().setPreviewBackground("light-checker");
    expect(useEditorStore.getState().previewBackground).toBe("light-checker");
    expect(document.documentElement.getAttribute("data-preview-bg")).toBe("light-checker");
  });
});

describe("PreviewBackgroundDropdown menu interactions", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    useEditorStore.getState().setPreviewBackground("light-checker");
    useLanguageStore.setState({ language: "zh-CN", initialized: true });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  it("opens with keyboard focus on the selected option and supports arrow keys", () => {
    act(() => root.render(React.createElement(PreviewBackgroundDropdown)));

    const trigger = container.querySelector<HTMLButtonElement>(".preview-bg-dropdown-btn");
    expect(trigger).not.toBeNull();
    act(() => trigger!.click());

    const options = [...document.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]')];
    expect(options).toHaveLength(4);
    expect(options[0]?.getAttribute("aria-checked")).toBe("true");
    expect(options[0]).toBe(document.activeElement);

    act(() => {
      (document.activeElement as HTMLElement).dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }),
      );
    });
    expect(options[1]).toBe(document.activeElement);

    act(() => options[1]!.click());
    expect(useEditorStore.getState().previewBackground).toBe("dark-checker");
    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(trigger).toBe(document.activeElement);
  });

  it("closes on Escape", () => {
    act(() => root.render(React.createElement(PreviewBackgroundDropdown)));
    const trigger = container.querySelector<HTMLButtonElement>(".preview-bg-dropdown-btn")!;
    act(() => trigger.click());

    act(() => {
      document.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
    });

    expect(document.querySelector('[role="menu"]')).toBeNull();
    expect(trigger).toBe(document.activeElement);
  });

  it("closes when the window loses focus", () => {
    act(() => root.render(React.createElement(PreviewBackgroundDropdown)));
    const trigger = container.querySelector<HTMLButtonElement>(".preview-bg-dropdown-btn")!;
    act(() => trigger.click());
    expect(document.querySelector('[role="menu"]')).not.toBeNull();

    act(() => {
      window.dispatchEvent(new Event("blur"));
    });

    expect(document.querySelector('[role="menu"]')).toBeNull();
  });
});
