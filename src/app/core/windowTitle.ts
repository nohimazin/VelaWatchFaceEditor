/**
 * Tauri のネイティブウィンドウタイトルを同期する。
 *
 * `document.title` はブラウザーのタブにしか反映されず、Tauri の
 * ウィンドウタイトルは `setTitle()` で明示的に更新する必要がある。
 * ブラウザー実行時や同一タイトルの連続適用時は何もしない。
 */
let lastRequestedTitle: string | null = null;

function isTauriRuntime(): boolean {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

export function syncNativeWindowTitle(title: string): void {
  if (!title || title === lastRequestedTitle) return;
  lastRequestedTitle = title;

  if (!isTauriRuntime()) return;

  void import("@tauri-apps/api/window")
    .then(({ getCurrentWindow }) => getCurrentWindow().setTitle(title))
    .catch((error: unknown) => {
      if (import.meta.env.DEV) {
        console.warn("[window] Failed to sync native title:", error);
      }
    });
}
