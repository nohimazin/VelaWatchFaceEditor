import { useMemo, useState } from "react";
import {
  Activity,
  Check,
  FolderTree,
  Maximize2,
  Minimize2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  collectProjectDataSources,
  metricValue,
} from "../core/metrics";
import { DATA_SOURCE_LABELS } from "../device-definition/dataSourceLabels";
import { translateCategory, translateDataSourceUnknown, useTranslation } from "../i18n";
import { useEditorStore } from "../store/editorStore";

interface MetricsDrawerProps {
  open: boolean;
  onClose: () => void;
}

// 分组归类全部数据源
const DATA_SOURCE_CATEGORIES: Array<{
  id: string;
  prefix: string[];
}> = [
  { id: "health", prefix: ["health"] },
  { id: "time", prefix: ["time", "date"] },
  { id: "weather", prefix: ["weather"] },
  { id: "system", prefix: ["system", "misc"] },
];

export function MetricsDrawer({ open, onClose }: MetricsDrawerProps) {
  const { t, language } = useTranslation();
  const project = useEditorStore((state) => state.project);
  const previewMetrics = useEditorStore((state) => state.previewMetrics);
  const setPreviewMetric = useEditorStore((state) => state.setPreviewMetric);
  const resetPreviewMetrics = useEditorStore((state) => state.resetPreviewMetrics);
  const navigateTo = useEditorStore((state) => state.navigateTo);

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("used");
  const [isExpanded, setIsExpanded] = useState(false);

  // 收集当前项目中实际使用的数据源
  const usedDataSources = useMemo(
    () => collectProjectDataSources(project),
    [project],
  );

  const usedSourceKeys = useMemo(
    () => new Set(usedDataSources.map((item) => item.source)),
    [usedDataSources],
  );

  // 所有已知数据源列表
  const allDataSources = useMemo(() => {
    return Object.entries(DATA_SOURCE_LABELS).map(([source]) => ({
      source,
      label: translateDataSourceUnknown(source),
    }));
  }, [t, language]);

  // 搜索与分类过滤
  const filteredSources = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = allDataSources;

    if (selectedCategory === "used") {
      list = allDataSources.filter((item) => usedSourceKeys.has(item.source));
    } else if (selectedCategory !== "all") {
      const cat = DATA_SOURCE_CATEGORIES.find((c) => c.id === selectedCategory);
      if (cat) {
        list = allDataSources.filter((item) =>
          cat.prefix.some((p) => item.source.startsWith(p)),
        );
      }
    }

    if (!q) return list;
    return list.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.source.toLowerCase().includes(q),
    );
  }, [allDataSources, query, selectedCategory, usedSourceKeys]);

  // 自定义覆盖数量
  const overrideCount = Object.keys(previewMetrics).length;

  if (!open) return null;

  const now = new Date();

  return (
    <aside
      className={`metrics-floating-panel${isExpanded ? " is-expanded" : ""}`}
      role="region"
      aria-label={t("metrics.title")}
    >
      <header className="modal-header metrics-drawer-header">
        <div className="metrics-drawer-title-wrap">
          <h2 id="metrics-drawer-title">{t("metrics.shortTitle")}</h2>
          {overrideCount > 0 ? (
            <span className="metrics-override-badge">
              {t("metrics.overrideCount", { count: overrideCount })}
            </span>
          ) : null}
        </div>
        <div className="metrics-drawer-actions">
          {overrideCount > 0 ? (
            <button
              className="metrics-reset-all-btn"
              onClick={resetPreviewMetrics}
              title={t("metrics.resetAllTooltip")}
            >
              <RotateCcw size={12} />
              <span>{t("metrics.resetAll")}</span>
            </button>
          ) : null}
          <button
            className="icon-button"
            onClick={() => setIsExpanded((prev) => !prev)}
            title={isExpanded ? t("metrics.collapse") : t("metrics.expand")}
            aria-label={isExpanded ? t("metrics.collapse") : t("metrics.expand")}
          >
            {isExpanded ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
          </button>
          <button className="icon-button" onClick={onClose} title={t("metrics.close")} aria-label={t("common.close")}>
            <X size={16} />
          </button>
        </div>
      </header>

      {/* 搜索与分类 Tab */}
      <div className="metrics-filter-bar">
        <div className="metrics-search-box">
          <Search size={14} />
          <input
            type="text"
            value={query}
            placeholder={t("metrics.search")}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query ? (
            <button className="icon-button mini" onClick={() => setQuery("")} title={t("metrics.clearSearch")}>
              <X size={12} />
            </button>
          ) : null}
        </div>

        <div className="metrics-category-tabs">
          <button
            className={`metrics-tab${selectedCategory === "used" ? " is-active" : ""}`}
            onClick={() => setSelectedCategory("used")}
          >
            {t("metrics.tabUsed", { count: usedDataSources.length })}
          </button>
          <button
            className={`metrics-tab${selectedCategory === "all" ? " is-active" : ""}`}
            onClick={() => setSelectedCategory("all")}
          >
            {t("metrics.tabAll", { count: allDataSources.length })}
          </button>
          {DATA_SOURCE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              className={`metrics-tab${selectedCategory === cat.id ? " is-active" : ""}`}
              onClick={() => setSelectedCategory(cat.id)}
            >
              {translateCategory(cat.id as "health" | "time" | "weather" | "system")}
            </button>
          ))}
        </div>
      </div>

      {/* 数据源列表 */}
      <div className="metrics-list-scroll">
        {selectedCategory === "used" && usedDataSources.length === 0 ? (
          <div className="metrics-empty-used">
            <SlidersHorizontal size={28} />
            <strong>{t("metrics.noUsed")}</strong>
            <p>{t("metrics.noUsedHint")}</p>
          </div>
        ) : filteredSources.length === 0 ? (
          <div className="metrics-empty-search">
            <span>{t("metrics.noMatch")}</span>
          </div>
        ) : (
          <div className="metrics-items-grid">
            {filteredSources.map((item) => {
              const isUsed = usedSourceKeys.has(item.source);
              const usageInfo = usedDataSources.find((u) => u.source === item.source);
              const currentValue = previewMetrics[item.source];
              const isOverridden = currentValue !== undefined;
              const isSleep = item.source === "healthSleepDuration";
              const defaultVal = isSleep ? t("metrics.sleepDefaultValue") : metricValue(item.source, now);
              const displayVal = isSleep && currentValue !== undefined
                ? metricValue(item.source, now, previewMetrics)
                : undefined;

              return (
                <div
                  className={`metric-card${isOverridden ? " is-overridden" : ""}${isUsed ? " is-used-source" : ""}`}
                  key={item.source}
                >
                  <div className="metric-card-header">
                    <div className="metric-card-title-group">
                      <strong className="metric-card-label" title={item.label}>
                        {item.label}
                        {displayVal !== undefined ? <span className="metric-derived-badge" title={t("metrics.systemConverted")}>{t("metrics.displayAsHours", { value: displayVal })}</span> : null}
                      </strong>
                      <code className="metric-card-code">{item.source}</code>
                    </div>
                    {isUsed ? (
                      <span className="metric-used-badge" title={t("metrics.used")}>
                        {t("metrics.usedShort")} ({usageInfo?.count})
                      </span>
                    ) : null}
                  </div>

                  {usageInfo && usageInfo.resourceNames.length > 0 ? (
                    <div className="metric-usages-row">
                      <FolderTree size={11} />
                      <div className="metric-usages-tags">
                        {usageInfo.resourceNames.map((resName) => {
                          const res = project.resources.find(
                            (r) => (r.attrs.name || r.id) === resName,
                          );
                          return (
                            <button
                              key={resName}
                              type="button"
                              className="metric-usage-tag"
                              onClick={() => {
                                if (res) {
                                  navigateTo({ kind: "resource", resourceId: res.id });
                                }
                              }}
                              title={t("metrics.jumpToResource", { name: resName })}
                            >
                              @{resName}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  <div className="metric-input-row">
                    <div className="metric-input-control">
                      <input
                        type="text"
                        value={currentValue ?? ""}
                        placeholder={t("metrics.default", { value: defaultVal })}
                        onChange={(e) => {
                          const val = e.target.value;
                          setPreviewMetric(
                            item.source,
                            val === ""
                              ? undefined
                              : Number.isFinite(Number(val))
                              ? Number(val)
                              : val,
                          );
                        }}
                      />
                    </div>
                    {isOverridden ? (
                      <button
                        className="metric-clear-btn"
                        onClick={() => setPreviewMetric(item.source, undefined)}
                        title={t("metrics.resetItem")}
                        aria-label={t("metrics.resetItemShort")}
                      >
                        <RotateCcw size={13} />
                      </button>
                    ) : (
                      <span className="metric-default-indicator" title={t("metrics.usingDefault")}>
                        <Check size={13} />
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <footer className="metrics-drawer-footer">
        <Activity size={14} />
        <span>{t("metrics.previewNote")}</span>
      </footer>
    </aside>
  );
}
