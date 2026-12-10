import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dialogManager } from "../core/dialog";
import { useLanguageStore } from "../i18n/languageStore";
import { translateOr } from "../i18n";
import type { TranslationKey } from "../i18n/translationKeys";
import { ModalDialogHost } from "./ModalDialogHost";

const mocks = vi.hoisted(() => ({
  getWorkspaceValue: vi.fn(),
  setWorkspaceValue: vi.fn(),
}));

vi.mock("../core/recentProject", () => mocks);

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("ModalDialogHost translated options", () => {
  let container: HTMLDivElement;
  let root: Root;

  function renderHost(): void {
    act(() => root.render(React.createElement(ModalDialogHost)));
  }

  function openConfirm(options: Parameters<typeof dialogManager.confirm>[0]): Promise<boolean> {
    let promise!: Promise<boolean>;
    act(() => { promise = dialogManager.confirm(options); });
    return promise;
  }

  function openPrompt(options: Parameters<typeof dialogManager.prompt>[0]): Promise<string | null> {
    let promise!: Promise<string | null>;
    act(() => { promise = dialogManager.prompt(options); });
    return promise;
  }

  function openAlert(options: Parameters<typeof dialogManager.alert>[0]): Promise<void> {
    let promise!: Promise<void>;
    act(() => { promise = dialogManager.alert(options); });
    return promise;
  }

  function clickButton(label: string): void {
    const button = [...container.querySelectorAll("button")].find((candidate) => candidate.textContent === label);
    if (!button) throw new Error(`Button not found: ${label}`);
    act(() => button.dispatchEvent(new MouseEvent("click", { bubbles: true })));
  }

  function changeLanguage(language: "ja-JP" | "zh-CN"): void {
    act(() => useLanguageStore.setState({ language, initialized: true }));
  }

  function setInputValue(value: string): void {
    const input = container.querySelector("input");
    if (!input) throw new Error("Prompt input not found");
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    if (!setter) throw new Error("Input value setter not found");
    act(() => {
      setter.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }

  beforeEach(() => {
    mocks.getWorkspaceValue.mockReset().mockResolvedValue(undefined);
    mocks.setWorkspaceValue.mockReset().mockResolvedValue(undefined);
    useLanguageStore.setState({ language: "zh-CN", initialized: true });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    renderHost();
  });

  afterEach(() => {
    const pending = dialogManager.getState();
    act(() => {
      if (pending?.type === "confirm") pending.resolve(false);
      else if (pending?.type === "prompt") pending.resolve(null);
      else if (pending?.type === "alert") pending.resolve();
    });
    act(() => root.unmount());
    container.remove();
    useLanguageStore.setState({ language: "zh-CN", initialized: false });
    vi.restoreAllMocks();
  });

  it("preserves existing confirm, prompt, and alert values and Promise results", async () => {
    const confirmPromise = openConfirm({
      title: "legacy title",
      message: "legacy confirm",
      confirmText: "legacy yes",
      cancelText: "legacy no",
    });
    expect(confirmPromise).toBeInstanceOf(Promise);
    renderHost();
    expect(container.textContent).toContain("legacy title");
    expect(container.textContent).toContain("legacy confirm");
    clickButton("legacy no");
    await expect(confirmPromise).resolves.toBe(false);

    const promptPromise = openPrompt({ title: "legacy prompt", defaultValue: "name", placeholder: "legacy hint" });
    expect(promptPromise).toBeInstanceOf(Promise);
    renderHost();
    expect(container.querySelector("input")?.value).toBe("name");
    expect(container.querySelector("input")?.placeholder).toBe("legacy hint");
    clickButton("确定");
    await expect(promptPromise).resolves.toBe("name");

    const alertPromise = openAlert({ title: "legacy alert", message: "legacy body" });
    expect(alertPromise).toBeInstanceOf(Promise);
    renderHost();
    expect(container.textContent).toContain("legacy alert");
    clickButton("我知道了");
    await expect(alertPromise).resolves.toBeUndefined();
  });

  it("keeps string shorthand APIs and confirm danger/true results working", async () => {
    const confirmPromise = openConfirm("legacy string confirm");
    renderHost();
    expect(container.textContent).toContain("legacy string confirm");
    clickButton("取消");
    await expect(confirmPromise).resolves.toBe(false);

    const dangerPromise = openConfirm({ message: "danger confirm", danger: true });
    renderHost();
    expect(container.querySelector(".app-dialog-card")?.classList.contains("is-danger")).toBe(true);
    clickButton("确定");
    await expect(dangerPromise).resolves.toBe(true);

    const promptPromise = openPrompt("legacy string prompt");
    renderHost();
    setInputValue("submitted value");
    clickButton("确定");
    await expect(promptPromise).resolves.toBe("submitted value");

    const alertPromise = openAlert("legacy string alert");
    renderHost();
    expect(container.textContent).toContain("legacy string alert");
    clickButton("我知道了");
    await expect(alertPromise).resolves.toBeUndefined();
  });

  it("keeps cancel results through Escape and the close control", async () => {
    const confirmPromise = openConfirm({ message: "confirm" });
    renderHost();
    act(() => container.querySelector('[role="dialog"]')?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    await expect(confirmPromise).resolves.toBe(false);

    const promptPromise = openPrompt({ message: "prompt", defaultValue: "current" });
    renderHost();
    setInputValue("retained until close");
    const closeButton = container.querySelector<HTMLButtonElement>(".app-dialog-close-btn");
    expect(closeButton).not.toBeNull();
    act(() => closeButton?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    await expect(promptPromise).resolves.toBeNull();

    const alertPromise = openAlert({ message: "alert" });
    renderHost();
    act(() => container.querySelector('[role="dialog"]')?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    await expect(alertPromise).resolves.toBeUndefined();
  });

  it("translates confirm and cancel button keys when language changes", async () => {
    const promise = openConfirm({
      message: "body",
      confirmText: "fallback confirm",
      confirmTextKey: "common.delete",
      cancelText: "fallback cancel",
      cancelTextKey: "common.cancel",
    });
    renderHost();
    expect(container.textContent).toContain("删除");
    expect(container.textContent).toContain("取消");
    changeLanguage("ja-JP");
    expect(container.textContent).toContain("削除");
    expect(container.textContent).toContain("キャンセル");
    clickButton("キャンセル");
    await expect(promise).resolves.toBe(false);
  });

  it("translates alert confirmTextKey and falls back to its legacy label", async () => {
    const promise = openAlert({ message: "body", confirmText: "legacy OK", confirmTextKey: "common.ok" });
    renderHost();
    expect(container.textContent).toContain("确定");
    changeLanguage("ja-JP");
    expect(container.textContent).toContain("OK");
    clickButton("OK");
    await expect(promise).resolves.toBeUndefined();
  });

  it("translates placeholder keys and interpolates their params", async () => {
    const key = "file.openProjectTooltip" as const;
    const params = { name: "Face", path: "resources/Face" };
    const promise = openPrompt({
      message: "prompt",
      placeholder: "legacy placeholder",
      placeholderKey: key,
      placeholderParams: params,
    });
    renderHost();
    expect(container.querySelector("input")?.placeholder).toBe(translateOr(key, "legacy placeholder", params));
    const chinesePlaceholder = container.querySelector("input")?.placeholder;
    changeLanguage("ja-JP");
    expect(container.querySelector("input")?.placeholder).toBe(translateOr(key, "legacy placeholder", params));
    expect(container.querySelector("input")?.placeholder).not.toBe(chinesePlaceholder);
    clickButton("キャンセル");
    await expect(promise).resolves.toBeNull();
  });

  it("supports legacy string validation errors without changing their behavior", async () => {
    const validate = vi.fn(() => "legacy validation error");
    const promise = openPrompt({ message: "prompt", validate });
    renderHost();
    setInputValue("entered");
    clickButton("确定");
    expect(validate).toHaveBeenCalledOnce();
    expect(container.textContent).toContain("legacy validation error");
    changeLanguage("ja-JP");
    expect(container.textContent).toContain("legacy validation error");
    expect(validate).toHaveBeenCalledOnce();
    clickButton("キャンセル");
    await expect(promise).resolves.toBeNull();
  });

  it("translates validation errors with params and preserves input across language changes", async () => {
    const key = "file.removeRecentTooltip" as const;
    const params = { name: "MyFace" };
    const validate = vi.fn(() => ({ messageKey: key, fallback: "validation fallback", params }));
    const promise = openPrompt({ message: "prompt", defaultValue: "start", validate });
    renderHost();
    setInputValue("typed value");
    clickButton("确定");
    const error = container.querySelector(".app-dialog-field-error");
    expect(error?.textContent).toBe(translateOr(key, "validation fallback", params));
    const zhError = error?.textContent;
    changeLanguage("ja-JP");
    expect(container.querySelector(".app-dialog-field-error")?.textContent).toBe(translateOr(key, "validation fallback", params));
    expect(container.querySelector(".app-dialog-field-error")?.textContent).not.toBe(zhError);
    expect(container.querySelector("input")?.value).toBe("typed value");
    expect(validate).toHaveBeenCalledOnce();
    clickButton("キャンセル");
    await expect(promise).resolves.toBeNull();
  });

  it("uses fallback strings for missing keys and treats an empty translation as valid", async () => {
    const missingKey = "common.__missing_dialog_key__" as TranslationKey;
    const fallbackPromise = openConfirm({
      title: "legacy title fallback",
      titleKey: missingKey,
      message: "legacy message fallback",
      messageKey: missingKey,
    });
    renderHost();
    expect(container.querySelector("h3")?.textContent).toBe("legacy title fallback");
    expect(container.querySelector(".app-dialog-message")?.textContent).toBe("legacy message fallback");
    clickButton("取消");
    await expect(fallbackPromise).resolves.toBe(false);

    const promise = openConfirm({
      message: "body",
      confirmText: "legacy fallback",
      confirmTextKey: missingKey,
      cancelTextKey: "common.cancel",
    });
    renderHost();
    expect(container.textContent).toContain("legacy fallback");
    clickButton("取消");
    await expect(promise).resolves.toBe(false);

    const emptyPromise = openAlert({
      message: "",
      messageKey: "common.emptyText",
      confirmTextKey: "common.emptyText",
    });
    renderHost();
    expect(container.querySelector(".app-dialog-message")).not.toBeNull();
    expect(container.querySelector(".app-dialog-message")?.textContent).toBe("");
    expect([...container.querySelectorAll("button")].some((button) => button.textContent === "")).toBe(true);
    clickButton("");
    await expect(emptyPromise).resolves.toBeUndefined();

    const validate = () => ({ messageKey: missingKey, fallback: "validation fallback" });
    const validationPromise = openPrompt({ message: "prompt", validate });
    renderHost();
    clickButton("确定");
    expect(container.textContent).toContain("validation fallback");
    clickButton("取消");
    await expect(validationPromise).resolves.toBeNull();

    const emptyValidationPromise = openPrompt({
      message: "prompt",
      validate: () => ({ messageKey: "common.emptyText", fallback: "must not be used" }),
    });
    renderHost();
    clickButton("确定");
    expect(container.querySelector(".app-dialog-field-error")).toBeNull();
    expect(container.textContent).not.toContain("must not be used");
    clickButton("取消");
    await expect(emptyValidationPromise).resolves.toBeNull();
  });

  it("keeps translated title/message params and prompt input live while language changes", async () => {
    const titleKey = "file.newProjectConfirmTitle" as const;
    const messageKey = "file.newProjectConfirmMessage" as const;
    const params = { path: "projects/watch" };
    const promise = openPrompt({
      title: "title fallback",
      titleKey,
      titleParams: params,
      message: "message fallback",
      messageKey,
      messageParams: params,
      defaultValue: "kept value",
    });
    renderHost();
    const zhTitle = container.querySelector("h3")?.textContent;
    const zhMessage = container.querySelector(".app-dialog-message")?.textContent;
    expect(zhTitle).toBe(translateOr(titleKey, "title fallback", params));
    expect(zhMessage).toBe(translateOr(messageKey, "message fallback", params));
    changeLanguage("ja-JP");
    expect(container.querySelector("h3")?.textContent).toBe(translateOr(titleKey, "title fallback", params));
    expect(container.querySelector("h3")?.textContent).not.toBe(zhTitle);
    expect(container.querySelector(".app-dialog-message")?.textContent).toBe(translateOr(messageKey, "message fallback", params));
    expect(container.querySelector(".app-dialog-message")?.textContent).not.toBe(zhMessage);
    expect(container.querySelector("input")?.value).toBe("kept value");
    clickButton("キャンセル");
    await expect(promise).resolves.toBeNull();
  });

  it("labels the dialog, traps Tab focus and restores focus on close", async () => {
    const trigger = document.createElement("button");
    trigger.textContent = "trigger";
    trigger.setAttribute("data-test-trigger", "true");
    document.body.appendChild(trigger);
    trigger.focus();

    const promise = openConfirm({ message: "focus body" });
    renderHost();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 60));
    });

    const dialog = container.querySelector<HTMLElement>('[role="dialog"]');
    expect(dialog?.getAttribute("aria-labelledby")).toBeTruthy();
    expect(dialog?.getAttribute("aria-describedby")).toBeTruthy();
    expect(container.querySelector(".app-dialog-close-btn")?.getAttribute("aria-label")).toBe("关闭");

    const buttons = [...container.querySelectorAll<HTMLButtonElement>(".app-dialog-card button")];
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    expect(document.activeElement).toBe(last);

    act(() => {
      last.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
    });
    expect(document.activeElement).toBe(first);

    act(() => {
      first.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }),
      );
    });
    expect(document.activeElement).toBe(last);

    clickButton("取消");
    await expect(promise).resolves.toBe(false);
    await act(async () => {});
    expect(document.activeElement).toBe(trigger);
    trigger.remove();
  });
});
