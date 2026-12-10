import { Check, ChevronDown, Languages } from "lucide-react";
import { createPortal } from "react-dom";
import { useTranslation, type Language, type TranslationKey } from "../i18n";
import { useAnchoredMenu } from "./useAnchoredMenu";

interface LanguageOption {
  value: Language;
  labelKey: TranslationKey;
}

const LANGUAGE_OPTIONS: LanguageOption[] = [
  { value: "ja-JP", labelKey: "settings.languageJa" },
  { value: "zh-CN", labelKey: "settings.languageZh" },
];

export interface LanguageSwitcherProps {
  /** トップバー向けのダーク配色か、プロジェクト開始画面向けのライト配色か。 */
  variant?: "topbar" | "start-screen";
}

export function LanguageSwitcher({ variant = "topbar" }: LanguageSwitcherProps) {
  const { t, language, initialized, setLanguage } = useTranslation();
  const isStartScreen = variant === "start-screen";
  const selectedIndex = LANGUAGE_OPTIONS.findIndex((option) => option.value === language);
  const {
    isOpen,
    menuPos,
    menuId,
    triggerRef,
    menuRef,
    itemRefs,
    closeMenu,
    toggleMenu,
    handleTriggerKeyDown,
    handleMenuKeyDown,
  } = useAnchoredMenu(LANGUAGE_OPTIONS.length, selectedIndex);

  return (
    <div
      className={`preview-bg-dropdown-container language-settings-container${
        isStartScreen ? " is-start-screen" : ""
      }`}
    >
      <button
        ref={triggerRef}
        type="button"
        className={`preview-bg-dropdown-btn language-settings-btn${
          isStartScreen ? " is-start-screen" : ""
        }${isOpen ? " is-open" : ""}`}
        onClick={toggleMenu}
        onKeyDown={handleTriggerKeyDown}
        title={t("settings.language")}
        aria-label={t("settings.language")}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        disabled={!initialized}
      >
        <Languages size={14} className="language-settings-icon" aria-hidden="true" />
        <span className="preview-bg-btn-label">{t("settings.language")}</span>
        <ChevronDown size={13} className={`preview-bg-chevron${isOpen ? " is-open" : ""}`} />
      </button>

      {isOpen && menuPos && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              className={`preview-bg-menu language-settings-menu${
                isStartScreen ? " is-start-screen" : ""
              }`}
              role="menu"
              aria-label={t("settings.language")}
              aria-orientation="vertical"
              onKeyDown={handleMenuKeyDown}
              style={{
                position: "fixed",
                top: `${menuPos.top}px`,
                right: `${menuPos.right}px`,
                zIndex: 99999,
              }}
            >
              {LANGUAGE_OPTIONS.map((option, index) => {
                const isSelected = option.value === language;
                return (
                  <button
                    key={option.value}
                    ref={(element) => {
                      itemRefs.current[index] = element;
                    }}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    tabIndex={-1}
                    className={`preview-bg-option language-settings-option${
                      isSelected ? " is-selected" : ""
                    }`}
                    onClick={() => {
                      setLanguage(option.value);
                      closeMenu(true);
                    }}
                  >
                    <span className="preview-bg-option-label">{t(option.labelKey)}</span>
                    {isSelected ? <Check size={14} className="preview-bg-check" /> : null}
                  </button>
                );
              })}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
