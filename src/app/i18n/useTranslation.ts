import { t, translateOr } from "./index";
import { useLanguageStore } from "./languageStore";

/**
 * 翻訳関数と言語状態をまとめて返す React Hook。
 * `t` / `translateOr` はモジュールスコープの安定参照をそのまま返す。
 */
export function useTranslation() {
  const language = useLanguageStore((state) => state.language);
  const initialized = useLanguageStore((state) => state.initialized);
  const setLanguage = useLanguageStore((state) => state.setLanguage);

  return { t, translateOr, language, initialized, setLanguage };
}
