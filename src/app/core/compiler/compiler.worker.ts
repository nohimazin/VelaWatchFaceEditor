/// <reference lib="webworker" />

import { compileWatchface } from "./index";
import { WatchfaceCompileError, type CompileInput, type CompileOptions } from "./types";
import { t, type Language } from "../../i18n";
import { useLanguageStore } from "../../i18n/languageStore";

interface CompileRequest {
  id: number;
  input: CompileInput;
  options: CompileOptions;
  language?: Language;
}

self.onmessage = async (event: MessageEvent<CompileRequest>) => {
  const { id, input, options, language } = event.data;
  if (language) useLanguageStore.setState({ language });
  try {
    const result = await compileWatchface(input, options, (progress) => {
      self.postMessage({ id, kind: "progress", progress });
    });
    const bytes = result.bytes.slice();
    self.postMessage({ id, kind: "result", result: { ...result, bytes } }, [bytes.buffer]);
  } catch (error) {
    const compileError = error instanceof WatchfaceCompileError ? error : null;
    self.postMessage({
      id,
      kind: "error",
      error: {
        message: error instanceof Error ? error.message : t("error.compileFailed"),
        diagnostics: compileError?.diagnostics ?? [],
      },
    });
  }
};

export {};
