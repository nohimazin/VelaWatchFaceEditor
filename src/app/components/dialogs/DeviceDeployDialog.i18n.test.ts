import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLanguageStore } from "../../i18n/languageStore";
import { DeviceDeployDialog } from "./DeviceDeployDialog";

const deployMock = vi.hoisted(() => vi.fn());

vi.mock("../../core/adb", () => ({
  checkAdbEnvironment: vi.fn(async () => ({
    available: true,
    version: "Android Debug Bridge version 1.0.41\nVersion 37.0.1-15733141",
  })),
  listAdbDevices: vi.fn(async () => [{ id: "emulator-5554", state: "device" }]),
  deployWatchfaceToDevice: deployMock,
}));

vi.mock("../../core/nativeFileSystem", () => ({
  isTauriApp: () => true,
  joinNativePath: (base: string, part: string) => `${base}\\${part}`,
}));

vi.mock("../../core/compiler/storage", () => ({
  getResourceBinFile: vi.fn(async () => ({ size: 2048, lastModified: 1_700_000_000_000 })),
  readResourceBinBytes: vi.fn(async () => new Uint8Array(2048)),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

if (!Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = () => undefined;
}

const RAW_BACKEND_LOG = "正在清理旧解压目录与缓存: /data/app/watchface/market/000000000000";
const RAW_BACKEND_ERROR = "推送 resource.bin 失败: adb: error: remote No space left on device";

async function flush(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe("DeviceDeployDialog deploy log i18n", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    useLanguageStore.setState({ language: "ja-JP", initialized: true });
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    deployMock.mockReset();
    deployMock.mockResolvedValue({
      success: false,
      logs: [RAW_BACKEND_LOG],
      error: RAW_BACKEND_ERROR,
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  async function renderAndDeploy(): Promise<void> {
    await act(async () => {
      root.render(
        React.createElement(DeviceDeployDialog, {
          open: true,
          onClose: () => undefined,
          directory: { name: "FLUX" } as unknown as FileSystemDirectoryHandle,
          defaultWatchfaceId: "000000000000",
        }),
      );
    });
    await flush();
    await flush();

    const button = container.querySelector<HTMLButtonElement>(".modal .primary-button");
    expect(button).not.toBeNull();
    expect(button!.disabled).toBe(false);

    await act(async () => {
      button!.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    await flush();
    await flush();
  }

  it("re-translates the status and frontend logs while keeping backend details", async () => {
    await renderAndDeploy();

    const ja = container.textContent ?? "";
    expect(ja).toContain("デプロイ失敗:");
    expect(ja).toContain(RAW_BACKEND_ERROR);
    expect(ja).toContain("シミュレーターへの文字盤デプロイを開始");
    expect(ja).toContain("バイナリデータを読み込みました");
    expect(ja).toContain(RAW_BACKEND_LOG);

    act(() => useLanguageStore.setState({ language: "zh-CN", initialized: true }));
    await flush();

    const zh = container.textContent ?? "";
    expect(zh).toContain("部署失败:");
    expect(zh).toContain(RAW_BACKEND_ERROR);
    expect(zh).toContain("开始部署表盘到模拟器");
    expect(zh).toContain("加载二进制流");
    expect(zh).toContain(RAW_BACKEND_LOG);
    expect(zh).not.toContain("デプロイ失敗:");
    expect(zh).not.toContain("バイナリデータを読み込みました");
  });

  it("passes the selected device and raw error to the Tauri deploy command", async () => {
    await renderAndDeploy();

    expect(deployMock).toHaveBeenCalledTimes(1);
    const options = deployMock.mock.calls[0][0];
    expect(options).toMatchObject({
      deviceId: "emulator-5554",
      pkgId: "000000000000",
      cleanCache: true,
      rebuildIndex: true,
      reboot: true,
    });
  });
});
