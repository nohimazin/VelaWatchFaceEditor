import { create } from "zustand";
import { getWorkspaceValue, setWorkspaceValue } from "../core/recentProject";
import type { Language } from "./types";

export interface LanguageState {
  language: Language;
  initialized: boolean;
  setLanguage: (language: Language) => void;
  initialize: () => Promise<void>;
}

/** 既存のワークスペース保存 API で使うキー。 */
const STORAGE_KEY = "ui-language";

const initialState: Pick<LanguageState, "language" | "initialized"> = {
  language: "zh-CN",
  initialized: false,
};

/** 初期化 Promise を共有し、多重実行を防ぐ。 */
let initializationPromise: Promise<void> | null = null;

/** 言語保存を呼び出し順に直列化する Queue。 */
let saveQueue: Promise<void> = Promise.resolve();

function isValidLanguage(value: unknown): value is Language {
  return value === "ja-JP" || value === "zh-CN";
}

function syncHtmlLang(language: Language): void {
  if (typeof document !== "undefined") {
    document.documentElement.lang = language;
  }
}

function normalizeTag(tag: string): string {
  return tag.trim().toLowerCase().replace(/_/g, "-");
}

function matchLanguage(tag: string): Language | null {
  const parts = normalizeTag(tag).split("-").filter(Boolean);
  const primary = parts[0];
  if (!primary) return null;

  if (primary === "ja") return "ja-JP";

  if (primary === "zh") {
    const rest = parts.slice(1);
    // 繁体字・繁体地域は対応外としてスキップする。
    if (rest.includes("hant")) return null;
    if (rest.includes("tw") || rest.includes("hk") || rest.includes("mo")) return null;
    // 残りがなければ中国語簡体字とみなす。
    if (rest.length === 0) return "zh-CN";
    if (rest.includes("hans")) return "zh-CN";
    if (rest.includes("cn") || rest.includes("sg")) return "zh-CN";
    return null;
  }

  return null;
}

/**
 * ブラウザーの言語設定から対応言語を判定する。
 * `navigator.languages` を先頭から確認し、一致がなければ `navigator.language` を見る。
 */
export function detectLanguage(): Language | null {
  if (typeof navigator === "undefined") return null;

  const candidates =
    Array.isArray(navigator.languages) && navigator.languages.length > 0
      ? navigator.languages
      : [];

  for (const tag of candidates) {
    const match = matchLanguage(tag);
    if (match) return match;
  }

  if (navigator.language) {
    const match = matchLanguage(navigator.language);
    if (match) return match;
  }

  return null;
}

/**
 * 言語を保存する。Queue により呼び出し順を保証し、
 * 途中の失敗が後続の保存を止めないようにする。
 */
function persistLanguage(language: Language): Promise<void> {
  const currentSave = saveQueue
    .catch(() => undefined)
    .then(() => setWorkspaceValue(STORAGE_KEY, language));

  saveQueue = currentSave.catch(() => undefined);
  return currentSave;
}

export const useLanguageStore = create<LanguageState>((set, get) => ({
  ...initialState,

  initialize: () => {
    if (initializationPromise) return initializationPromise;

    initializationPromise = (async () => {
      let language: Language = "zh-CN";

      try {
        let fromStorage = false;

        try {
          const saved = await getWorkspaceValue<Language>(STORAGE_KEY);
          if (isValidLanguage(saved)) {
            language = saved;
            fromStorage = true;
          } else if (saved !== undefined && import.meta.env.DEV) {
            console.warn(`[i18n] Invalid stored language: ${String(saved)}`);
          }
        } catch (error) {
          // IndexedDB 障害でもブラウザー判定へ進む。
          if (import.meta.env.DEV) {
            console.warn("[i18n] Failed to read language:", error);
          }
        }

        if (!fromStorage) {
          language = detectLanguage() ?? "zh-CN";
        }
      } catch (error) {
        // 想定外の失敗でも初期化を確定させる。
        if (import.meta.env.DEV) {
          console.warn("[i18n] Failed to initialize language:", error);
        }
      } finally {
        set({ language, initialized: true });
        syncHtmlLang(language);
      }
    })();

    return initializationPromise;
  },

  setLanguage: (language) => {
    if (!get().initialized) {
      if (import.meta.env.DEV) {
        console.warn("[i18n] setLanguage ignored before initialization");
      }
      return;
    }

    set({ language });
    syncHtmlLang(language);
    void persistLanguage(language).catch((error) => {
      console.error("[i18n] Failed to save language:", error);
    });
  },
}));
