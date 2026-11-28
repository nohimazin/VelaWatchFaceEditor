import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Language } from "./types";

const mocks = vi.hoisted(() => ({
  getWorkspaceValue: vi.fn(),
  setWorkspaceValue: vi.fn(),
}));

vi.mock("../core/recentProject", () => mocks);

function setNavigator(languages: string[], language: string): void {
  Object.defineProperty(navigator, "languages", {
    configurable: true,
    value: languages,
  });
  Object.defineProperty(navigator, "language", {
    configurable: true,
    value: language,
  });
}

function restoreNavigator(): void {
  delete (navigator as { languages?: unknown }).languages;
  delete (navigator as { language?: unknown }).language;
}

async function loadStore() {
  return import("./languageStore");
}

beforeEach(() => {
  vi.resetModules();
  mocks.getWorkspaceValue.mockReset();
  mocks.setWorkspaceValue.mockReset();
  mocks.getWorkspaceValue.mockResolvedValue(undefined);
  mocks.setWorkspaceValue.mockResolvedValue(undefined);
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
  restoreNavigator();
  document.documentElement.lang = "";
});

describe("languageStore 初始化", () => {
  it("初始状态为 zh-CN 且未初始化", async () => {
    const { useLanguageStore } = await loadStore();
    expect(useLanguageStore.getState().language).toBe("zh-CN");
    expect(useLanguageStore.getState().initialized).toBe(false);
  });

  it("从工作区恢复已保存语言并同步 HTML lang", async () => {
    mocks.getWorkspaceValue.mockResolvedValue("ja-JP");
    setNavigator(["en-US"], "en-US");

    const { useLanguageStore } = await loadStore();
    await useLanguageStore.getState().initialize();

    expect(useLanguageStore.getState().language).toBe("ja-JP");
    expect(useLanguageStore.getState().initialized).toBe(true);
    expect(document.documentElement.lang).toBe("ja-JP");
    expect(mocks.getWorkspaceValue).toHaveBeenCalledWith("ui-language");
  });

  it("存储值非法时忽略并回退到浏览器判定", async () => {
    mocks.getWorkspaceValue.mockResolvedValue("fr-FR");
    setNavigator(["zh-TW", "ja-JP"], "en-US");

    const { useLanguageStore } = await loadStore();
    await useLanguageStore.getState().initialize();

    expect(useLanguageStore.getState().language).toBe("ja-JP");
  });

  it("IndexedDB 读取失败时仍按浏览器语言初始化", async () => {
    mocks.getWorkspaceValue.mockRejectedValue(new Error("idb failed"));
    setNavigator(["ja-JP"], "en-US");

    const { useLanguageStore } = await loadStore();
    await useLanguageStore.getState().initialize();

    expect(useLanguageStore.getState().language).toBe("ja-JP");
    expect(useLanguageStore.getState().initialized).toBe(true);
  });

  it("无匹配语言时最终回退 zh-CN", async () => {
    setNavigator(["en-US"], "en-US");

    const { useLanguageStore } = await loadStore();
    await useLanguageStore.getState().initialize();

    expect(useLanguageStore.getState().language).toBe("zh-CN");
    expect(useLanguageStore.getState().initialized).toBe(true);
    expect(document.documentElement.lang).toBe("zh-CN");
  });

  it("重复 initialize 共享同一个 Promise，只读取一次存储", async () => {
    const { useLanguageStore } = await loadStore();

    const first = useLanguageStore.getState().initialize();
    const second = useLanguageStore.getState().initialize();

    expect(second).toBe(first);
    await first;
    expect(mocks.getWorkspaceValue).toHaveBeenCalledTimes(1);
  });

  it("初始化完成前 setLanguage 被忽略", async () => {
    const { useLanguageStore } = await loadStore();

    useLanguageStore.getState().setLanguage("ja-JP");

    expect(useLanguageStore.getState().language).toBe("zh-CN");
    expect(mocks.setWorkspaceValue).not.toHaveBeenCalled();
  });

  it("初始化后 setLanguage 同步更新状态、HTML lang 并持久化", async () => {
    const { useLanguageStore } = await loadStore();
    await useLanguageStore.getState().initialize();

    useLanguageStore.getState().setLanguage("ja-JP");

    expect(useLanguageStore.getState().language).toBe("ja-JP");
    expect(document.documentElement.lang).toBe("ja-JP");
    await vi.waitFor(() => {
      expect(mocks.setWorkspaceValue).toHaveBeenCalledWith("ui-language", "ja-JP");
    });
  });
});

describe("languageStore 保存队列", () => {
  it("按调用顺序串行保存，前一次失败不会阻止后续保存", async () => {
    const { useLanguageStore } = await loadStore();
    await useLanguageStore.getState().initialize();

    const saved: string[] = [];
    mocks.setWorkspaceValue.mockImplementation(
      async (_key: string, value: string) => {
        saved.push(value);
        if (value === "ja-JP") throw new Error("save failed");
      },
    );

    useLanguageStore.getState().setLanguage("ja-JP");
    useLanguageStore.getState().setLanguage("zh-CN");

    await vi.waitFor(() => {
      expect(saved).toEqual(["ja-JP", "zh-CN"]);
    });
    // 保存失敗で画面の言語を戻さない。
    expect(useLanguageStore.getState().language).toBe("zh-CN");
  });
});

describe("detectLanguage", () => {
  const cases: Array<[string[], string, Language | null]> = [
    [["ja-JP", "en-US"], "en-US", "ja-JP"],
    [["zh-CN"], "en-US", "zh-CN"],
    [["zh-TW", "ja-JP"], "en-US", "ja-JP"],
    [["zh-Hant", "en-US"], "en-US", null],
    [["en-US"], "en-US", null],
    [["en-US"], "ja-JP", "ja-JP"],
    [[], "zh-SG", "zh-CN"],
    [["ja_JP"], "en-US", "ja-JP"],
    [["zh_Hans_SG"], "en-US", "zh-CN"],
    [["zh-HK"], "zh-CN", "zh-CN"],
    [["zh-MO"], "en-US", null],
  ];

  it.each(cases)("%j（language=%s）应判定为 %s", async (languages, language, expected) => {
    setNavigator(languages, language);
    const { detectLanguage } = await loadStore();
    expect(detectLanguage()).toBe(expected);
  });
});
