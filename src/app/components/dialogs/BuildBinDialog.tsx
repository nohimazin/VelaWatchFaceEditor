import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Smartphone } from "lucide-react";
import { useEditorStore } from "../../store/editorStore";
import { DeviceDeployDialog } from "./DeviceDeployDialog";
import {
  createCompileInput,
  WatchfaceCompileError,
  type CompileProgress,
  type CompileResult,
} from "../../core/compiler";
import { compileWatchfaceInWorker } from "../../core/compiler/workerClient";
import { writeResourceBin } from "../../core/compiler/storage";
import { createId, getDeviceDefinition, type Diagnostic } from "../../core/model";
import { withDiagnosticMessageKey } from "../../core/diagnosticI18n";
import { useTranslation } from "../../i18n";
import type { TranslationKey } from "../../i18n";
import { translateDiagnosticLocation } from "../../core/diagnosticI18n";

const BUILD_STAGE_KEYS: Record<CompileProgress["stage"], TranslationKey> = {
  prepare: "build.prepareAssets",
  "decode-images": "build.parsePng",
  "encode-resources": "build.encodeResources",
  assemble: "build.assembleBin",
};

interface BuildBinDialogProps {
  open: boolean;
  directory: FileSystemDirectoryHandle | null;
  diagnostics: Diagnostic[];
  clean: boolean;
  saving: boolean;
  onClose: () => void;
}

export function BuildBinDialog({
  open,
  directory,
  diagnostics,
  clean,
  saving,
  onClose,
}: BuildBinDialogProps) {
  const { t, translateOr, language } = useTranslation();
  const project = useEditorStore((state) => state.project);
  const contentRevision = useEditorStore((state) => state.contentRevision);
  const [phase, setPhase] = useState<"idle" | "compiling" | "writing" | "success" | "error">("idle");
  const [progress, setProgress] = useState<CompileProgress>({ stage: "prepare", completed: 0, total: 1 });
  const [result, setResult] = useState<CompileResult | null>(null);
  const [buildDiagnostics, setBuildDiagnostics] = useState<Diagnostic[]>([]);
  const [deployOpen, setDeployOpen] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const autoStarted = useRef(false);
  const errorCount = diagnostics.filter((entry) => entry.severity === "error").length;
  const working = phase === "compiling" || phase === "writing";

  useEffect(() => {
    if (!open) {
      controller.current?.abort();
      controller.current = null;
      setPhase("idle");
      setResult(null);
      setBuildDiagnostics([]);
      setDeployOpen(false);
      autoStarted.current = false;
    }
  }, [open]);

  const startBuild = async () => {
    if (working || errorCount > 0 || !clean || saving) return;
    const startRevision = contentRevision;
    const abortController = new AbortController();
    controller.current = abortController;
    setPhase("compiling");
    setResult(null);
    setBuildDiagnostics([]);
    try {
      const compiled = await compileWatchfaceInWorker(
        createCompileInput(project),
        { device: getDeviceDefinition(project.device) },
        setProgress,
        abortController.signal,
      );
      if (useEditorStore.getState().contentRevision !== startRevision) {
        throw new WatchfaceCompileError(t("build.changedDuringBuild"), [
          withDiagnosticMessageKey({
            id: createId("compile"),
            severity: "error",
            code: "project-changed-during-build",
            message: t("build.changedDuringBuild"),
            location: t("build.title"),
          }),
        ]);
      }
      setPhase("writing");
      if (directory) {
        await writeResourceBin(directory, compiled.bytes, abortController.signal);
      } else {
        const blob = new Blob([compiled.bytes as unknown as BlobPart], { type: "application/octet-stream" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "resource.bin";
        a.click();
        URL.revokeObjectURL(url);
      }
      setResult(compiled);
      setPhase("success");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        setPhase("idle");
        return;
      }
      setBuildDiagnostics(
        error instanceof WatchfaceCompileError && error.diagnostics.length
          ? error.diagnostics
          : [
              withDiagnosticMessageKey({
                id: createId("compile"),
                severity: "error",
                code: "build-or-write-failed",
                message: error instanceof Error ? error.message : t("build.buildFailed"),
                messageParams: { detail: error instanceof Error ? error.message : "" },
                location: "resource.bin",
              }),
            ],
      );
      setPhase("error");
    } finally {
      controller.current = null;
    }
  };

  useEffect(() => {
    if (!open || autoStarted.current) return;
    autoStarted.current = true;
    void startBuild();
  }, [open]);

  if (!open) return null;

  const reason = errorCount > 0
    ? t("build.validationErrors", { count: errorCount })
    : !clean
      ? t("build.notSaved")
      : saving
        ? t("build.saving")
        : "";

  const percentage = progress.total > 0 ? Math.round((progress.completed / progress.total) * 100) : 0;

  return (
    <div className="modal-backdrop">
      <section
        className="modal command-dialog build-dialog"
        onPointerDown={(event) => event.stopPropagation()}
      >
        {working ? (
          <div className="build-progress" aria-live="polite">
            <strong>{phase === "writing" ? t("build.writingBin") : t(BUILD_STAGE_KEYS[progress.stage])}</strong>
            <progress max={100} value={phase === "writing" ? 100 : percentage} />
            <span>
              {phase === "writing"
                ? t("build.transactionWrite")
                : t("build.progressCount", { completed: progress.completed, total: progress.total, percentage })}
            </span>
          </div>
        ) : null}

        {phase === "success" && result ? (
          <div className="build-result">
            <CheckCircle2 size={20} />
            <strong>{t("build.success")}</strong>
            <span>
              {t("build.summary", { bytes: result.size.toLocaleString(language), themes: result.faceCount, resources: result.resourceCount })}
            </span>
            <code>SHA-256 {result.sha256}</code>
          </div>
        ) : null}

        {buildDiagnostics.length ? (
          <div className="boundary-errors">
            {buildDiagnostics.map((entry) => (
              <div key={entry.id}>
                <code>{translateDiagnosticLocation(entry.location)}</code>
                <span>{translateOr(entry.messageKey, entry.message, entry.messageParams)}</span>
              </div>
            ))}
          </div>
        ) : null}

        {reason ? (
          <div className="command-warning">
            <AlertTriangle size={16} />
            <span>{reason}</span>
          </div>
        ) : null}

        <footer className="modal-actions" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            {phase === "success" && result ? (
              <button
                type="button"
                className="secondary-button"
                onClick={() => setDeployOpen(true)}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  color: "#059669",
                  borderColor: "#a7f3d0",
                  backgroundColor: "#ecfdf5",
                }}
              >
                <Smartphone size={14} />
                <span>{t("build.pushing")}</span>
              </button>
            ) : null}
          </div>
          <button className="primary-button" disabled={working} onClick={onClose}>
            {t("common.confirm")}
          </button>
        </footer>
      </section>

      {deployOpen && (
        <DeviceDeployDialog
          open={deployOpen}
          directory={directory}
          binBytes={result?.bytes}
          defaultWatchfaceId={project.watchface.id || project.description.pkgName || directory?.name}
          onClose={() => setDeployOpen(false)}
        />
      )}
    </div>
  );
}
