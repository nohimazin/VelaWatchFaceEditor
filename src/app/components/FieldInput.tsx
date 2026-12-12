import { memo, useCallback, useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowUpRight, Calculator, ChevronDown, ChevronRight, File, Folder, RefreshCw, Search, X } from "lucide-react";
import { RESOURCE_DEFINITION_MAP, type FieldDefinition } from "../editor/manifestEditorSchema";
import { generateWatchfaceId, getDeviceProfile, isImageAsset, isPreviewResource, normalizePath, refName, type Attributes, type WatchfaceProject, type WatchfaceResource } from "../core/model";
import { getManifestAttributeAllowedValues } from "../device-definition";
import { getDataSourceValidationError } from "../core/validation";
import { translateDataSourceUnknown, translateOr, useTranslation } from "../i18n";
import { useEditorStore } from "../store/editorStore";
import { measureResource } from "../core/measure";
import { ResourceRenderer } from "./ResourceRenderer";
import { jumpAppLabelKey, resourceGroupLabelKey, resourceTypeLabelKey, themeTypeLabelKey } from "../editor/displayLabels";

interface FieldInputProps {
  field: FieldDefinition;
  value: string;
  project: WatchfaceProject;
  onChange: (value: string) => void;
  disabled?: boolean;
  target?: string;
  placeholder?: string;
  computableValue?: number | string;
  resourceAttrs?: Attributes;
}

interface AssetPathSelectProps {
  field: FieldDefinition;
  value: string;
  project: WatchfaceProject;
  onChange: (value: string) => void;
  disabled?: boolean;
  id?: string;
}

interface AssetEntry {
  path: string;
  file: string;
  folder: string;
}

export interface ComboboxOption {
  value: string;
  label?: string;
  detail?: string;
  preview?: ReactNode;
}

interface ComboboxInputProps {
  id?: string;
  value: string;
  options: ComboboxOption[] | (() => ComboboxOption[]);
  placeholder?: string;
  disabled?: boolean;
  onChange: (value: string) => void;
}

