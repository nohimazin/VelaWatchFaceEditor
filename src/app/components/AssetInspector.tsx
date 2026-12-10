import { memo, useMemo, useState, useEffect, useCallback } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Binary,
  Braces,
  ChevronDown,
  Check,
  Copy,
  Download,
  Edit3,
  Eye,
  File,
  FileCode,
  FileText,
  Layers,
  RefreshCw,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import {
  isImageAsset,
  normalizePath,
  type WatchfaceProject,
} from "../core/model";
import {
  RESOURCE_DEFINITION_MAP,
  THEME_FIELDS,
  WATCHFACE_FIELDS,
} from "../editor/manifestEditorSchema";
import { useEditorStore, type Selection } from "../store/editorStore";
import { dialogManager } from "../core/dialog";
import {
  deleteResourceFile,
  writeResourceTextFile,
  writeResourceBinaryFile,
  createProjectAssetFromBytes,
} from "../core/projectIO";
import { convertImageToLvgl, type LvglImageConversionResult } from "../core/lvglImageEncoder";
import { InspectorCard, InspectorHeader, InspectorNavigation } from "./Inspector";
import { CodeEditorDialog } from "./dialogs/CodeEditorDialog";
import { CodeMirrorEditor, type CodeLanguage } from "./editor/CodeMirrorEditor";
import { t, translateOr, useTranslation } from "../i18n";
import type { Language, TranslationKey } from "../i18n";

export type AssetReference =
  | { kind: "watchface"; fieldLabel: string; fieldLabelKey?: TranslationKey; selection: Selection }
  | { kind: "theme"; themeId: string; themeName: string; fieldLabel: string; fieldLabelKey?: TranslationKey; selection: Selection }
  | { kind: "resource"; resourceId: string; resourceName: string; resourceType: string; resourceTypeKey?: TranslationKey; fieldLabel: string; fieldLabelKey?: TranslationKey; selection: Selection }
  | { kind: "child"; resourceId: string; resourceName: string; resourceType: string; resourceTypeKey?: TranslationKey; childIndex: number; fieldLabel: string; fieldLabelKey?: TranslationKey; selection: Selection };

export function findAssetReferences(project: WatchfaceProject, assetPath: string): AssetReference[] {
  const normalizedTarget = normalizePath(assetPath);
  const results: AssetReference[] = [];

  // 1. 表盘根配置引用检查
  for (const [key, value] of Object.entries(project.watchface)) {
    if (value && normalizePath(value) === normalizedTarget) {
      const fieldDef = WATCHFACE_FIELDS.find((f) => f.key === key);
      const fieldLabel = translateOr(fieldDef?.labelKey, fieldDef?.label ?? (key === "preview" ? translateOr("inspector.previewImage", "预览图片") : key));
      results.push({
        kind: "watchface",
        fieldLabel,
        fieldLabelKey: fieldDef?.labelKey,
        selection: { kind: "project" },
      });
    }
  }

  // 2. 主题引用检查
  for (const theme of project.themes) {
    for (const [key, value] of Object.entries(theme.attrs)) {
      if (value && normalizePath(value) === normalizedTarget) {
        const fieldDef = THEME_FIELDS.find((f) => f.key === key);
        results.push({
          kind: "theme",
          themeId: theme.id,
          themeName: theme.attrs.name || translateOr("inspector.unnamedTheme", "未命名主题"),
          fieldLabel: translateOr(fieldDef?.labelKey, fieldDef?.label ?? key),
          fieldLabelKey: fieldDef?.labelKey,
          selection: { kind: "theme", themeId: theme.id },
        });
      }
    }
  }

  // 3. 资源及子项引用检查
  for (const resource of project.resources) {
    const resDef = RESOURCE_DEFINITION_MAP[resource.type];
    const resourceName = resource.attrs.name || translateOr("resource.unnamed", "未命名资源");
    const resourceType = translateOr(resDef?.labelKey, resDef?.label ?? resource.type);

    for (const [key, value] of Object.entries(resource.attrs)) {
      if (value && normalizePath(value) === normalizedTarget) {
        const fieldDef = resDef?.fields.find((f) => f.key === key);
        results.push({
          kind: "resource",
          resourceId: resource.id,
          resourceName,
          resourceType,
          resourceTypeKey: resDef?.labelKey,
          fieldLabel: translateOr(fieldDef?.labelKey, fieldDef?.label ?? key),
          fieldLabelKey: fieldDef?.labelKey,
          selection: { kind: "resource", resourceId: resource.id },
        });
      }
    }

    if (resource.children && resDef?.child) {
      resource.children.forEach((child, childIndex) => {
        for (const [key, value] of Object.entries(child.attrs)) {
          if (value && normalizePath(value) === normalizedTarget) {
            const childFieldDef = resDef.child?.fields.find((f) => f.key === key);
            results.push({
              kind: "child",
              resourceId: resource.id,
              resourceName,
              resourceType,
              resourceTypeKey: resDef?.labelKey,
              childIndex,
              fieldLabel: translateOr(childFieldDef?.labelKey, childFieldDef?.label ?? key),
              fieldLabelKey: childFieldDef?.labelKey,
              selection: { kind: "resource", resourceId: resource.id },
            });
          }
        }
      });
    }
  }

  return results;
}

