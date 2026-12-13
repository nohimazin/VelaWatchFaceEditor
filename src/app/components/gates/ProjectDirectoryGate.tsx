import { AlertTriangle, FolderOpen, Loader2, Trash2 } from "lucide-react";
import { AppIcon } from "../AppIcon";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { PROJECT_EDITOR_VERSION, type Diagnostic } from "../../core/model";
import { translateDiagnosticLocation } from "../../core/diagnosticI18n";
import { MAX_DISPLAYED_RECENT_PROJECTS, type RecentProjectDirectory } from "../../core/recentProject";
import type { ProjectLoadProgress } from "../../core/projectIO";
import { useTranslation } from "../../i18n";

interface ProjectDirectoryGateProps {
  diagnostics: Diagnostic[];
  restoring: boolean;
  loading?: ProjectLoadProgress | null;
  recentProjects: RecentProjectDirectory[];
  onOpenDirectory: () => void;
  onOpenRecent: (project: RecentProjectDirectory) => void;
  onRemoveRecent?: (project: RecentProjectDirectory) => void;
}

export function ProjectDirectoryGate({
  diagnostics,
  restoring,
  loading,
  recentProjects,
  onOpenDirectory,
  onOpenRecent,
  onRemoveRecent,
}: ProjectDirectoryGateProps) {
  const { t, translateOr } = useTranslation();
  const isLoading = Boolean(loading);
  const displayedProjects = recentProjects.slice(0, MAX_DISPLAYED_RECENT_PROJECTS);

  return (
    <main className="project-start-screen">
      <section
        className="project-directory-gate"
        role="dialog"
        aria-modal="true"
        aria-labelledby="directory-gate-title"
      >
        <div className="directory-gate-language">
          <LanguageSwitcher variant="start-screen" />
        </div>
        <div className="directory-gate-mark">
          <AppIcon size={72} />
        </div>
        <span className="eyebrow">VELA WATCH FACE EDITOR</span>
        <h1 id="directory-gate-title">
          {restoring ? t("file.loadingRecent") : t("app.title")}
          {!restoring ? (
            <span className="directory-gate-version-badge">v{PROJECT_EDITOR_VERSION}</span>
          ) : null}
        </h1>
        {restoring ? <p>{t("file.loadingRecentHint")}</p> : null}

        <div className="directory-gate-actions">
          {restoring ? (
            <button className="primary-button directory-gate-button is-wide" disabled>
              <Loader2 size={18} className="directory-progress-spinner" />{t("common.loading")}
            </button>
          ) : (
            <button
              className="primary-button directory-gate-button is-wide"
              onClick={onOpenDirectory}
              disabled={isLoading}
            >
              <FolderOpen size={18} />{t("menu.openProject")}
            </button>
          )}
        </div>

        {loading ? (
          <div className="directory-gate-progress-card" role="status" aria-live="polite">
            <div className="directory-progress-header">
              <div className="directory-progress-label">
                <Loader2 size={16} className="directory-progress-spinner" />
                <span>{t(loading.messageKey, loading.messageParams)}</span>
              </div>
              {loading.percent !== undefined ? (
                <span className="directory-progress-percent">{loading.percent}%</span>
              ) : null}
            </div>
            <div className="directory-progress-track">
              <div
                className="directory-progress-fill"
                style={{ width: `${Math.min(100, Math.max(0, loading.percent ?? 0))}%` }}
              />
            </div>
            {loading.detail ? (
              <div className="directory-progress-detail" title={loading.detail}>
                {loading.detail}
              </div>
            ) : null}
          </div>
        ) : null}

        {!restoring ? (
          <section className="recent-projects" aria-labelledby="recent-projects-title">
            <h2 id="recent-projects-title">{t("file.recentProjects")}</h2>
            {displayedProjects.length ? (
              <div className="recent-project-list">
                {displayedProjects.map((project, index) => (
                  <div className="recent-project-row" key={`${project.projectPath}-${index}`}>
                    <button
                      type="button"
                      className="recent-project-main-btn"
                      onClick={() => onOpenRecent(project)}
                      disabled={isLoading}
                      title={t("file.openProjectTooltip", { name: project.projectName, path: project.projectPath })}
                    >
                      <strong>{project.projectName}</strong>
                      <span>{project.projectPath}</span>
                    </button>
                    {onRemoveRecent ? (
                      <button
                        type="button"
                        className="recent-project-remove-btn"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveRecent(project);
                        }}
                        disabled={isLoading}
                        title={t("file.removeRecent")}
                        aria-label={t("file.removeRecentTooltip", { name: project.projectName })}
                      >
                        <Trash2 size={13} />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <div className="recent-projects-empty">{t("file.noRecentProjects")}</div>
            )}
          </section>
        ) : null}

        {diagnostics.length ? (
          <div className="directory-gate-diagnostics">
            {diagnostics.map((entry) => (
              <div key={entry.id}>
                <AlertTriangle size={15} />
                <span>{translateOr(entry.messageKey, entry.message, entry.messageParams)}</span>
                <code>{translateDiagnosticLocation(entry.location)}</code>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </main>
  );
}
