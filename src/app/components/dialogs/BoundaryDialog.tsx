import { ShieldCheck, X } from "lucide-react";
import type { ParseResult } from "../../core/model";
import { translateDiagnosticLocation } from "../../core/diagnosticI18n";
import { useTranslation } from "../../i18n";

interface BoundaryDialogProps {
  result: ParseResult | null;
  onClose: () => void;
}

export function BoundaryDialog({ result, onClose }: BoundaryDialogProps) {
  const { t, translateOr } = useTranslation();
  if (!result) return null;

  return (
    <div className="modal-backdrop">
      <section className="modal boundary-dialog" role="alertdialog" aria-modal="true" aria-labelledby="boundary-dialog-title">
        <header className="modal-header">
          <div className="modal-header-title-wrap">
            <ShieldCheck size={20} className="boundary-header-icon" />
            <h2 id="boundary-dialog-title">{t("dialog.boundaryTitle")}</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label={t("dialog.boundaryClose")}>
            <X size={18} />
          </button>
        </header>
        <p>{t("dialog.boundaryBody")}</p>
        <div className="boundary-errors">
          {result.diagnostics.map((entry) => (
            <div key={entry.id}>
              <code>{translateDiagnosticLocation(entry.location)}</code>
              <span>{translateOr(entry.messageKey, entry.message, entry.messageParams)}</span>
            </div>
          ))}
        </div>
        <footer>
          <button className="primary-button" onClick={onClose}>
            {t("dialog.gotIt")}
          </button>
        </footer>
      </section>
    </div>
  );
}