export function ComboboxInput({ id, value, options, placeholder, disabled = false, onChange }: ComboboxInputProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();
  const [activeIndex, setActiveIndex] = useState(-1);
  const optionId = (index: number) => `${listboxId}-option-${index}`;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const resolvedOptions = useMemo(() => {
    if (!open) return [];
    return typeof options === "function" ? options() : options;
  }, [open, options]);

  const query = value.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!query) return resolvedOptions;
    return resolvedOptions.filter((option) =>
      (option.label ?? option.value).toLowerCase().includes(query)
      || option.detail?.toLowerCase().includes(query)
    );
  }, [query, resolvedOptions]);
  const displayOptions = (filtered.length > 0 || !query) ? filtered : resolvedOptions;

  useEffect(() => {
    if (!open) {
      setActiveIndex(-1);
      return;
    }
    setActiveIndex((current) => {
      if (current >= 0 && current < displayOptions.length) return current;
      const selected = displayOptions.findIndex((option) => option.value === value);
      return selected >= 0 ? selected : displayOptions.length > 0 ? 0 : -1;
    });
  }, [open, displayOptions, value]);

  const selectOption = (option: ComboboxOption) => {
    onChange(option.value);
    setOpen(false);
    inputRef.current?.focus();
  };

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        event.preventDefault();
        if (!open) {
          setOpen(true);
          return;
        }
        if (displayOptions.length === 0) return;
        const delta = event.key === "ArrowDown" ? 1 : -1;
        setActiveIndex((current) => {
          const base = current < 0 ? (delta > 0 ? -1 : 0) : current;
          return (base + delta + displayOptions.length) % displayOptions.length;
        });
        return;
      }
      case "Enter": {
        if (!open) return;
        const option = displayOptions[activeIndex];
        if (!option) return;
        event.preventDefault();
        selectOption(option);
        return;
      }
      case "Escape":
        if (open) {
          event.preventDefault();
          setOpen(false);
        }
        return;
      case "Tab":
        if (open) setOpen(false);
        return;
      default:
        return;
    }
  };

  const showClear = open && Boolean(value) && !disabled;

  return (
    <div className={`combobox${open ? " is-open" : ""}${showClear ? " has-clear" : ""}`} ref={rootRef}>
      <input
        id={id}
        ref={inputRef}
        className="combobox-input"
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={open && activeIndex >= 0 ? optionId(activeIndex) : undefined}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActiveIndex(0);
        }}
        onKeyDown={handleInputKeyDown}
      />
      {showClear ? (
        <button
          type="button"
          className="combobox-clear"
          tabIndex={-1}
          aria-label={t("inspector.clearContent")}
          title={t("inspector.clearContent")}
          onMouseDown={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onChange("");
            inputRef.current?.focus();
          }}
        >
          <X size={13} />
        </button>
      ) : null}
      <button
        type="button"
        className="combobox-toggle"
        tabIndex={-1}
        aria-label={t("inspector.expandOptions")}
        aria-expanded={open}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <ChevronDown size={15} />
      </button>
      {open ? (
        <div className="combobox-popup" role="listbox" id={listboxId}>
          {resolvedOptions.length === 0 ? (
            <div className="combobox-empty">{t("inspector.noReference")}</div>
          ) : displayOptions.length === 0 ? (
            <div className="combobox-empty">{t("inspector.noMatch")}</div>
          ) : (
            displayOptions.map((option, index) => (
              <button
                key={option.value}
                id={optionId(index)}
                type="button"
                role="option"
                aria-selected={option.value === value}
                tabIndex={-1}
                className={`combobox-option${option.preview ? " has-preview" : ""}${option.value === value ? " is-selected" : ""}${index === activeIndex ? " is-active" : ""}`}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => selectOption(option)}
              >
                {option.preview ? <span className="combobox-option-preview">{option.preview}</span> : null}
                <span className="combobox-option-label">{option.label ?? option.value}</span>
                {option.detail ? <span className="combobox-option-detail">{option.detail}</span> : null}
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}

/** 资源引用下拉项的统一静态缩略预览。 */
const ResourceReferenceThumbnail = memo(function ResourceReferenceThumbnail({ project, resource }: { project: WatchfaceProject; resource: WatchfaceResource }) {
  const previewColor = useEditorStore((state) => state.previewColor);
  const previewTemperatureUnit = useEditorStore((state) => state.previewTemperatureUnit);
  const previewMetrics = useEditorStore((state) => state.previewMetrics);
  const colors = (project.watchface.colorGroupTable || project.watchface.recolorTable || "")
    .split(",").map((color) => color.trim()).filter(Boolean);
  const color = colors.includes(previewColor) ? previewColor : colors[0] ?? "";
  const dimensions = measureResource(project, resource, color);
  const width = dimensions.width || Number(resource.attrs.w) || 32;
  const height = dimensions.height || Number(resource.attrs.h) || 32;
  const scale = Math.min(1, 28 / width, 28 / height);
  const offsetX = (28 - width * scale) / 2;
  const offsetY = (28 - height * scale) / 2;

  return (
    <span className="resource-reference-thumb">
      <span className="resource-reference-thumb-renderer" style={{ left: offsetX, top: offsetY, transform: `scale(${scale})` }}>
        <ResourceRenderer
          project={project}
          resource={resource}
          resourceName={resource.attrs.name || resource.id}
          now={new Date()}
          preview={{ color, elapsedMs: 0, temperatureUnit: previewTemperatureUnit, metrics: previewMetrics }}
          frameIndex={0}
        />
      </span>
    </span>
  );
});

interface ResourceReferenceSelectProps {
  id?: string;
  value: string;
  project: WatchfaceProject;
  resources: WatchfaceResource[];
  disabled?: boolean;
  allowPreviewResources?: boolean;
  onChange: (value: string) => void;
}

/** 资源属性与组合子项共用的引用选择器。 */
export function ResourceReferenceSelect({
  id,
  value,
  project,
  resources,
  disabled = false,
  allowPreviewResources = false,
  onChange,
}: ResourceReferenceSelectProps) {
  const { t, language } = useTranslation();
  const getOptions = useCallback((): ComboboxOption[] => {
    const validResources = allowPreviewResources
      ? resources
      : resources.filter((resource) => !isPreviewResource(resource));
    const options: ComboboxOption[] = validResources.map((resource) => ({
      value: `@${resource.attrs.name}`,
      label: `@${resource.attrs.name}`,
      detail: t("inspector.referenceOptionDetail", {
        group: translateOr(resourceGroupLabelKey(RESOURCE_DEFINITION_MAP[resource.type]?.group ?? "base"), RESOURCE_DEFINITION_MAP[resource.type]?.group ?? "base"),
        label: translateOr(resourceTypeLabelKey(resource.type), RESOURCE_DEFINITION_MAP[resource.type]?.label || resource.type),
      }),
      preview: <ResourceReferenceThumbnail project={project} resource={resource} />,
    }));
    if (value && !options.some((option) => option.value === value)) {
      options.unshift({ value, label: value, detail: t("inspector.invalidReference") });
    }
    return options;
  }, [allowPreviewResources, project, resources, value, t, language]);

  return <ComboboxInput id={id} value={value} options={getOptions} disabled={disabled} placeholder={t("common.notSet")} onChange={onChange} />;
}

interface AssetFolderNode {
  name: string;
  path: string; // 相对 resources/ 的完整路径
  folders: AssetFolderNode[];
  files: AssetEntry[];
}

export function AssetPathSelect({ field, value, project, onChange, disabled = false, id }: AssetPathSelectProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState("");
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(() => new Set());
  const rootRef = useRef<HTMLDivElement>(null);
  const popupId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const isImageEntry = (entryPath: string) => {
    const asset = project.assets[entryPath];
    return asset ? isImageAsset(asset) : /\.(png|jpe?g|gif|webp|bmp)$/i.test(entryPath);
  };
  const entries: AssetEntry[] = Object.keys(project.assets)
    .filter((path) => field.assetType !== "image" || isImageEntry(path))
    .map((path) => {
      const index = path.lastIndexOf("/");
      return {
        path,
        file: index === -1 ? path : path.slice(index + 1),
        folder: index === -1 ? "" : path.slice(0, index),
      };
    });

  // 构建目录树：根目录 → 子目录（按名称自然排序）→ 文件（按名称自然排序）
  const buildTree = (): AssetFolderNode => {
    const root: AssetFolderNode = { name: "resources", path: "", folders: [], files: [] };
    for (const entry of entries) {
      let node = root;
      let currentPath = "";
      for (const part of entry.folder.split("/")) {
        if (!part) continue;
        currentPath = currentPath ? `${currentPath}/${part}` : part;
        let child = node.folders.find((folder) => folder.name === part);
        if (!child) {
          child = { name: part, path: currentPath, folders: [], files: [] };
          node.folders.push(child);
        }
        node = child;
      }
      node.files.push(entry);
    }
    const sortNode = (node: AssetFolderNode) => {
      node.folders.sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true, sensitivity: "base" }));
      node.files.sort((left, right) => left.file.localeCompare(right.file, undefined, { numeric: true, sensitivity: "base" }));
      node.folders.forEach(sortNode);
    };
    sortNode(root);
    return root;
  };

  const tree = buildTree();
  const normalizedFilter = filter.trim().toLowerCase();
  const matchesFilter = (entry: AssetEntry) => !normalizedFilter
    || entry.file.toLowerCase().includes(normalizedFilter)
    || entry.path.toLowerCase().includes(normalizedFilter);
  const nodeHasMatch = (node: AssetFolderNode): boolean => node.files.some(matchesFilter) || node.folders.some(nodeHasMatch);
  const expandSelectedPath = () => {
    const selectedFolder = selected?.folder;
    if (!selectedFolder) return;
    const parts = selectedFolder.split("/");
    setExpandedFolders((current) => {
      const next = new Set(current);
      for (let index = 1; index <= parts.length; index += 1) next.add(parts.slice(0, index).join("/"));
      return next;
    });
  };

  const selected = entries.find((entry) => entry.path === value);
  const thumbOf = (entry: AssetEntry) => {
    if (!isImageEntry(entry.path)) {
      return <span className="asset-picker-thumb asset-picker-thumb-empty"><File size={13} /></span>;
    }
    const url = project.assets[entry.path]?.url;
    return url
      ? <span className="asset-picker-thumb"><img src={url} alt="" /></span>
      : <span className="asset-picker-thumb asset-picker-thumb-empty" />;
  };

  return (
    <div className="asset-picker" ref={rootRef}>
      <button
        id={id}
        type="button"
        className={`asset-picker-trigger${value ? " has-value" : ""}`}
        disabled={disabled}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={open ? popupId : undefined}
        onClick={() => setOpen((current) => {
          const next = !current;
          if (next) expandSelectedPath();
          return next;
        })}
      >
        {selected ? (
          <>
            {thumbOf(selected)}
            <span className="asset-picker-value" title={selected.path}>{selected.file}</span>
          </>
        ) : value ? (
          <span className="asset-picker-value asset-picker-missing" title={value}>{t("inspector.fileMissing", { value })}</span>
        ) : (
          <span className="asset-picker-value asset-picker-placeholder">{t("inspector.chooseFile")}</span>
        )}
        <ChevronDown className="asset-picker-caret" size={15} />
      </button>
      {open ? (
        <div className="asset-picker-popup" role="dialog" id={popupId} aria-label={t("inspector.chooseFile")}>
          <label className="asset-picker-filter">
            <Search size={14} />
            <input value={filter} onChange={(event) => setFilter(event.target.value)} placeholder={t("inspector.filterFiles")} aria-label={t("inspector.filterFiles")} autoFocus />
            {filter ? <button type="button" onClick={() => setFilter("")} title={t("inspector.clearFilter")} aria-label={t("inspector.clearFilter")}><X size={13} /></button> : null}
          </label>
          <div className="asset-picker-results">
            {(() => {
              const renderFolder = (node: AssetFolderNode, depth: number): ReactNode => {
                if (!nodeHasMatch(node)) return null;
                const root = node.path === "";
                const expanded = root || Boolean(normalizedFilter) || expandedFolders.has(node.path);
                return (
                  <div key={node.path || "root"}>
                    {root ? <div className="asset-picker-group-label"><Folder size={14} /><span className="asset-picker-group-path">resources/</span></div> : (
                      <button
                        type="button"
                        className="asset-picker-group-label asset-picker-folder-toggle"
                        style={{ paddingLeft: 8 + depth * 14 }}
                        aria-expanded={expanded}
                        onClick={() => setExpandedFolders((current) => {
                          const next = new Set(current);
                          if (next.has(node.path)) next.delete(node.path);
                          else next.add(node.path);
                          return next;
                        })}
                      >
                        {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                        <Folder size={14} />
                        <span className="asset-picker-group-path">{node.name}</span>
                      </button>
                    )}
                    {expanded ? <>
                      {node.folders.map((child) => renderFolder(child, depth + 1))}
                      {node.files.filter(matchesFilter).map((entry) => (
                        <button
                          key={entry.path}
                          type="button"
                          aria-current={entry.path === value ? "true" : undefined}
                          className={`asset-picker-option${entry.path === value ? " is-selected" : ""}`}
                          style={{ paddingLeft: 24 + depth * 14 }}
                          onClick={() => { onChange(entry.path); setOpen(false); }}
                        >
                          {thumbOf(entry)}
                          <span className="asset-picker-file" title={entry.path}>{entry.file}</span>
                        </button>
                      ))}
                    </> : null}
                  </div>
                );
              };
              return nodeHasMatch(tree) ? renderFolder(tree, 0) : <div className="asset-picker-empty">{t("inspector.noMatchingFiles")}</div>;
            })()}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function MouseTooltip({ text, x, y }: { text: string; x: number; y: number }) {
  if (typeof document === "undefined") return null;
  const gap = 14;
  // 当光标右侧空间不足时翻转至左侧显示
  const isFlipX = x + gap + 220 > window.innerWidth;
  // 当光标下方空间不足时翻转至上方显示
  const isFlipY = y + 16 + 70 > window.innerHeight;

  const style: React.CSSProperties = {
    maxWidth: isFlipX
      ? `${Math.min(250, Math.max(120, x - gap - 16))}px`
      : `${Math.min(250, Math.max(120, window.innerWidth - x - gap - 16))}px`,
  };

  if (isFlipX) {
    // 翻到左侧时：通过定位 right 让气泡右边缘紧贴光标左侧 gap，无论气泡实际多宽都不会远离光标
    style.right = `${Math.max(8, window.innerWidth - x + gap)}px`;
  } else {
    // 正常在右侧时：气泡左边缘紧贴光标右侧 gap
    style.left = `${x + gap}px`;
  }

  if (isFlipY) {
    // 翻到上方时：通过定位 bottom 让气泡下边缘紧贴光标上方 12px，无论几行文字都不遮挡且紧凑
    style.bottom = `${Math.max(8, window.innerHeight - y + 12)}px`;
  } else {
    // 正常在下方时：气泡上边缘紧贴光标下方 16px
    style.top = `${y + 16}px`;
  }

  return createPortal(
    <div className="field-floating-tooltip" style={style}>
      {text}
    </div>,
    document.body,
  );
}

export function FieldInput({
  field,
  value,
  project,
  onChange,
  disabled = false,
  target,
  placeholder: customPlaceholder,
  computableValue,
  resourceAttrs,
}: FieldInputProps) {
  const { t } = useTranslation();
  const navigateTo = useEditorStore((state) => state.navigateTo);
  const previewColor = useEditorStore((state) => state.previewColor);
  const setPreviewColor = useEditorStore((state) => state.setPreviewColor);
  disabled = disabled || Boolean(field.readOnly);
  const allowedValues = target ? getManifestAttributeAllowedValues(project.device, target, field.key) : undefined;
  const id = `field-${field.key}`;
  const previewNote = field.previewSupport === "device"
    ? t("inspector.deviceRequired")
    : field.previewSupport === "partial"
      ? t("inspector.deviceDiff")
      : "";
  const helpText = [translateOr(field.helpKey, field.help ?? ""), previewNote].filter(Boolean).join(" · ");
  const [mousePos, setMousePos] = useState<{ x: number; y: number } | null>(null);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (helpText) {
      setMousePos({ x: e.clientX, y: e.clientY });
    }
  };

  const handleMouseLeave = () => {
    if (mousePos) setMousePos(null);
  };

  if (field.kind === "boolean") {
    const nextValue = value === "true" ? "false" : "true";
    let recolorBlocked = false;
    let recolorBlockedReason: string | null = null;

    if (nextValue === "true") {
      const hasRecolorTable = Boolean(project.watchface.recolorTable?.trim() || project.watchface.colorGroupTable?.trim());
      if (field.key === "recolorEnable") {
        if (!hasRecolorTable) {
          recolorBlocked = true;
          recolorBlockedReason = t("inspector.recolorTableRequired");
        }
      } else if (field.key === "supportRecolor") {
        if (!hasRecolorTable) {
          recolorBlocked = true;
          recolorBlockedReason = t("inspector.recolorTableRequired");
        } else if (!resourceAttrs?.ref?.trim()) {
          recolorBlocked = true;
          recolorBlockedReason = t("inspector.referenceAssetRequired");
        } else {
          const targetName = resourceAttrs.ref.replace(/^@/, "");
          const targetResource = project.resources.find((r) => r.attrs.name === targetName);
          if (!targetResource || targetResource.attrs.recolorEnable !== "true") {
            recolorBlocked = true;
            recolorBlockedReason = t("inspector.recolorNotEnabled");
          }
        }
      }
    }

    const nextValueBlocked = Boolean(allowedValues && !allowedValues.includes(nextValue)) || recolorBlocked;
    const blockedReason = recolorBlocked
      ? recolorBlockedReason
      : allowedValues && !allowedValues.includes(nextValue)
        ? t("inspector.unverifiedValue", { value: nextValue })
        : null;
    return (
      <div
        className={`field-row${disabled || nextValueBlocked ? " is-disabled" : ""}`}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        <label className="field-row-label" htmlFor={id}>
          <span className="field-label-text">
            {translateOr(field.labelKey, field.label)}
            {field.required ? <b className="field-required">*</b> : null}
          </span>
        </label>
        <div className="field-row-control field-row-switch">
          <button
            id={id}
            type="button"
            role="switch"
            aria-checked={value === "true"}
            className={`toggle${value === "true" ? " is-on" : ""}`}
            disabled={disabled || nextValueBlocked}
            onClick={() => onChange(value === "true" ? "false" : "true")}
          >
            <span />
          </button>
          {blockedReason ? <small className="field-error-inline">{blockedReason}</small> : null}
        </div>
        {mousePos && helpText ? <MouseTooltip text={helpText} x={mousePos.x} y={mousePos.y} /> : null}
      </div>
    );
  }

  const input = (() => {
    if (field.kind === "select") {
      const options = field.options?.filter((option) => !allowedValues || allowedValues.includes(option));
      const known = options?.includes(value) ?? false;
      const optionLabel = (option: string) => translateOr(themeTypeLabelKey(option), option);
      if (field.key === "jumpApp") {
        return (
          <ComboboxInput
            id={id}
            value={value}
            options={(options ?? []).map((option) => ({
              value: option,
              label: translateOr(jumpAppLabelKey(option), option),
              detail: option,
            }))}
            disabled={disabled}
            placeholder={t("inspector.appInput")}
            onChange={onChange}
          />
        );
      }
      return (
        <select id={id} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
          {!field.required ? <option value="">{t("common.notSet")}</option> : null}
          {value && !known ? <option value={value}>{t("inspector.customValue", { value })}</option> : null}
          {options?.map((option) => <option key={option} value={option}>{optionLabel(option)}</option>)}
        </select>
      );
    }

    if (allowedValues) {
      return (
        <select id={id} value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)}>
          {!field.required ? <option value="">{t("common.notSet")}</option> : null}
          {value && !allowedValues.includes(value) ? <option value={value}>{t("inspector.deviceUnverifiedValue", { value })}</option> : null}
          {allowedValues.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      );
    }

    if (field.kind === "reference") {
      const isWidgetArtwork = target === "Widget" && (field.key === "editBox" || field.key === "preview");
      const isThemePreview = target === "Theme" && field.key === "preview";
      const resources = project.resources.filter((resource) =>
        (isThemePreview || !isPreviewResource(resource))
        && (!field.referenceTypes || field.referenceTypes.includes(resource.type))
        && (!isWidgetArtwork || (resource.type === "Image" && normalizePath(resource.attrs.src ?? "").startsWith("_widget/")))
      );
      const targetResourceName = refName(value);
      const targetResource = targetResourceName
        ? project.resources.find((r) => r.attrs.name === targetResourceName)
        : undefined;

      return (
        <div className="reference-field-wrap">
          <ResourceReferenceSelect
            id={id}
            value={value}
            project={project}
            resources={resources}
            disabled={disabled}
            allowPreviewResources={isThemePreview}
            onChange={onChange}
          />
          {targetResource ? (
            <button
              type="button"
              className="child-jump-btn"
              onClick={() => navigateTo({ kind: "resource", resourceId: targetResource.id })}
              title={t("inspector.jumpToResource", { name: targetResource.attrs.name, type: translateOr(resourceTypeLabelKey(targetResource.type), RESOURCE_DEFINITION_MAP[targetResource.type]?.label || targetResource.type) })}
            >
              <ArrowUpRight size={14} />
            </button>
          ) : null}
        </div>
      );
    }

    if (field.kind === "textOrReference") {
      const references = project.resources.filter((resource) =>
        !isPreviewResource(resource) && (!field.referenceTypes || field.referenceTypes.includes(resource.type))
      );
      const options = references.map((resource) => {
        const name = `@${resource.attrs.name}`;
        const previewItem = resource.children?.find((c) => c.attrs.str)?.attrs.str;
        return {
          value: name,
          label: name,
          detail: previewItem
            ? `${translateOr(resourceTypeLabelKey(resource.type), RESOURCE_DEFINITION_MAP[resource.type]?.label || resource.type)} · ${previewItem}`
            : translateOr(resourceTypeLabelKey(resource.type), RESOURCE_DEFINITION_MAP[resource.type]?.label || resource.type),
        };
      });
      return (
        <ComboboxInput
          id={id}
          value={value}
          options={options}
          disabled={disabled}
          placeholder={field.required ? t("common.required") : t("inspector.textInput")}
          onChange={onChange}
        />
      );
    }

    if (field.kind === "dataSource") {
      const sources = getDeviceProfile(project.device).dataSources.codes;
      const options = Object.entries(sources).map(([name, code]) => ({ value: name, label: translateDataSourceUnknown(name), detail: `${name} · ${code}` }));
      const error = getDataSourceValidationError(project.device, value, field.key);
      return (
        <div className={`data-source-input${error ? " has-error" : ""}`}>
          <ComboboxInput
            id={id}
            value={value}
            options={options}
            disabled={disabled}
            placeholder={field.required ? t("common.required") : t("inspector.dataSourceInput")}
            onChange={onChange}
          />
          {error ? <small className="field-error-inline">{error.message}</small> : null}
        </div>
      );
    }

    if (field.kind === "colorGroup") {
      const colors = (project.watchface.colorGroupTable ?? "").split(",").map((entry) => entry.trim()).filter(Boolean);
      const noColors = colors.length === 0;
      return (
        <select id={id} value={value} disabled={disabled || noColors} onChange={(event) => onChange(event.target.value)}>
          <option value="">{noColors ? t("inspector.noColorGroupTable") : t("inspector.allColorSchemes")}</option>
          {value && !colors.includes(value) ? <option value={value}>{t("inspector.notInColorGroupTable", { value })}</option> : null}
          {colors.map((color) => <option key={color} value={color}>{color}</option>)}
        </select>
      );
    }

    if (field.kind === "asset") {
      const normalizedPath = normalizePath(value);
      const targetAsset = value ? project.assets[normalizedPath] : undefined;
      return (
        <div className="reference-field-wrap">
          <AssetPathSelect id={id} field={field} value={value} project={project} disabled={disabled} onChange={onChange} />
          {targetAsset ? (
            <button
              type="button"
              className="child-jump-btn"
              onClick={() => navigateTo({ kind: "asset", path: normalizedPath })}
              title={t("inspector.jumpToFile", { path: normalizedPath })}
            >
              <ArrowUpRight size={14} />
            </button>
          ) : null}
        </div>
      );
    }

    const placeholderText = customPlaceholder || (field.required ? t("common.required") : t("common.notSet"));
    const isColorTableField = field.key === "recolorTable" || field.key === "colorGroupTable";
    const parsedColors = isColorTableField
      ? value.split(",").map((c) => c.trim()).filter((c) => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c))
      : [];

    return (
      <div className={field.kind === "color" ? "color-input-wrap" : (field.action || computableValue !== undefined) ? "input-action-wrap" : undefined}>
        {field.kind === "color" ? (
          <input
            className="color-swatch"
            type="color"
            disabled={disabled}
            value={/^#[0-9a-f]{6}$/i.test(value) ? value : "#000000"}
            onChange={(event) => onChange(event.target.value)}
          />
        ) : null}
        <input
          id={id}
          type={field.kind === "number" ? "number" : "text"}
          value={value}
          min={field.min}
          max={field.max}
          step={field.step}
          placeholder={placeholderText}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        />
        {computableValue !== undefined ? (
          <button
            type="button"
            className="input-action-button"
            title={t("inspector.calculateSizeTooltip", { value: computableValue })}
            aria-label={t("inspector.calculateSize")}
            disabled={disabled}
            onClick={() => onChange(String(computableValue))}
          >
            <Calculator size={13} />
          </button>
        ) : null}
        {field.action === "generateWatchfaceId" ? (
          <button
            type="button"
            className="input-action-button"
            title={t("inspector.generateId")}
            aria-label={t("inspector.generateId")}
            disabled={disabled}
            onClick={() => onChange(generateWatchfaceId())}
          >
            <RefreshCw size={14} />
          </button>
        ) : null}
        {parsedColors.length > 0 ? (
          <div className="recolor-swatches-strip" role="group" aria-label={t("inspector.colorPreview")}>
            {parsedColors.map((color) => (
              <button
                key={color}
                type="button"
                className={`recolor-swatch-chip${color.toLowerCase() === previewColor.toLowerCase() ? " is-active" : ""}`}
                style={{ backgroundColor: color }}
                title={t("inspector.setPreviewColor", { color })}
                onClick={() => setPreviewColor(color)}
              >
                <span className="recolor-swatch-chip-hex">{color}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
    );
  })();

  return (
    <div
      className={`field-row${disabled ? " is-disabled" : ""}`}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <label className="field-row-label" htmlFor={id}>
        <span className="field-label-text">
          {translateOr(field.labelKey, field.label)}
          {field.required ? <b className="field-required">*</b> : null}
        </span>
      </label>
      <div className="field-row-control">
        {input}
        {disabled ? <small className="field-error-inline">{t("inspector.notEditable")}</small> : null}
      </div>
      {mousePos && helpText ? <MouseTooltip text={helpText} x={mousePos.x} y={mousePos.y} /> : null}
    </div>
  );
}
