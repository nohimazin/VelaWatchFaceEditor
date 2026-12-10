import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";
import { useEditorStore, type PreviewBackground } from "../store/editorStore";
import { useTranslation, type TranslationKey } from "../i18n";
import { useAnchoredMenu } from "./useAnchoredMenu";

export interface PreviewBackgroundOption {
  key: PreviewBackground;
  label: string;
  labelKey: TranslationKey;
}

export const PREVIEW_BG_OPTIONS: PreviewBackgroundOption[] = [
  { key: "light-checker", label: "浅色棋盘格", labelKey: "settings.previewBackgroundLightChecker" },
  { key: "dark-checker", label: "深色棋盘格", labelKey: "settings.previewBackgroundDarkChecker" },
  { key: "black", label: "黑色", labelKey: "settings.previewBackgroundBlack" },
  { key: "white", label: "白色", labelKey: "settings.previewBackgroundWhite" },
];

export function PreviewBackgroundDropdown() {
  const { t } = useTranslation();
  const previewBackground = useEditorStore((state) => state.previewBackground);
  const setPreviewBackground = useEditorStore((state) => state.setPreviewBackground);
  const selectedIndex = Math.max(
    0,
    PREVIEW_BG_OPTIONS.findIndex((option) => option.key === previewBackground),
  );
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
  } = useAnchoredMenu(PREVIEW_BG_OPTIONS.length, selectedIndex);

  const currentOption = PREVIEW_BG_OPTIONS[selectedIndex] ?? PREVIEW_BG_OPTIONS[0];

  return (
    <div className="preview-bg-dropdown-container">
      <button
        ref={triggerRef}
        type="button"
        className={`preview-bg-dropdown-btn${isOpen ? " is-open" : ""}`}
        onClick={toggleMenu}
        onKeyDown={handleTriggerKeyDown}
        title={t("settings.previewBackgroundTooltip")}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
      >
        <span className={`preview-bg-indicator is-${currentOption.key}`} aria-hidden="true" />
        <span className="preview-bg-btn-label">{t("settings.previewBackground")}</span>
        <ChevronDown size={13} className={`preview-bg-chevron${isOpen ? " is-open" : ""}`} />
      </button>

      {isOpen && menuPos && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              id={menuId}
              className="preview-bg-menu"
              role="menu"
              aria-label={t("settings.previewBackgroundSelect")}
              aria-orientation="vertical"
              onKeyDown={handleMenuKeyDown}
              style={{
                position: "fixed",
                top: `${menuPos.top}px`,
                right: `${menuPos.right}px`,
                zIndex: 99999,
              }}
            >
              {PREVIEW_BG_OPTIONS.map((opt, index) => {
                const isSelected = opt.key === previewBackground;
                return (
                  <button
                    key={opt.key}
                    ref={(element) => {
                      itemRefs.current[index] = element;
                    }}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isSelected}
                    tabIndex={-1}
                    className={`preview-bg-option${isSelected ? " is-selected" : ""}`}
                    onClick={() => {
                      setPreviewBackground(opt.key);
                      closeMenu(true);
                    }}
                  >
                    <span className={`preview-bg-option-swatch is-${opt.key}`} aria-hidden="true" />
                    <span className="preview-bg-option-label">{t(opt.labelKey)}</span>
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
