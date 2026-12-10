import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ComboboxInput, type ComboboxOption } from "./FieldInput";
import { useLanguageStore } from "../i18n/languageStore";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const OPTIONS: ComboboxOption[] = [
  { value: "@bg", label: "@bg" },
  { value: "@num", label: "@num" },
  { value: "@time", label: "@time" },
];

function Harness() {
  const [value, setValue] = useState("");
  return React.createElement(ComboboxInput, { value, options: OPTIONS, onChange: setValue });
}

describe("ComboboxInput keyboard and ARIA support", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    useLanguageStore.setState({ language: "zh-CN", initialized: true });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    act(() => root.render(React.createElement(Harness)));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function input(): HTMLInputElement {
    return container.querySelector<HTMLInputElement>("input")!;
  }

  function options(): HTMLButtonElement[] {
    return [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')];
  }

  function setInputValue(value: string): void {
    const element = input();
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (!setter) throw new Error("Input value setter not found");
    act(() => {
      setter.call(element, value);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  function press(key: string): void {
    act(() => {
      input().dispatchEvent(
        new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }),
      );
    });
  }

  it("exposes combobox ARIA attributes and opens on focus", () => {
    act(() => input().focus());

    expect(input().getAttribute("role")).toBe("combobox");
    expect(input().getAttribute("aria-expanded")).toBe("true");
    expect(input().getAttribute("aria-controls")).toBe(
      document.querySelector('[role="listbox"]')?.id,
    );
    expect(options()).toHaveLength(3);
    expect(input().getAttribute("aria-activedescendant")).toBe(options()[0].id);
  });

  it("moves the active option with arrow keys and selects with Enter", () => {
    act(() => input().focus());

    press("ArrowDown");
    expect(input().getAttribute("aria-activedescendant")).toBe(options()[1].id);
    expect(options()[1].classList.contains("is-active")).toBe(true);

    press("ArrowUp");
    press("ArrowUp");
    expect(input().getAttribute("aria-activedescendant")).toBe(options()[2].id);

    press("ArrowDown");
    press("Enter");

    expect(input().value).toBe("@bg");
    expect(document.querySelector('[role="listbox"]')).toBeNull();
  });

  it("filters options while typing and selects the active result", () => {
    act(() => input().focus());
    setInputValue("@ti");

    expect(options()).toHaveLength(1);
    expect(options()[0].textContent).toContain("@time");

    press("Enter");
    expect(input().value).toBe("@time");
    expect(document.querySelector('[role="listbox"]')).toBeNull();
  });

  it("closes the listbox with Escape without clearing the value", () => {
    act(() => input().focus());
    setInputValue("@num");

    press("Escape");

    expect(input().value).toBe("@num");
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(input().getAttribute("aria-expanded")).toBe("false");
  });
});
