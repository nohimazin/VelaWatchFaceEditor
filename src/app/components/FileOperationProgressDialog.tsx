import { useEffect, useRef } from "react";
import { LoaderCircle } from "lucide-react";
import type { ResourceFileProgress } from "../core/projectIO";
import { useTranslation, type Language } from "../i18n";

export interface FileOperationState {
  kind: "import" | "move";
  progress: ResourceFileProgress;
}

function formatBytes(bytes: number, language: Language): string {
  const decimal = (value: number) =>
    value.toLocaleString(language, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${decimal(bytes / 1024)} KB`;
  if (bytes < 1024 ** 3) return `${decimal(bytes / 1024 ** 2)} MB`;
  return `${decimal(bytes / 1024 ** 3)} GB`;
}

export function FileOperationProgressDialog({ operation }: { operation: FileOperationState | null }) {
  const { t, language } = useTranslation();
  const dialogRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (operation) dialogRef.current?.focus();
  }, [Boolean(operation)]);

  if (!operation) return null;
  const { progress } = operation;
  const ratio = progress.totalBytes > 0
    ? progress.writtenBytes / progress.totalBytes
    : progress.totalFiles > 0 ? progress.completedFiles / progress.totalFiles : 1;
  const percentage = Math.min(100, Math.max(0, Math.round(ratio * 100)));
  const title = operation.kind === "import" ? t("file.copyingToProject") : t("file.movingAssets");

  return (
    <div
      className="modal-backdrop file-operation-progress-backdrop"
      onPointerDown={(event) => { event.preventDefault(); event.stopPropagation(); }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <section
        ref={dialogRef}
        className="modal file-operation-progress-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="file-operation-progress-title"
        aria-describedby="file-operation-progress-note"
        tabIndex={-1}
        onKeyDown={(event) => event.preventDefault()}
      >
        <LoaderCircle className="file-operation-progress-spinner" size={34} />
        <h2 id="file-operation-progress-title">{title}</h2>
        <code title={`resources/${progress.currentPath}`}>resources/{progress.currentPath}</code>
        <div
          className="file-operation-progress-track"
          role="progressbar"
          aria-label={t("file.fileOperationProgress")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percentage}
        >
          <span style={{ width: `${percentage}%` }} />
        </div>
        <div className="file-operation-progress-status" aria-live="polite">
          <strong>{percentage}%</strong>
          <span>{t("file.fileProgressCount", { completed: progress.completedFiles, total: progress.totalFiles })}</span>
          <span>{formatBytes(progress.writtenBytes, language)} / {formatBytes(progress.totalBytes, language)}</span>
        </div>
        <p id="file-operation-progress-note">{t("file.doNotClose")}</p>
      </section>
    </div>
  );
}
