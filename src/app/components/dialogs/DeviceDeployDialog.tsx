import { useEffect, useRef, useState } from "react";
import {
  Smartphone,
  RefreshCw,
  Play,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  X,
  Loader2,
  Terminal,
  FileCheck2,
} from "lucide-react";
import { useEditorStore } from "../../store/editorStore";
import {
  checkAdbEnvironment,
  listAdbDevices,
  deployWatchfaceToDevice,
  type AdbDevice,
  type AdbEnvironmentStatus,
} from "../../core/adb";
import { watchfaceDisplayName } from "../../core/model";
import { getResourceBinFile, readResourceBinBytes } from "../../core/compiler/storage";
import { formatKilobyteSize } from "../../core/format";
import { isTauriApp, joinNativePath } from "../../core/nativeFileSystem";
import { useTranslation, type TranslationKey } from "../../i18n";

type DeployLogEntry =
  | { key: TranslationKey; params?: Record<string, string | number | boolean> }
  | { text: string };

type DeployStatusEntry = {
  key: TranslationKey;
  params?: Record<string, string | number | boolean>;
};

/** バックエンドログの言語に依存せず、失敗・成功の行を色分けする。 */
function logTone(text: string): string {
  if (/❌|失败|错误|失敗|エラー|error|failed|failure/i.test(text)) return "#f87171";
  if (/✔|✅|成功|完了|success|succeeded|\bdone\b/i.test(text)) return "#34d399";
  return "#e5e7eb";
}

/** `adb devices` の状態トークンを、現在の UI 言語の表示名へ変換する。 */
const ADB_STATE_LABEL_KEYS: Record<string, TranslationKey> = {
  device: "deploy.adbConnected",
  offline: "deploy.deviceStateOffline",
  unauthorized: "deploy.deviceStateUnauthorized",
  "no permissions": "deploy.deviceStateNoPermissions",
};

function adbStateLabel(state: string, t: (key: TranslationKey) => string): string {
  const key = ADB_STATE_LABEL_KEYS[state];
  return key ? t(key) : state;
}

interface DeviceDeployDialogProps {
  open: boolean;
  onClose: () => void;
  directory?: FileSystemDirectoryHandle | null;
  binBytes?: Uint8Array | number[] | null;
  defaultWatchfaceId?: string;
}

