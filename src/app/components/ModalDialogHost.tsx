import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, AlertTriangle, CheckCircle2, HelpCircle, Info, X } from "lucide-react";
import { dialogManager, type DialogValidationError } from "../core/dialog";
import { useTranslation } from "../i18n/useTranslation";

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function ModalDialogHost() {
  const { t, translateOr } = useTranslation();
  const [dialog, setDialog] = useState(dialogManager.getState());
  const [inputValue, setInputValue] = useState("");
  const [validationError, setValidationError] = useState<DialogValidationError | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const confirmBtnRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const messageId = useId();

  useEffect(() => {
    return dialogManager.subscribe((next) => {
      setDialog(next);
      if (next?.type === "prompt") {
        setInputValue(next.options.defaultValue ?? "");
        setValidationError(null);
      }
    });
  }, []);

  useEffect(() => {
    if (!dialog) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      if (dialog.type === "prompt") {
        inputRef.current?.focus();
        inputRef.current?.select();
      } else {
        confirmBtnRef.current?.focus();
      }
    }, 50);

    return () => {
      window.clearTimeout(timer);
      if (previouslyFocused && document.contains(previouslyFocused)) {
        previouslyFocused.focus();
      }
    };
  }, [dialog]);

  if (!dialog) return null;

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") {
      event.preventDefault();
      if (dialog.type === "confirm") dialog.resolve(false);
      else if (dialog.type === "prompt") dialog.resolve(null);
      else dialog.resolve();
      return;
    }

    if (event.key !== "Tab") return;
    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
    if (!focusable || focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const submitPrompt = () => {
    if (dialog.type !== "prompt") return;
    if (dialog.options.validate) {
      const error = dialog.options.validate(inputValue);
      if (error) {
        setValidationError(error);
        return;
      }
    }
    dialog.resolve(inputValue);
  };

  const defaultTitle = t(dialog.type === "confirm" ? "dialog.confirmTitle" : dialog.type === "prompt" ? "dialog.promptTitle" : "dialog.alertTitle");
  const titleFallback = dialog.options.title || defaultTitle;
  const title = dialog.options.titleKey
    ? translateOr(dialog.options.titleKey, titleFallback, dialog.options.titleParams)
    : titleFallback;
  const message = dialog.options.messageKey
    ? translateOr(dialog.options.messageKey, dialog.options.message || "", dialog.options.messageParams)
    : dialog.options.message || "";
  const hasMessage = Boolean(dialog.options.messageKey || dialog.options.message);
  const confirmFallback = dialog.options.confirmText || t("dialog.confirm");
  const confirmText = dialog.options.confirmTextKey
    ? translateOr(dialog.options.confirmTextKey, confirmFallback)
    : confirmFallback;
  const cancelOptions = dialog.type === "alert" ? null : dialog.options;
  const cancelFallback = cancelOptions?.cancelText || t("dialog.cancel");
  const cancelText = cancelOptions?.cancelTextKey
    ? translateOr(cancelOptions.cancelTextKey, cancelFallback)
    : cancelFallback;
  const placeholder = dialog.type === "prompt"
    ? dialog.options.placeholderKey
      ? translateOr(dialog.options.placeholderKey, dialog.options.placeholder || "", dialog.options.placeholderParams)
      : dialog.options.placeholder || ""
    : "";
  const validationErrorText = validationError === null
    ? null
    : typeof validationError === "string"
      ? validationError
      : translateOr(validationError.messageKey, validationError.fallback, validationError.params);

  return (
    <div
      className="modal-backdrop app-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={hasMessage ? messageId : undefined}
      onKeyDown={handleKeyDown}
    >
      <div
        ref={dialogRef}
        className={`app-dialog-card modal ${dialog.type === "confirm" && dialog.options.danger ? "is-danger" : ""}`}
      >
        <div className="app-dialog-header">
          <div className="app-dialog-title-group">
            {dialog.type === "confirm" ? (
              dialog.options.danger ? (
                <div className="app-dialog-icon danger"><AlertTriangle size={18} /></div>
              ) : (
                <div className="app-dialog-icon confirm"><HelpCircle size={18} /></div>
              )
            ) : dialog.type === "prompt" ? (
              <div className="app-dialog-icon prompt"><Info size={18} /></div>
            ) : (
              <div className={`app-dialog-icon alert ${dialog.options.type || "info"}`}>
                {dialog.options.type === "error" ? (
                  <AlertCircle size={18} />
                ) : dialog.options.type === "warning" ? (
                  <AlertTriangle size={18} />
                ) : dialog.options.type === "success" ? (
                  <CheckCircle2 size={18} />
                ) : (
                  <Info size={18} />
                )}
              </div>
            )}
            <h3 id={titleId}>{title}</h3>
          </div>
          <button
            className="app-dialog-close-btn"
            onClick={() => {
              if (dialog.type === "confirm") dialog.resolve(false);
              else if (dialog.type === "prompt") dialog.resolve(null);
              else dialog.resolve();
            }}
            title={t("dialog.close")}
            aria-label={t("dialog.close")}
          >
            <X size={16} />
          </button>
        </div>

        <div className="app-dialog-body">
          {hasMessage ? <p className="app-dialog-message" id={messageId}>{message}</p> : null}

          {dialog.type === "prompt" ? (
            <div className="app-dialog-prompt-field">
              <input
                ref={inputRef}
                type="text"
                value={inputValue}
                placeholder={placeholder}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    submitPrompt();
                  }
                }}
              />
              {validationErrorText ? <small className="app-dialog-field-error">{validationErrorText}</small> : null}
            </div>
          ) : null}
        </div>

        <div className="app-dialog-footer">
          {dialog.type === "confirm" ? (
            <>
              <button className="secondary-button" onClick={() => dialog.resolve(false)}>
                {cancelText}
              </button>
              <button
                ref={confirmBtnRef}
                className={dialog.options.danger ? "danger-button" : "primary-button"}
                onClick={() => dialog.resolve(true)}
              >
                {confirmText}
              </button>
            </>
          ) : dialog.type === "prompt" ? (
            <>
              <button className="secondary-button" onClick={() => dialog.resolve(null)}>
                {cancelText}
              </button>
              <button className="primary-button" onClick={submitPrompt}>
                {confirmText}
              </button>
            </>
          ) : (
            <button ref={confirmBtnRef} className="primary-button" onClick={() => dialog.resolve()}>
              {dialog.options.confirmTextKey
                ? translateOr(dialog.options.confirmTextKey, dialog.options.confirmText || t("dialog.gotIt"))
                : dialog.options.confirmText || t("dialog.gotIt")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
