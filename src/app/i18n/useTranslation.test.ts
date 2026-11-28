import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { t, translateOr } from "./index";
import { useLanguageStore } from "./languageStore";
import { useTranslation } from "./useTranslation";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({
  getWorkspaceValue: vi.fn(),
  setWorkspaceValue: vi.fn(),
}));

vi.mock("../core/recentProject", () => mocks);

describe("useTranslation", () => {
  let container: HTMLDivElement;
  let root: Root;
  let snapshot: ReturnType<typeof useTranslation> | null = null;

  function Probe() {
    snapshot = useTranslation();
    return null;
  }

  function getSnapshot(): ReturnType<typeof useTranslation> {
    if (!snapshot) throw new Error("Probe has not rendered yet");
    return snapshot;
  }

  beforeEach(() => {
    mocks.getWorkspaceValue.mockReset();
    mocks.setWorkspaceValue.mockReset();
    mocks.getWorkspaceValue.mockResolvedValue(undefined);
    mocks.setWorkspaceValue.mockResolvedValue(undefined);

    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    snapshot = null;

    useLanguageStore.setState({ language: "zh-CN", initialized: true });
    act(() => {
      root.render(React.createElement(Probe));
    });
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    useLanguageStore.setState({ language: "zh-CN", initialized: false });
    vi.restoreAllMocks();
  });

  it("返回稳定的 t / translateOr 引用和语言状态", () => {
    const result = getSnapshot();
    expect(result.t).toBe(t);
    expect(result.translateOr).toBe(translateOr);
    expect(result.language).toBe("zh-CN");
    expect(result.initialized).toBe(true);
  });

  it("语言变化时重新渲染并返回最新语言", () => {
    expect(getSnapshot().language).toBe("zh-CN");

    act(() => {
      useLanguageStore.setState({ language: "ja-JP" });
    });

    expect(getSnapshot().language).toBe("ja-JP");
    expect(getSnapshot().t("common.cancel")).toBe("キャンセル");
  });

  it("setLanguage 可更新语言并持久化", async () => {
    act(() => {
      getSnapshot().setLanguage("ja-JP");
    });

    expect(getSnapshot().language).toBe("ja-JP");
    await vi.waitFor(() => {
      expect(mocks.setWorkspaceValue).toHaveBeenCalledWith("ui-language", "ja-JP");
    });
  });
});