export function DeviceDeployDialog({
  open,
  onClose,
  directory,
  binBytes,
  defaultWatchfaceId,
}: DeviceDeployDialogProps) {
  const { t, language } = useTranslation();
  const project = useEditorStore((state) => state.project);

  // 表盘名称（展示用）
  const watchfaceName = watchfaceDisplayName(project) || project.watchface.name || project.description.name || t("project.untitled");

  // 表盘 ID（手环内部目录命名用，优先从 manifest.xml 的 watchface.id 读取，其次 description.xml 的 pkgName，其次目录名）
  const resolveWatchfaceId = () =>
    defaultWatchfaceId ||
    project.watchface.id ||
    project.description.pkgName ||
    directory?.name ||
    "test_watchface";

  const [watchfaceId, setWatchfaceId] = useState<string>(resolveWatchfaceId());

  // resource.bin 文件状态检测
  const [checkingBin, setCheckingBin] = useState(false);
  const [binFileInfo, setBinFileInfo] = useState<{
    size: number;
    lastModified?: number;
    nativePath?: string;
  } | null>(null);

  // ADB 环境与模拟器
  const [envStatus, setEnvStatus] = useState<AdbEnvironmentStatus | null>(null);
  const [checkingEnv, setCheckingEnv] = useState(false);
  const [devices, setDevices] = useState<AdbDevice[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<string>("");
  const [loadingDevices, setLoadingDevices] = useState(false);

  // 执行阶段与日志
  const [deploying, setDeploying] = useState(false);
  const [statusMessage, setStatusMessage] = useState<DeployStatusEntry | null>(null);
  const [logs, setLogs] = useState<DeployLogEntry[]>([]);
  const [deploySuccess, setDeploySuccess] = useState<boolean | null>(null);

  const logEndRef = useRef<HTMLDivElement>(null);

  // 自动滚动日志
  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  // 检查已存的 resource.bin
  const checkBinStatus = async () => {
    setCheckingBin(true);
    try {
      if (binBytes) {
        setBinFileInfo({
          size: binBytes.length,
          lastModified: Date.now(),
        });
        return;
      }

      if (!directory) {
        setBinFileInfo(null);
        return;
      }

      const file = await getResourceBinFile(directory);
      if (file) {
        let nativePath: string | undefined = undefined;
        if ("absolutePath" in directory && typeof (directory as { absolutePath: string }).absolutePath === "string") {
          nativePath = joinNativePath((directory as { absolutePath: string }).absolutePath, "resource.bin");
        }
        setBinFileInfo({
          size: file.size,
          lastModified: file.lastModified,
          nativePath,
        });
      } else {
        setBinFileInfo(null);
      }
    } catch {
      setBinFileInfo(null);
    } finally {
      setCheckingBin(false);
    }
  };

  // 模拟器列表刷新
  const refreshDevices = async () => {
    setLoadingDevices(true);
    try {
      const devList = await listAdbDevices();
      setDevices(devList);
      if (devList.length > 0) {
        if (!selectedDevice || !devList.some((d) => d.id === selectedDevice)) {
          setSelectedDevice(devList[0].id);
        }
      } else {
        setSelectedDevice("");
      }
    } finally {
      setLoadingDevices(false);
    }
  };

  const initEnvironment = async () => {
    setCheckingEnv(true);
    try {
      const status = await checkAdbEnvironment();
      setEnvStatus(status);
      if (status.available) {
        await refreshDevices();
      }
    } finally {
      setCheckingEnv(false);
    }
  };

  useEffect(() => {
    if (open) {
      void initEnvironment();
      void checkBinStatus();
      setDeploySuccess(null);
      setLogs([]);
      setStatusMessage(null);
      setWatchfaceId(resolveWatchfaceId());
    }
  }, [open, directory, binBytes, defaultWatchfaceId, project.watchface.id, project.description.pkgName]);

  if (!open) return null;

  const hasBin = Boolean(binFileInfo || binBytes);
  const statusText = statusMessage ? t(statusMessage.key, statusMessage.params) : "";

  const handleStartDeploy = async () => {
    const targetId = watchfaceId.trim();
    if (!targetId) {
      setStatusMessage({ key: "deploy.idRequired" });
      return;
    }

    if (!hasBin) {
      setStatusMessage({ key: "deploy.noBin" });
      return;
    }

    setDeploying(true);
    setDeploySuccess(null);
    setLogs([{ key: "deploy.start", params: { id: targetId } }]);
    setStatusMessage({ key: "deploy.preparing" });

    try {
      let finalBytes: number[] | null = null;
      let finalPath: string | null = null;

      if (binBytes) {
        finalBytes = Array.from(binBytes);
      } else if (binFileInfo?.nativePath) {
        finalPath = binFileInfo.nativePath;
      } else if (directory) {
        const rawBytes = await readResourceBinBytes(directory);
        if (!rawBytes) {
          throw new Error(t("deploy.cannotReadBin"));
        }
        finalBytes = Array.from(rawBytes);
      } else {
        throw new Error(t("deploy.noAvailableBin"));
      }

      setLogs((prev) => [
        ...prev,
        finalPath
          ? { key: "deploy.readPhysical", params: { path: finalPath, size: (binFileInfo?.size ?? 0).toLocaleString(language) } }
          : { key: "deploy.loadBinary", params: { size: finalBytes!.length.toLocaleString(language) } },
        { key: "deploy.targetEmulator", params: { name: selectedDevice || t("deploy.defaultEmulator") } },
        { key: "deploy.installPath", params: { path: `/data/app/watchface/market/${targetId}/resource.bin` } },
      ]);

      setStatusMessage({ key: "deploy.pushing" });

      const res = await deployWatchfaceToDevice({
        deviceId: selectedDevice || null,
        pkgId: targetId,
        binBytes: finalBytes,
        binPath: finalPath,
        cleanCache: true,
        rebuildIndex: true,
        reboot: true,
      });

      setLogs((prev) => [...prev, ...res.logs.map((text) => ({ text }))]);

      if (res.success) {
        setDeploySuccess(true);
        setStatusMessage({ key: "deploy.success" });
      } else {
        setDeploySuccess(false);
        setStatusMessage(
          res.error
            ? { key: "deploy.failed", params: { reason: res.error } }
            : { key: "deploy.deployFailedFooter" },
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setLogs((prev) => [...prev, { key: "deploy.deployExceptionLog", params: { message: msg } }]);
      setDeploySuccess(false);
      setStatusMessage({ key: "deploy.statusException", params: { message: msg } });
    } finally {
      setDeploying(false);
    }
  };

  return (
    <div className="modal-backdrop">
      <section
        className="modal command-dialog device-deploy-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="device-deploy-title"
        onPointerDown={(e) => e.stopPropagation()}
        style={{ width: "min(640px, 94vw)" }}
      >
        <header className="modal-header">
          <div className="modal-header-title-wrap">
            <Smartphone size={18} className="device-deploy-icon" />
            <h2 id="device-deploy-title">{t("deploy.title")}</h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            disabled={deploying}
            aria-label={t("common.close")}
          >
            <X size={18} />
          </button>
        </header>

        <div className="deploy-dialog-body" style={{ padding: "16px 20px", display: "flex", flexDirection: "column", gap: "14px" }}>
          
          {/* 【顶部：表盘相关分区】 */}
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {/* 表盘名称与表盘ID分别显示 */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
              <div>
                <label style={{ fontSize: "12px", fontWeight: 600, color: "#4b5563", marginBottom: "4px", display: "block" }}>
                  {t("deploy.watchfaceName")}
                </label>
                <div
                  style={{
                    height: "34px",
                    borderRadius: "5px",
                    border: "1px solid #e5e7eb",
                    backgroundColor: "#f9fafb",
                    padding: "0 10px",
                    fontSize: "13px",
                    display: "flex",
                    alignItems: "center",
                    color: "#111827",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                  title={watchfaceName}
                >
                  {watchfaceName}
                </div>
              </div>

              <div>
                <label style={{ fontSize: "12px", fontWeight: 600, color: "#4b5563", marginBottom: "4px", display: "block" }}>
                  {t("deploy.idLabel")}
                </label>
                <input
                  type="text"
                  value={watchfaceId}
                  onChange={(e) => setWatchfaceId(e.target.value)}
                  disabled={deploying}
                  placeholder={t("deploy.idPlaceholder")}
                  style={{
                    width: "100%",
                    height: "34px",
                    borderRadius: "5px",
                    border: "1px solid #d1d5db",
                    padding: "0 10px",
                    fontSize: "13px",
                    boxSizing: "border-box",
                    backgroundColor: "#fff",
                  }}
                />
              </div>
            </div>

            <div style={{ fontSize: "11px", color: "#6b7280", marginTop: "-2px" }}>
              {t("deploy.installPathLabel")} <code>/data/app/watchface/market/{watchfaceId || "..."}/resource.bin</code>
            </div>

            {/* resource.bin 状态检测 */}
            <div
              style={{
                padding: "9px 12px",
                borderRadius: "6px",
                fontSize: "12px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
                backgroundColor: hasBin ? "#f0fdf4" : "#fef2f2",
                border: `1px solid ${hasBin ? "#bbf7d0" : "#fecaca"}`,
                color: hasBin ? "#166534" : "#991b1b",
              }}
            >
              {checkingBin ? (
                <Loader2 size={16} className="spin" />
              ) : hasBin ? (
                <FileCheck2 size={16} color="#16a34a" />
              ) : (
                <AlertTriangle size={16} color="#dc2626" />
              )}

              <div style={{ flex: 1 }}>
                {checkingBin ? (
                  <span>{t("deploy.checkingBin")}</span>
                ) : hasBin ? (
                  <span>
                    <strong>{t("deploy.readyPrefix")}</strong>{t("deploy.ready")} <code>resource.bin</code>
                    {binFileInfo?.size ? ` (${formatKilobyteSize(binFileInfo.size, language)})` : ""}
                    {binFileInfo?.lastModified
                      ? ` · ${t("deploy.modifiedTimeLabel")} ${new Date(binFileInfo.lastModified).toLocaleTimeString(language, { hour12: false })}`
                      : ""}
                  </span>
                ) : (
                  <span>
                    <strong>{t("deploy.notFound")}</strong>{t("deploy.compileFirst")}
                  </span>
                )}
              </div>

              <button
                type="button"
                className="secondary-button"
                style={{ padding: "2px 8px", fontSize: "11px", height: "24px", whiteSpace: "nowrap", flexShrink: 0 }}
                disabled={checkingBin || deploying}
                onClick={() => void checkBinStatus()}
              >
                {t("deploy.refreshFile")}
              </button>
            </div>
          </div>

          {/* 分隔线 */}
          <div style={{ height: "1px", backgroundColor: "#e5e7eb" }} />

          {/* 【中间：模拟器相关分区】 */}
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {/* 1. ADB 环境状态条 */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 12px",
                borderRadius: "6px",
                fontSize: "12px",
                backgroundColor: envStatus?.available ? "#edf7f3" : "#fff8e6",
                border: `1px solid ${envStatus?.available ? "#b9d9ce" : "#f1db9b"}`,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {checkingEnv ? (
                  <Loader2 size={14} className="spin" />
                ) : envStatus?.available ? (
                  <CheckCircle2 size={14} color="#276b5d" />
                ) : (
                  <AlertTriangle size={14} color="#b45309" />
                )}
                <span style={{ color: envStatus?.available ? "#276b5d" : "#92400e" }}>
                  {checkingEnv
                    ? t("deploy.checkingAdb")
                    : envStatus?.available
                    ? t("deploy.adbReady", { version: envStatus.version?.split("\n")[0] || t("deploy.adbConnected") })
                    : t("deploy.adbNotReady", {
                        reason: !isTauriApp()
                          ? t("error.adbBrowser")
                          : envStatus?.error || t("deploy.adbPathHint"),
                      })}
                </span>
              </div>
              <button
                type="button"
                className="secondary-button"
                style={{ padding: "2px 8px", fontSize: "11px", height: "24px", whiteSpace: "nowrap", flexShrink: 0 }}
                disabled={checkingEnv || deploying}
                onClick={() => void initEnvironment()}
              >
                {t("deploy.recheck")}
              </button>
            </div>

            {/* 2. 目标模拟器选择与刷新 */}
            <div style={{ display: "grid", gridTemplateColumns: "max-content minmax(0, 1fr) auto", gap: "10px", alignItems: "center" }}>
              <label style={{ fontSize: "12px", fontWeight: 600, color: "#4b5563" }}>{t("deploy.targetEmulatorLabel")}</label>
              <select
                style={{
                  height: "34px",
                  borderRadius: "5px",
                  border: "1px solid #d1d5db",
                  padding: "0 10px",
                  fontSize: "13px",
                  backgroundColor: "#fff",
                }}
                value={selectedDevice}
                onChange={(e) => setSelectedDevice(e.target.value)}
                disabled={loadingDevices || deploying || devices.length === 0}
              >
                {devices.length === 0 ? (
                  <option value="">{t("deploy.noEmulator")}</option>
                ) : (
                  devices.map((d) => (
                    <option key={d.id} value={d.id}>
                      {t("deploy.deviceInstance", { id: d.id, state: adbStateLabel(d.state, t) })}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                className="secondary-button"
                style={{ height: "34px", padding: "0 10px", display: "flex", alignItems: "center", gap: "4px", whiteSpace: "nowrap" }}
                disabled={loadingDevices || deploying}
                onClick={() => void refreshDevices()}
                title={t("deploy.refreshEmulators")}
              >
                <RefreshCw size={14} className={loadingDevices ? "spin" : ""} />
                <span>{t("deploy.refresh")}</span>
              </button>
            </div>
          </div>

          {/* 分隔线 */}
          <div style={{ height: "1px", backgroundColor: "#e5e7eb" }} />

          {/* 【下部：控制台相关分区】 */}
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: "4px",
                fontSize: "12px",
                color: "#4b5563",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "4px", flexShrink: 0, whiteSpace: "nowrap" }}>
                <Terminal size={14} />
                <span>{t("deploy.console")}</span>
              </div>
              {statusText && (
                <span
                  title={statusText}
                  style={{
                    minWidth: 0,
                    flex: "1 1 auto",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    textAlign: "right",
                    fontSize: "11px",
                    color:
                      deploySuccess === true
                        ? "#059669"
                        : deploySuccess === false
                        ? "#dc2626"
                        : "#2563eb",
                  }}
                >
                  {statusText}
                </span>
              )}
            </div>
            <div
              style={{
                height: "130px",
                backgroundColor: "#111827",
                borderRadius: "5px",
                padding: "8px 12px",
                overflowY: "auto",
                fontFamily: "Consolas, monospace",
                fontSize: "11px",
                lineHeight: "1.5",
                color: "#10b981",
              }}
            >
              {logs.length === 0 ? (
                <span style={{ color: "#6b7280" }}>{t("deploy.waiting")}</span>
              ) : (
                logs.map((log, idx) => {
                  const text = "text" in log ? log.text : t(log.key, log.params);
                  return (
                    <div
                      key={idx}
                      style={{
                        color: logTone(text),
                        wordBreak: "break-all",
                      }}
                    >
                      {text}
                    </div>
                  );
                })
              )}
              <div ref={logEndRef} />
            </div>
          </div>
        </div>

        <footer
          className="modal-actions"
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "12px 20px",
            background: "#f9fafb",
            borderTop: "1px solid #e5e7eb",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            {deploySuccess === true && (
              <span style={{ color: "#059669", fontSize: "12px", display: "flex", alignItems: "center", gap: "4px" }}>
                <CheckCircle2 size={16} /> {t("deploy.deploySuccessFooter")}
              </span>
            )}
            {deploySuccess === false && (
              <span style={{ color: "#dc2626", fontSize: "12px", display: "flex", alignItems: "center", gap: "4px" }}>
                <XCircle size={16} /> {t("deploy.deployFailedFooter")}
              </span>
            )}
          </div>
          <div style={{ display: "flex", gap: "10px" }}>
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
              disabled={deploying}
            >
              {t("deploy.close")}
            </button>
            <button
              type="button"
              className="primary-button"
              disabled={deploying || !envStatus?.available || devices.length === 0 || !hasBin}
              onClick={() => void handleStartDeploy()}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                backgroundColor: !hasBin ? "#9ca3af" : "#059669",
                color: "#ffffff",
                cursor: !hasBin ? "not-allowed" : "pointer",
              }}
              title={!hasBin ? t("deploy.compileFirst") : t("deploy.pushAndApply")}
            >
              {deploying ? <Loader2 size={14} className="spin" /> : <Play size={14} />}
              <span>{deploying ? t("deploy.deploying") : t("deploy.startDeploy")}</span>
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
