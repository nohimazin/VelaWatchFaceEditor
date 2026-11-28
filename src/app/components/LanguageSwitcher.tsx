import { useTranslation } from "../i18n";

export function LanguageSwitcher() {
  const { t, language, initialized, setLanguage } = useTranslation();

  return (
    <label className="language-switcher" title={t("settings.language")}>
      <span className="language-switcher-label">{t("settings.language")}</span>
      <select
        aria-label={t("settings.language")}
        value={language}
        disabled={!initialized}
        onChange={(event) => setLanguage(event.target.value as "ja-JP" | "zh-CN")}
      >
        <option value="ja-JP">{t("settings.languageJa")}</option>
        <option value="zh-CN">{t("settings.languageZh")}</option>
      </select>
    </label>
  );
}