export function labelForAssetReference(reference: AssetReference): string {
  const field = translateOr(reference.fieldLabelKey, reference.fieldLabel);
  const type = "resourceType" in reference ? translateOr(reference.resourceTypeKey, reference.resourceType) : "";
  switch (reference.kind) {
    case "watchface":
      return t("inspector.referenceWatchface", { field });
    case "theme":
      return t("inspector.referenceTheme", { name: reference.themeName, field });
    case "resource":
      return t("inspector.referenceResource", { type, name: reference.resourceName, field });
    case "child":
      return t("inspector.referenceChild", { type, name: reference.resourceName, index: reference.childIndex + 1, field });
  }
}

export function AssetReferences({ references }: { references: AssetReference[] }) {
  const { t } = useTranslation();
  const navigateTo = useEditorStore((state) => state.navigateTo);
  const [expanded, setExpanded] = useState(false);
  if (references.length === 0) return null;

  return (
    <section className="resource-references">
      <button
        className="resource-references-toggle"
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((current) => !current)}
      >
        <Layers size={15} />
        <span>{t("inspector.referenceCount", { count: references.length })}</span>
        <ChevronDown size={15} />
      </button>
      {expanded ? (
        <div className="resource-references-list">
          {references.map((reference, index) => (
            <button
              type="button"
              key={`${reference.kind}-${index}`}
              onClick={() => navigateTo(reference.selection)}
              title={t("inspector.jumpToReference")}
            >
              <span>{labelForAssetReference(reference)}</span>
              <ArrowUpRight size={14} />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function isTextAsset(path: string, blob?: Blob): boolean {
  if (/\.(lua|json|xml|txt|md|js|ts|css|html|csv)$/i.test(path)) return true;
  if (blob?.type?.startsWith("text/")) return true;
  return false;
}

/** 固定小数桁を現在の言語の表記で整形する。 */
function formatDecimal(value: number, language: Language | undefined, digits: number): string {
  if (!language) return value.toFixed(digits);
  return new Intl.NumberFormat(language, {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatFileSizeKB(bytes: number, language?: Language): string {
  if (bytes <= 0) return "0 KB";
  const kb = bytes / 1024;
  return `${formatDecimal(kb, language, 2)} KB`;
}

function formatBytes(bytes: number, language: Language): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${formatDecimal(kb, language, 2)} KB (${bytes.toLocaleString(language)} ${t("common.unitBytes")})`;
  const mb = kb / 1024;
  return `${formatDecimal(mb, language, 2)} MB (${bytes.toLocaleString(language)} ${t("common.unitBytes")})`;
}

export function formatDate(timestamp: number | undefined, language: Language): string {
  if (!timestamp) return t("common.unknown");
  const date = new Date(timestamp);
  if (isNaN(date.getTime())) return t("common.unknown");
  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
    timeStyle: "medium",
  }).format(date);
}

function getAspectRatio(w: number, h: number): string {
  if (!w || !h) return "";
  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(w, h);
  const rw = w / divisor;
  const rh = h / divisor;
  if (rw <= 32 && rh <= 32) {
    return `${rw}:${rh}`;
  }
  return `${(w / h).toFixed(2)}:1`;
}

export function getAssetTypeBadge(path: string, isImg: boolean, isText: boolean): {
  label: string;
  color: string;
  desc: string;
  category: "image" | "lua" | "data" | "text" | "binary" | "other";
} {
  const lower = path.toLowerCase();
  if (lower.endsWith(".png")) {
    return { label: "PNG", color: "#38a096", desc: t("file.formatPng"), category: "image" };
  }
  if (lower.endsWith(".rle")) {
    return { label: "LVGL RLE", color: "#d97706", desc: t("file.formatRle"), category: "image" };
  }
  if (lower.endsWith(".bin")) {
    if (isImg) {
      return { label: "LVGL BIN", color: "#2563eb", desc: t("file.formatBin"), category: "image" };
    }
    return { label: "BIN", color: "#64748b", desc: t("file.formatBinary"), category: "binary" };
  }
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) {
    return { label: "JPEG", color: "#0891b2", desc: t("file.formatJpeg"), category: "image" };
  }
  if (lower.endsWith(".webp")) {
    return { label: "WEBP", color: "#7c3aed", desc: t("file.formatWebp"), category: "image" };
  }
  if (lower.endsWith(".lua")) {
    return { label: "LUA", color: "#059669", desc: t("file.formatLua"), category: "lua" };
  }
  if (lower.endsWith(".json")) {
    return { label: "JSON", color: "#d97706", desc: t("file.formatJson"), category: "data" };
  }
  if (lower.endsWith(".xml")) {
    return { label: "XML", color: "#ea580c", desc: t("file.formatXml"), category: "data" };
  }
  if (lower.endsWith(".txt") || lower.endsWith(".md")) {
    return { label: "TXT", color: "#475569", desc: t("file.formatText"), category: "text" };
  }
  if (isText) {
    return { label: "TEXT", color: "#475569", desc: t("file.formatTextData"), category: "text" };
  }
  const ext = path.split(".").pop()?.toUpperCase() || "FILE";
  return { label: ext, color: "#64748b", desc: t("file.formatOther", { ext }), category: "other" };
}

export interface AssetInspectorProps {
  project: WatchfaceProject;
  assetPath: string;
  projectDirectory?: FileSystemDirectoryHandle | null;
}

export const AssetInspector = memo(function AssetInspector({
  project,
  assetPath,
  projectDirectory,
}: AssetInspectorProps) {
  const { t, language } = useTranslation();
  const asset = project.assets[assetPath];
  const removeAsset = useEditorStore((state) => state.removeAsset);
  const updateAssetContent = useEditorStore((state) => state.updateAssetContent);
  const addAsset = useEditorStore((state) => state.addAsset);
  const setSelection = useEditorStore((state) => state.setSelection);

  const [convertingFormat, setConvertingFormat] = useState<"rle" | "bin" | null>(null);
  const [conversionResult, setConversionResult] = useState<LvglImageConversionResult | null>(null);

  const [copied, setCopied] = useState(false);
  const [copiedContent, setCopiedContent] = useState(false);
  const [actualSizeView, setActualSizeView] = useState(false);
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);

  const [textContent, setTextContent] = useState<string | null>(null);
  const [loadingContent, setLoadingContent] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const isImg = asset ? isImageAsset(asset) : false;
  const isText = asset ? isTextAsset(assetPath, asset.blob) : false;
  const isLua = assetPath.toLowerCase().endsWith(".lua");
  const isXml = assetPath.toLowerCase().endsWith(".xml");
  const codeLanguage: CodeLanguage = isLua ? "lua" : isXml ? "xml" : "text";
  const filename = assetPath.split("/").at(-1) ?? "";
  const typeBadge = useMemo(() => getAssetTypeBadge(assetPath, isImg, isText), [assetPath, isImg, isText, language]);

  const width = asset?.width || naturalSize?.width || 0;
  const height = asset?.height || naturalSize?.height || 0;
  const dimensionsStr = width && height ? `${width} × ${height}` : null;
  const aspectRatioStr = width && height ? getAspectRatio(width, height) : "";

  const normalizedText = useMemo(
    () => (textContent ? textContent.replace(/\r\n/g, "\n") : ""),
    [textContent],
  );
  const textLines = useMemo(
    () => (normalizedText ? normalizedText.split("\n") : []),
    [normalizedText],
  );

  // 异步载入文本内容
  useEffect(() => {
    if (!asset?.blob || !isText) {
      setTextContent(null);
      return;
    }
    setLoadingContent(true);
    asset.blob
      .text()
      .then((txt) => {
        setTextContent(txt);
        setLoadingContent(false);
      })
      .catch(() => {
        setTextContent(null);
        setLoadingContent(false);
      });
  }, [asset?.blob, isText]);

  // 引用追踪
  const references = useMemo(
    () => findAssetReferences(project, assetPath),
    [project, assetPath, language],
  );

  // 复制路径
  const handleCopyPath = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(`resources/${assetPath}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = `resources/${assetPath}`;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }, [assetPath]);

  // 复制完整文本或代码
  const handleCopyContent = useCallback(async () => {
    if (textContent === null) return;
    try {
      await navigator.clipboard.writeText(textContent);
      setCopiedContent(true);
      setTimeout(() => setCopiedContent(false), 1500);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = textContent;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
      setCopiedContent(true);
      setTimeout(() => setCopiedContent(false), 1500);
    }
  }, [textContent]);

  // 切换选中资产时重置转换状态
  useEffect(() => {
    setConversionResult(null);
  }, [assetPath]);

  // LVGL 格式转换 (RLE / BIN)
  const handleConvert = useCallback(async (targetFormat: "rle" | "bin") => {
    if (!asset?.blob) return;
    setConvertingFormat(targetFormat);
    try {
      const res = await convertImageToLvgl(asset.blob, targetFormat, assetPath);
      setConversionResult(res);

      const newAsset = await createProjectAssetFromBytes(res.targetPath, res.data);
      addAsset(newAsset);

      if (projectDirectory) {
        await writeResourceBinaryFile(projectDirectory, res.targetPath, res.data);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "图像格式转换失败";
      void dialogManager.alert({
        title: "转换失败",
        message: msg,
        titleKey: "dialog.conversionFailedTitle",
        messageKey: err instanceof Error ? "dialog.errorDetails" : "dialog.conversionUnknownError",
        messageParams: err instanceof Error ? { detail: err.message } : undefined,
        type: "error",
      });
    } finally {
      setConvertingFormat(null);
    }
  }, [asset?.blob, assetPath, addAsset, projectDirectory]);

  // 下载转换后的文件
  const handleDownloadConverted = useCallback((res: LvglImageConversionResult) => {
    const blob = new Blob([res.data as unknown as BlobPart], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = res.targetFilename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  // 从弹窗大编辑器保存
  const handleSaveCode = useCallback(async (newContent: string) => {
    if (projectDirectory) {
      await writeResourceTextFile(projectDirectory, assetPath, newContent);
    }
    updateAssetContent(assetPath, newContent);
    setTextContent(newContent);
  }, [assetPath, projectDirectory, updateAssetContent]);


  // 永久删除文件
  const handleDeleteFile = useCallback(async () => {
    const ok = await dialogManager.confirm({
      title: "永久删除文件",
      titleKey: "file.deleteFileTitle",
      message: `确定永久删除 resources/${assetPath}？此操作无法恢复。已引用该文件的资源可能会受到影响。`,
      messageKey: "file.deleteFileMessage",
      messageParams: { path: assetPath },
      confirmText: "永久删除",
      confirmTextKey: "file.deleteFileConfirm",
      danger: true,
    });
    if (!ok) return;
    try {
      if (projectDirectory) {
        await deleteResourceFile(projectDirectory, assetPath);
      }
      removeAsset(assetPath);
    } catch (error) {
      void dialogManager.alert({
        title: "永久删除文件失败",
        message: error instanceof Error ? error.message : "永久删除文件失败",
        titleKey: "dialog.permanentlyDeleteFileFailedTitle",
        messageKey: error instanceof Error ? "dialog.errorDetails" : "dialog.permanentlyDeleteFileUnknownError",
        messageParams: error instanceof Error ? { detail: error.message } : undefined,
        type: "error",
      });
    }
  }, [assetPath, projectDirectory, removeAsset]);

  if (!asset) {
    return (
      <aside className="inspector panel-surface">
        <InspectorNavigation />
        <div className="inspector-body">
          <div className="empty-state-card">
            <FileText size={28} className="empty-state-icon" />
            <div className="empty-state-title">{t("file.fileNotExist")}</div>
            <div className="empty-state-desc">{t("file.notFoundMessage", { path: assetPath })}</div>
          </div>
        </div>
      </aside>
    );
  }

  // 头部图标渲染（图片保留棋盘，非图片使用精致卡片无棋盘）
  const renderHeaderPreview = () => {
    if (isImg) {
      return (
        <div className="resource-preview asset-header-preview" title={dimensionsStr ? t("file.dimensions", { size: dimensionsStr }) : typeBadge.desc}>
          <img src={asset.url} alt={filename} className="asset-header-img" />
        </div>
      );
    }

    let icon = <File size={26} color={typeBadge.color} />;
    if (typeBadge.category === "lua") {
      icon = <FileCode size={26} color="#059669" />;
    } else if (typeBadge.category === "data") {
      icon = <Braces size={26} color="#d97706" />;
    } else if (typeBadge.category === "binary") {
      icon = <Binary size={26} color="#64748b" />;
    } else if (typeBadge.category === "text") {
      icon = <FileText size={26} color="#2563eb" />;
    }

    return (
      <div
        className="asset-header-non-img-box"
        style={{
          backgroundColor: `${typeBadge.color}15`,
          borderColor: `${typeBadge.color}35`,
        }}
        title={typeBadge.desc}
      >
        {icon}
        <span
          className="asset-header-non-img-tag"
          style={{ color: typeBadge.color, backgroundColor: `${typeBadge.color}22` }}
        >
          {typeBadge.label}
        </span>
      </div>
    );
  };

  return (
    <aside className="inspector panel-surface">
      <InspectorNavigation />
      <InspectorHeader
        preview={renderHeaderPreview()}
        name={filename}
        namePlaceholder={t("file.unnamedFile")}
        dimensions={isImg ? dimensionsStr : formatFileSizeKB(asset.blob.size, language)}
        dimensionsUnit={isImg ? undefined : ""}
        disabled
      />
      <AssetReferences references={references} />

      <div className="inspector-body">
        {/* 1. 内容预览区（切图 / 代码 / 十六进制转储） */}
        {isImg ? (
          <InspectorCard
            title={t("file.cropPreview")}
            icon={<Eye size={15} className="card-icon" />}
            badge={
              <span
                className="asset-type-badge-pill"
                style={{ backgroundColor: `${typeBadge.color}1f`, color: typeBadge.color }}
              >
                {typeBadge.label}
              </span>
            }
            headerExtra={
              <button
                type="button"
                className="asset-preview-toggle-size"
                onClick={(e) => {
                  e.stopPropagation();
                  setActualSizeView((prev) => !prev);
                }}
                title={actualSizeView ? t("file.cropFitHint") : t("file.cropActualHint")}
              >
                {actualSizeView ? <ZoomOut size={13} /> : <ZoomIn size={13} />}
                <span>{actualSizeView ? t("file.fitToWindow") : t("file.actualSize")}</span>
              </button>
            }
          >
            <div className="asset-inspector-preview-box">
              <div className={`asset-inspector-preview-inner${actualSizeView ? " is-actual-size" : ""}`}>
                <img
                  src={asset.url}
                  alt={filename}
                  className="asset-inspector-img"
                  onLoad={(e) => {
                    const img = e.currentTarget;
                    if (img.naturalWidth && img.naturalHeight) {
                      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
                    }
                  }}
                />
              </div>

              {dimensionsStr ? (
                <div className="asset-preview-overlay-info">
                  <span className="asset-overlay-tag">{dimensionsStr} px</span>
                  {aspectRatioStr ? <span className="asset-overlay-tag">{aspectRatioStr}</span> : null}
                </div>
              ) : null}
            </div>
          </InspectorCard>
        ) : isText ? (
          <InspectorCard
            title={typeBadge.category === "lua" ? t("file.luaPreview") : t("file.textPreview")}
            icon={typeBadge.category === "lua" ? <FileCode size={15} className="card-icon" /> : <FileText size={15} className="card-icon" />}
            badge={
              <span
                className="asset-type-badge-pill"
                style={{ backgroundColor: `${typeBadge.color}1f`, color: typeBadge.color }}
              >
                {textContent !== null ? t("file.lines", { count: textLines.length }) : typeBadge.label}
              </span>
            }
            headerExtra={
              <div className="asset-code-header-actions">
                <button
                  type="button"
                  className="asset-code-action-btn is-edit"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsEditorOpen(true);
                  }}
                  title={t("file.editInWindow")}
                >
                  <Edit3 size={12} />
                  <span>{t("file.edit")}</span>
                </button>
                <button
                  type="button"
                  className="asset-code-action-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleCopyContent();
                  }}
                  title={t("file.copyFullScript")}
                >
                  {copiedContent ? <Check size={12} color="#059669" /> : <Copy size={12} />}
                  <span>{copiedContent ? t("common.copied") : t("common.copyCode")}</span>
                </button>
              </div>
            }
          >
            <div className="asset-code-preview-container">
              {loadingContent ? (
                <div className="asset-code-loading">{t("file.readingScript")}</div>
              ) : textContent !== null ? (
                <CodeMirrorEditor
                  value={normalizedText}
                  language={codeLanguage}
                  readOnly
                />
              ) : (
                <div className="asset-code-empty">{t("file.cannotReadText")}</div>
              )}
            </div>
          </InspectorCard>
        ) : null}

        {/* LVGL 格式转换卡片 (RLE / BIN) */}
        {isImg ? (
          <InspectorCard
            title={t("file.lvglConversion")}
            icon={<Sparkles size={15} className="card-icon" />}
            badge={
              <span
                className="asset-type-badge-pill"
                style={{ backgroundColor: "rgba(28, 124, 119, 0.12)", color: "#1c7c77" }}
              >
                {t("file.nativeFormat")}
              </span>
            }
          >
            <div className="asset-convert-container">
              <p className="asset-convert-hint">
                {t("file.conversionHint")}
              </p>

              <div className="asset-convert-grid">
                <button
                  type="button"
                  className="asset-convert-btn"
                  disabled={convertingFormat !== null || assetPath.toLowerCase().endsWith(".rle")}
                  onClick={() => handleConvert("rle")}
                  title={assetPath.toLowerCase().endsWith(".rle") ? t("file.alreadyRle") : t("file.convertRle")}
                >
                  <div className="asset-convert-btn-header">
                    <span className="asset-convert-btn-title">
                      {convertingFormat === "rle" ? <RefreshCw size={13} className="spin" /> : <Binary size={13} />}
                      {t("file.toRle")}
                    </span>
                    <span className="asset-convert-btn-tag is-rle">{t("file.recommendedBackground")}</span>
                  </div>
                  <span className="asset-convert-btn-desc">
                    {t("file.rleHint")}
                  </span>
                </button>

                <button
                  type="button"
                  className="asset-convert-btn"
                  disabled={convertingFormat !== null || assetPath.toLowerCase().endsWith(".bin")}
                  onClick={() => handleConvert("bin")}
                  title={assetPath.toLowerCase().endsWith(".bin") ? t("file.alreadyBin") : t("file.convertBin")}
                >
                  <div className="asset-convert-btn-header">
                    <span className="asset-convert-btn-title">
                      {convertingFormat === "bin" ? <RefreshCw size={13} className="spin" /> : <Binary size={13} />}
                      {t("file.toBin")}
                    </span>
                    <span className="asset-convert-btn-tag is-bin">{t("file.recommendedIcon")}</span>
                  </div>
                  <span className="asset-convert-btn-desc">
                    {t("file.binHint")}
                  </span>
                </button>
              </div>

              {conversionResult ? (
                <div className="asset-convert-result-card">
                  <div className="asset-convert-result-header">
                    <span>
                      {t("file.convertSuccess", { name: conversionResult.targetFilename })}
                    </span>
                  </div>

                  <div className="asset-convert-result-stats">
                    <span>
                      {formatBytes(conversionResult.sourceSize, language)} →{" "}
                      <strong>{formatBytes(conversionResult.targetSize, language)}</strong>
                    </span>
                    <span className="asset-convert-result-ratio">
                      {conversionResult.compressionRatio <= 0
                        ? `${conversionResult.compressionRatio.toFixed(1)}%`
                        : `+${conversionResult.compressionRatio.toFixed(1)}%`}
                    </span>
                  </div>

                  <div className="asset-convert-result-actions">
                    <button
                      type="button"
                      className="asset-convert-action-btn is-download"
                      onClick={() => handleDownloadConverted(conversionResult)}
                      title={t("file.downloadConverted")}
                    >
                      <Download size={12} />
                      <span>{t("file.downloadFile")}</span>
                    </button>
                    <button
                      type="button"
                      className="asset-convert-action-btn is-navigate"
                      onClick={() => setSelection({ kind: "asset", path: conversionResult.targetPath })}
                      title={t("file.viewNewFile")}
                    >
                      <ArrowRight size={12} />
                      <span>{t("file.viewFile")}</span>
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </InspectorCard>
        ) : null}

        {/* 2. 详细元数据 */}
        <InspectorCard
          title={t("file.fileInfo")}
          icon={<FileText size={15} className="card-icon" />}
        >
          <div className="asset-meta-table">
            <div className="asset-meta-row">
              <span className="asset-meta-label">{t("file.relativePath")}</span>
              <div className="asset-meta-value-with-action">
                <span className="asset-meta-path-text" title={`resources/${assetPath}`}>resources/{assetPath}</span>
                <button
                  type="button"
                  className="asset-mini-action-btn"
                  onClick={handleCopyPath}
                  title={t("file.copyRelativePath")}
                >
                  {copied ? <Check size={13} color="#059669" /> : <Copy size={13} />}
                  <span>{copied ? t("common.copied") : t("common.copy")}</span>
                </button>
              </div>
            </div>

            <div className="asset-meta-row">
              <span className="asset-meta-label">{t("file.fileType")}</span>
              <span className="asset-meta-value">{typeBadge.desc}</span>
            </div>

            <div className="asset-meta-row">
              <span className="asset-meta-label">{t("file.fileSize")}</span>
              <span className="asset-meta-value">
                {isImg ? formatBytes(asset.blob.size, language) : formatFileSizeKB(asset.blob.size, language)}
              </span>
            </div>

            {isText && textContent !== null ? (
              <div className="asset-meta-row">
                <span className="asset-meta-label">{t("file.codeLines")}</span>
                <span className="asset-meta-value">{t("file.lines", { count: textLines.length })}</span>
              </div>
            ) : null}

            {isImg && width && height ? (
              <>
                <div className="asset-meta-row">
                  <span className="asset-meta-label">{t("file.resolution")}</span>
                  <span className="asset-meta-value">{t("file.resolutionValue", { width, height, unit: t("common.unitPixel") })}</span>
                </div>
                {aspectRatioStr ? (
                  <div className="asset-meta-row">
                    <span className="asset-meta-label">{t("file.aspectRatio")}</span>
                    <span className="asset-meta-value">{aspectRatioStr}</span>
                  </div>
                ) : null}
              </>
            ) : null}

            {asset.lastModified ? (
              <div className="asset-meta-row">
                <span className="asset-meta-label">{t("file.modifiedTime")}</span>
                <span className="asset-meta-value">{formatDate(asset.lastModified, language)}</span>
              </div>
            ) : null}
          </div>
        </InspectorCard>

        {/* 3. 危险操作 */}
        <section className="inspector-danger-card">
          <button type="button" onClick={handleDeleteFile} title={t("file.deleteFromDisk")}>
            <Trash2 size={15} /> {t("file.deleteFileTitle")}
          </button>
        </section>
      </div>

      {isText && textContent !== null ? (
        <CodeEditorDialog
          open={isEditorOpen}
          assetPath={assetPath}
          initialContent={normalizedText}
          onSave={handleSaveCode}
          onClose={() => setIsEditorOpen(false)}
        />
      ) : null}
    </aside>
  );
});
