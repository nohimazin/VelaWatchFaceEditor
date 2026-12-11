import { WatchfaceCompileError, type CompileInput, type CompileOptions, type CompileProgress, type CompileResult } from "./types";
import { t, type Language } from "../../i18n";
import { useLanguageStore } from "../../i18n/languageStore";

interface WorkerMessage {
  id: number;
  kind: "progress" | "result" | "error";
  progress?: CompileProgress;
  result?: CompileResult;
  error?: { message: string; diagnostics: WatchfaceCompileError["diagnostics"] };
}

interface WorkerRequest {
  id: number;
  input: CompileInput;
  options: CompileOptions;
  language: Language;
}

let requestId = 0;

export function compileWatchfaceInWorker(
  input: CompileInput,
  options: CompileOptions,
  onProgress?: (progress: CompileProgress) => void,
  signal?: AbortSignal,
): Promise<CompileResult> {
  const id = ++requestId;
  const worker = new Worker(new URL("./compiler.worker.ts", import.meta.url), { type: "module" });
  return new Promise((resolve, reject) => {
    const finish = () => {
      signal?.removeEventListener("abort", abort);
      worker.terminate();
    };
    const abort = () => {
      finish();
      reject(new DOMException(t("error.cancelledBuild"), "AbortError"));
    };
    signal?.addEventListener("abort", abort, { once: true });
    worker.onerror = (event) => {
      finish();
      reject(new WatchfaceCompileError(event.message || t("error.workerFailed"), []));
    };
    worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
      if (event.data.id !== id) return;
      if (event.data.kind === "progress" && event.data.progress) {
        onProgress?.(event.data.progress);
        return;
      }
      finish();
      if (event.data.kind === "result" && event.data.result) resolve(event.data.result);
      else reject(new WatchfaceCompileError(event.data.error?.message ?? t("error.compileFailed"), event.data.error?.diagnostics ?? []));
    };
    const request: WorkerRequest = {
      id,
      input,
      options,
      language: useLanguageStore.getState().language,
    };
    worker.postMessage(request);
  });
}
