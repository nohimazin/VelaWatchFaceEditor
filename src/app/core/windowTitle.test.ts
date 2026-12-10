import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  setTitle: vi.fn(),
}));

vi.mock("@tauri-apps/api/window", () => ({
  getCurrentWindow: () => ({ setTitle: mocks.setTitle }),
}));

type TauriWindow = Window & { __TAURI_INTERNALS__?: unknown };

async function loadHelper(): Promise<typeof import("./windowTitle")> {
  vi.resetModules();
  return import("./windowTitle");
}

describe("syncNativeWindowTitle", () => {
  beforeEach(() => {
    mocks.setTitle.mockReset().mockResolvedValue(undefined);
    delete (window as TauriWindow).__TAURI_INTERNALS__;
  });

  afterEach(() => {
    delete (window as TauriWindow).__TAURI_INTERNALS__;
  });

  it("does nothing outside the Tauri runtime", async () => {
    const { syncNativeWindowTitle } = await loadHelper();

    syncNativeWindowTitle("Vela 文字盤エディター");
    await Promise.resolve();

    expect(mocks.setTitle).not.toHaveBeenCalled();
  });

  it("updates the native window title inside Tauri", async () => {
    (window as TauriWindow).__TAURI_INTERNALS__ = {};
    const { syncNativeWindowTitle } = await loadHelper();

    syncNativeWindowTitle("Vela 表盘编辑器");

    await vi.waitFor(() => expect(mocks.setTitle).toHaveBeenCalledWith("Vela 表盘编辑器"));
  });

  it("skips repeated titles", async () => {
    (window as TauriWindow).__TAURI_INTERNALS__ = {};
    const { syncNativeWindowTitle } = await loadHelper();

    syncNativeWindowTitle("同じタイトル");
    syncNativeWindowTitle("同じタイトル");

    await vi.waitFor(() => expect(mocks.setTitle).toHaveBeenCalledTimes(1));
  });
});
