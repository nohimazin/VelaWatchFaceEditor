import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Languages } from "lucide-react";
import { useTranslation, type Language, type TranslationKey } from "../i18n";

interface LanguageOption {
  value: Language;
  labelKey: TranslationKey;
}

const LANGUAGE_OPTIONS: LanguageOption[] = [
  { value: "ja-JP", labelKey: "settings.languageJa" },
  { value: "zh-CN", labelKey: "settings.languageZh" },
];

export function LanguageSwitcher() {
  const { t, language, initialized, setLanguage } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; right: number } | null>(null);

  const updatePosition = () => {
    if (btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setMenuPos({
        top: Math.round(rect.bottom + 6),
        right: Math.max(8, Math.round(window.innerWidth - rect.right)),
      });
    }
  };

  useLayoutEffect(() => {
    if (isOpen) {
      updatePosition();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (
        (btnRef.current && btnRef.current.contains(target)) ||
        (menuRef.current && menuRef.current.contains(target))
      ) {
        return;
      }
      setIsOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setIsOpen(false);
        btnRef.current?.focus();
      }
    };

    const handleScrollOrResize = () => {
      updatePosition();
    };

    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, true);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [isOpen]);

  return (
    <div className="preview-bg-dropdown-container language-settings-container">
      <button
        ref={btnRef}
        type="button"
        className={`preview-bg-dropdown-btn language-settings-btn${isOpen ? " is-open" : ""}`}
        onClick={() => setIsOpen((prev) => !prev)}
        title={t("settings.language")}
        aria-label={t("settings.language")}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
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
              className="preview-bg-menu language-settings-menu"
              role="listbox"
              aria-label={t("settings.language")}
              style={{
                position: "fixed",
                top: `${menuPos.top}px`,
                right: `${menuPos.right}px`,
                zIndex: 99999,
              }}
            >
              {LANGUAGE_OPTIONS.map((option) => {
                const isSelected = option.value === language;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    className={`preview-bg-option language-settings-option${isSelected ? " is-selected" : ""}`}
                    onClick={() => {
                      setLanguage(option.value);
                      setIsOpen(false);
                      btnRef.current?.focus();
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
