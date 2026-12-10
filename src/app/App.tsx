import { Suspense, lazy, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Code2,
  FileCode2,
  FolderX,
  Loader2,
  Redo2,
  Save,
  ShieldCheck,
  Smartphone,
  Undo2,
} from "lucide-react";
import { CanvasStage } from "./components/CanvasStage";
import { Inspector } from "./components/Inspector";
import { Sidebar } from "./components/Sidebar";
import { PreviewBackgroundDropdown } from "./components/PreviewBackgroundDropdown";
import {
  createBlankProject,
  createId,
  getDeviceProfile,
  getResourceName,
  getThemePreviewUrl,
  PROJECT_EDITOR_VERSION,
  refName,
  RESERVED_ASSET_FOLDERS,
  watchfaceDisplayName,
  type Diagnostic,
  type ParseResult,
} from "./core/model";
import { applyThemePreviews, generateThemePreviews, type ThemePreviewImage } from "./components/previewImages";
import { AppIcon } from "./components/AppIcon";
import {
  disposeProjectAssets,
  hasProjectFiles,
  importProjectDirectory,
  importProjectVirtualFiles,
  readResourceLibrary,
  saveProjectDirectory,
  saveProjectPreviewAssets,
  writeThemePreviewDirectory,
  type ProjectLoadProgress,
} from "./core/projectIO";
import {
  isNativeFileSystemSupported,
  parseWebkitDirectoryFileList,
} from "./core/browserFileSystem";
import {
  createTauriDirectoryHandle,
  isTauriApp,
  pickNativeProjectDirectory,
} from "./core/nativeFileSystem";
import {
  forgetProjectDirectory,
  getWorkspaceValue,
  loadRecentProjectDirectories,
  rememberProjectDirectory,
  requestProjectDirectoryPermission,
  setWorkspaceValue,
  type RecentProjectDirectory,
} from "./core/recentProject";
import { sortDiagnostics, validateProject } from "./core/validation";
import { parseManifest, serializeManifest } from "./core/xml";
import { useEditorStore } from "./store/editorStore";
import { dialogManager } from "./core/dialog";
import { ModalDialogHost } from "./components/ModalDialogHost";
import { ProjectDirectoryGate } from "./components/gates/ProjectDirectoryGate";
import { useKeyboardShortcuts } from "./hooks/useKeyboardShortcuts";

const MetricsDrawer = lazy(() =>
  import("./components/MetricsDrawer").then((module) => ({ default: module.MetricsDrawer }))
);
const DiagnosticsDrawer = lazy(() =>
  import("./components/drawers/DiagnosticsDrawer").then((module) => ({ default: module.DiagnosticsDrawer }))
);
const BoundaryDialog = lazy(() =>
  import("./components/dialogs/BoundaryDialog").then((module) => ({ default: module.BoundaryDialog }))
);
const BuildBinDialog = lazy(() =>
  import("./components/dialogs/BuildBinDialog").then((module) => ({ default: module.BuildBinDialog }))
);
const DeviceDeployDialog = lazy(() =>
  import("./components/dialogs/DeviceDeployDialog").then((module) => ({ default: module.DeviceDeployDialog }))
);
import { CodeEditorDialog } from "./components/dialogs/CodeEditorDialog";
import { LanguageSwitcher } from "./components/LanguageSwitcher";
import { useTranslation } from "./i18n";
import { withDiagnosticMessageKey } from "./core/diagnosticI18n";
import { applyMetaDescription } from "./i18n/documentMeta";
import { syncNativeWindowTitle } from "./core/windowTitle";

export function App() {
  const { t, language } = useTranslation();
  const project = useEditorStore((state) => state.project);
  const parseDiagnostics = useEditorStore((state) => state.parseDiagnostics);
  const loadProject = useEditorStore((state) => state.loadProject);
  const resetProject = useEditorStore((state) => state.resetProject);
  const setParseDiagnostics = useEditorStore((state) => state.setParseDiagnostics);
  const isProjectSelected = useEditorStore((state) => state.selection.kind === "project");
  const selection = useEditorStore((state) => state.selection);
  const setSelection = useEditorStore((state) => state.setSelection);
  const updateLayout = useEditorStore((state) => state.updateLayout);
  const removeLayout = useEditorStore((state) => state.removeLayout);
  const duplicateLayout = useEditorStore((state) => state.duplicateLayout);
  const history = useEditorStore((state) => state.history);
  const future = useEditorStore((state) => state.future);
  const undo = useEditorStore((state) => state.undo);
  const redo = useEditorStore((state) => state.redo);
  const contentRevision = useEditorStore((state) => state.contentRevision);
  const savedRevision = useEditorStore((state) => state.savedRevision);
  const markSaved = useEditorStore((state) => state.markSaved);
  const previewMetrics = useEditorStore((state) => state.previewMetrics);
  const overrideCount = Object.keys(previewMetrics).length;
  const [projectDirectory, setProjectDirectory] = useState<FileSystemDirectoryHandle | null>(null);
  const [isVirtualProject, setIsVirtualProject] = useState(false);
  const fallbackFolderInputRef = useRef<HTMLInputElement>(null);
  const [recentProjects, setRecentProjects] = useState<RecentProjectDirectory[]>([]);
  const [restoringDirectory, setRestoringDirectory] = useState(true);
  const [loadProgress, setLoadProgress] = useState<ProjectLoadProgress | null>(null);
  const restoreRequest = useRef<Promise<RecentProjectDirectory[]> | null>(null);
  const [directoryDiagnostics, setDirectoryDiagnostics] = useState<Diagnostic[]>([]);
  const [saving, setSaving] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [metricsOpen, setMetricsOpen] = useState(false);
  const [boundaryResult, setBoundaryResult] = useState<ParseResult | null>(null);
  const [buildOpen, setBuildOpen] = useState(false);
  const [deployOpen, setDeployOpen] = useState(false);
  const [xmlEditorOpen, setXmlEditorOpen] = useState(false);
  const [xmlDraft, setXmlDraft] = useState("");
  const [xmlDiagnostics, setXmlDiagnostics] = useState<Diagnostic[]>([]);
  const diagnostics = useMemo(
    () => sortDiagnostics([...parseDiagnostics, ...validateProject(project)]),
    [parseDiagnostics, project],
  );
  const errorCount = diagnostics.filter((entry) => entry.severity === "error").length;
  const warningCount = diagnostics.filter((entry) => entry.severity === "warning").length;
  const clean = contentRevision === savedRevision;

  const SIDEBAR_MIN_WIDTH = 260;
  const SIDEBAR_MAX_WIDTH = 560;
  const SIDEBAR_WIDTH_KEY = "sidebar-width";
  const [sidebarWidth, setSidebarWidth] = useState(SIDEBAR_MIN_WIDTH);
  const [sidebarResizing, setSidebarResizing] = useState(false);

  const INSPECTOR_MIN_WIDTH = 340;
  const INSPECTOR_MAX_WIDTH = 720;
  const INSPECTOR_DEFAULT_WIDTH = 380;
  const INSPECTOR_WIDTH_KEY = "inspector-width";
  const [inspectorWidth, setInspectorWidth] = useState(INSPECTOR_DEFAULT_WIDTH);
  const [inspectorResizing, setInspectorResizing] = useState(false);

  useEffect(() => {
    let active = true;
    void getWorkspaceValue<number>(SIDEBAR_WIDTH_KEY).then((width) => {
      if (active && typeof width === "number" && Number.isFinite(width)) {
        setSidebarWidth(Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width)));
      }
    });
    void getWorkspaceValue<number>(INSPECTOR_WIDTH_KEY).then((width) => {
      if (active && typeof width === "number" && Number.isFinite(width)) {
        setInspectorWidth(Math.min(INSPECTOR_MAX_WIDTH, Math.max(INSPECTOR_MIN_WIDTH, width)));
      }
    });
    return () => { active = false; };
  }, []);

  const startSidebarResize = (event: React.PointerEvent) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = sidebarWidth;
    let width = startWidth;
    setSidebarResizing(true);
    const onMove = (moveEvent: PointerEvent) => {
      width = Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, startWidth + (moveEvent.clientX - startX)));
      setSidebarWidth(width);
    };
    const onUp = () => {
      setSidebarResizing(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      void setWorkspaceValue(SIDEBAR_WIDTH_KEY, width);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const startInspectorResize = (event: React.PointerEvent) => {
    event.preventDefault();
    const startX = event.clientX;
    const startWidth = inspectorWidth;
    let width = startWidth;
    setInspectorResizing(true);
    const onMove = (moveEvent: PointerEvent) => {
      width = Math.min(INSPECTOR_MAX_WIDTH, Math.max(INSPECTOR_MIN_WIDTH, startWidth - (moveEvent.clientX - startX)));
      setInspectorWidth(width);
    };
    const onUp = () => {
      setInspectorResizing(false);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      void setWorkspaceValue(INSPECTOR_WIDTH_KEY, width);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const acceptImport = (result: ParseResult, directory: FileSystemDirectoryHandle | null): boolean => {
    if (result.blocked || !result.project) {
      if (result.project) disposeProjectAssets(result.project);
      if (projectDirectory || isVirtualProject) setBoundaryResult({ ...result, project: null });
      else setDirectoryDiagnostics(result.diagnostics);
      return false;
    }
    disposeProjectAssets(project);
    loadProject(result.project, result.diagnostics, !result.newProject);
    setProjectDirectory(directory);
    setIsVirtualProject(directory === null);
    setDirectoryDiagnostics([]);
    return true;
  };

  useEffect(() => {
    if (!restoreRequest.current) restoreRequest.current = loadRecentProjectDirectories();
    let active = true;
    restoreRequest.current
      .then((projects) => {
        if (!active) return;
        setRecentProjects(projects);
      })
      .catch((error) => {
        if (!active) return;
        setDirectoryDiagnostics([withDiagnosticMessageKey({
          id: "directory-restore-error",
          severity: "warning",
          code: "directory-restore-error",
          message: error instanceof Error ? t("file.cannotRestoreWithReason", { reason: error.message }) : t("file.cannotRestore"),
          location: t("file.lastProjectDirectory"),
          messageParams: { detail: error instanceof Error ? error.message : "" },
        })]);
      })
      .finally(() => {
        if (active) setRestoringDirectory(false);
      });
    return () => { active = false; };
  }, []);

  const confirmCreateNewProject = (directory: FileSystemDirectoryHandle): Promise<boolean> => {
    const displayTarget = (directory as { absolutePath?: string }).absolutePath || directory.name;
    return dialogManager.confirm({
      title: "新建项目确认",
      titleKey: "file.newProjectConfirmTitle",
      message: `目录 "${displayTarget}" 不是可读取的完整项目（需要 description.xml、resources/manifest.xml，且内容可解析）。是否在此创建新项目？`,
      messageKey: "file.newProjectConfirmMessage",
      messageParams: { path: displayTarget },
      confirmText: "创建新项目",
      confirmTextKey: "file.createNewProject",
    });
  };

  const createProjectIfInvalid = async (directory: FileSystemDirectoryHandle, result: ParseResult): Promise<void> => {
    if (result.project) disposeProjectAssets(result.project);
    if (await confirmCreateNewProject(directory)) await createNewProjectInDirectory(directory);
  };

  const createNewProjectInDirectory = async (directory: FileSystemDirectoryHandle) => {
    setLoadProgress({ phase: "scanning", message: t("file.initializingProject"), percent: 10 });
    try {
      const library = await readResourceLibrary(directory, {}, setLoadProgress);
      const newProject = createBlankProject(project.device, t("project.untitled"));
      newProject.assets = library.assets;
      newProject.assetFolders = [...new Set([...library.folders, ...RESERVED_ASSET_FOLDERS])].sort();
      await saveProjectDirectory(directory, newProject);
      const result: ParseResult = { project: newProject, diagnostics: [], blocked: false };
      if (acceptImport(result, directory)) {
        setRecentProjects(await rememberProjectDirectory(directory, newProject.description.name || watchfaceDisplayName(newProject)));
      }
    } finally {
      setLoadProgress(null);
    }
  };

  const handleFallbackFolderSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    event.target.value = "";
    if (!files || files.length === 0) return;
    try {
      setLoadProgress({ phase: "scanning", message: t("file.readingVirtual"), percent: 10 });
      const virtualEntries = parseWebkitDirectoryFileList(files);
      const result = await importProjectVirtualFiles(virtualEntries, project.device, setLoadProgress);
      if (result.blocked || !result.project) {
        setLoadProgress(null);
        setDirectoryDiagnostics(result.diagnostics);
        return;
      }
      if (result.project) {
        acceptImport(result, null);
      }
    } catch (error) {
      setDirectoryDiagnostics([withDiagnosticMessageKey({
        id: createId("directory"),
        severity: "error",
        code: "directory-open-error",
        message: error instanceof Error ? error.message : t("file.cannotParseSelection"),
        location: t("file.virtualFileSystem"),
        messageParams: { detail: error instanceof Error ? error.message : "" },
      })]);
    } finally {
      setLoadProgress(null);
    }
  };

  const chooseProjectDirectory = async () => {
    let directory: FileSystemDirectoryHandle;
    if (isTauriApp()) {
      try {
        const selectedPath = await pickNativeProjectDirectory();
        if (!selectedPath) return;
        directory = createTauriDirectoryHandle(selectedPath);
      } catch (error) {
        setDirectoryDiagnostics([withDiagnosticMessageKey({
          id: createId("directory"),
          severity: "error",
          code: "directory-open-error",
          message: error instanceof Error ? error.message : t("file.cannotOpenSystem"),
          messageParams: { detail: error instanceof Error ? error.message : "" },
          location: t("file.systemDialog"),
        })]);
        return;
      }
    } else if (isNativeFileSystemSupported()) {
      try {
        directory = await window.showDirectoryPicker({ mode: "readwrite" });
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setDirectoryDiagnostics([withDiagnosticMessageKey({
          id: createId("directory"),
          severity: "error",
          code: "directory-open-error",
          message: error instanceof Error ? error.message : t("file.cannotOpen"),
          messageParams: { detail: error instanceof Error ? error.message : "" },
          location: t("file.directorySelection"),
        })]);
        return;
      }
    } else {
      fallbackFolderInputRef.current?.click();
      return;
    }

    try {
      setLoadProgress({ phase: "scanning", message: t("file.checkingDirectory"), percent: 10 });
      const filesPresent = await hasProjectFiles(directory);
      if (!filesPresent) {
        if (!await confirmCreateNewProject(directory)) {
          setLoadProgress(null);
          return;
        }
        await createNewProjectInDirectory(directory);
        return;
      }
      const result = await importProjectDirectory(directory, project.device, setLoadProgress);
      if (result.blocked || !result.project) {
        setLoadProgress(null);
        await createProjectIfInvalid(directory, result);
        return;
      }
      if (result.project) {
        if (acceptImport(result, directory)) {
          setRecentProjects(await rememberProjectDirectory(directory, result.project.description.name || watchfaceDisplayName(result.project)));
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setDirectoryDiagnostics([withDiagnosticMessageKey({
        id: createId("directory"),
        severity: "error",
        code: "directory-open-error",
        message: error instanceof Error ? error.message : t("file.cannotOpen"),
        messageParams: { detail: error instanceof Error ? error.message : "" },
        location: t("file.directorySelection"),
      })]);
    } finally {
      setLoadProgress(null);
    }
  };

  const openRecentProject = async (recentProject: RecentProjectDirectory) => {
    try {
      setLoadProgress({ phase: "scanning", message: t("file.readingPermission"), percent: 5 });
      const granted = await requestProjectDirectoryPermission(recentProject.directory);
      if (!granted) {
        setDirectoryDiagnostics([withDiagnosticMessageKey({
          id: createId("directory"),
          severity: "warning",
          code: "directory-permission-denied",
          message: t("file.permissionDenied"),
          location: recentProject.directory.name,
        })]);
        return;
      }
      const result = await importProjectDirectory(recentProject.directory, project.device, setLoadProgress);
      if (result.blocked || !result.project) {
        setLoadProgress(null);
        await createProjectIfInvalid(recentProject.directory, result);
        return;
      }
      if (result.project) {
        if (acceptImport(result, recentProject.directory)) {
          setRecentProjects(await rememberProjectDirectory(
            recentProject.directory,
            result.project.description.name || watchfaceDisplayName(result.project),
          ));
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setRecentProjects(await forgetProjectDirectory(recentProject.directory).catch(() => recentProjects));
      setDirectoryDiagnostics([withDiagnosticMessageKey({
        id: createId("directory"),
        severity: "error",
        code: "directory-resume-error",
        message: error instanceof Error ? error.message : t("file.cannotResume"),
        messageParams: { detail: error instanceof Error ? error.message : "" },
        location: recentProject.directory.name,
      })]);
    } finally {
      setLoadProgress(null);
    }
  };

  const handleRemoveRecentProject = async (recentProject: RecentProjectDirectory) => {
    try {
      const updated = await forgetProjectDirectory(recentProject.directory);
      setRecentProjects(updated);
    } catch {
      // 忽略移除失败
    }
  };

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!clean && projectDirectory) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [clean, projectDirectory]);

  const closeProject = async () => {
    if (!clean) {
      const ok = await dialogManager.confirm({
        title: "未保存提示",
        titleKey: "dialog.closeProjectTitle",
        message: "当前项目有未保存的修改，关闭后这些更改将会丢失。确定要关闭项目吗？",
        messageKey: "dialog.closeProjectMessage",
        confirmText: "确定关闭",
        confirmTextKey: "dialog.closeProjectConfirm",
        cancelText: "取消",
        cancelTextKey: "dialog.cancel",
        danger: true,
      });
      if (!ok) return;
    }
    disposeProjectAssets(project);
    resetProject(project.device);
    setProjectDirectory(null);
    setIsVirtualProject(false);
    setDirectoryDiagnostics([]);
    setDiagnosticsOpen(false);
    setMetricsOpen(false);
    setBoundaryResult(null);
    setBuildOpen(false);
    setXmlEditorOpen(false);
    setXmlDiagnostics([]);
  };

  const saveProject = async () => {
    if (saving) return;
    if (!projectDirectory) {
      if (isVirtualProject) {
        void dialogManager.alert({
          title: "内存项目提示",
          titleKey: "dialog.virtualMemoryHintTitle",
          message: "当前在 Safari/Firefox 虚拟内存模式下编辑。您可以直接使用右上角的“打包”功能编译导出完整的表盘安装包！",
          messageKey: "dialog.virtualMemoryHintMessage",
          type: "info",
        });
      }
      return;
    }

    const currentProject = useEditorStore.getState().project;
    const normalThemes = currentProject.themes.filter((theme) => theme.attrs.type === "normal");
    const targetThemesToCheck = normalThemes.length > 0 ? normalThemes : [currentProject.themes[0]];

    const missingThemes = targetThemesToCheck.filter((theme) => {
      const ref = theme.attrs.preview;
      if (!ref) return true;
      const name = refName(ref);
      const hasImageResource = currentProject.resources.some(
        (r) => r.type === "Image" && (getResourceName(r) === name || r.attrs.src === name)
      );
      if (hasImageResource) return false;
      return !Boolean(currentProject.assets[ref] || currentProject.assets[name]);
    });

    let target = currentProject;
    if (missingThemes.length > 0) {
      const themeNames = missingThemes.map((theme) => theme.attrs.name || t("inspector.unnamedTheme")).join("、");
      const ok = await dialogManager.confirm({
        title: "缺少表盘预览图",
        titleKey: "dialog.missingThemePreviewTitle",
        message: `主题「${themeNames}」缺少预览图。\n是否自动生成并保存？`,
        messageKey: "dialog.missingThemePreviewMessage",
        messageParams: { themeNames },
        confirmText: "自动生成并保存",
        confirmTextKey: "dialog.generateAndSavePreview",
        cancelText: "取消",
        cancelTextKey: "dialog.cancel",
      });
      if (!ok) return;

      try {
        const previews = await generateThemePreviews(currentProject, missingThemes.map((t) => t.id)).catch((error) => {
          console.warn("生成主题预览图失败，已跳过：", error);
          return [] as ThemePreviewImage[];
        });
        if (previews.length > 0) {
          if (projectDirectory) {
            await writeThemePreviewDirectory(projectDirectory, previews);
          }
          target = applyThemePreviews(currentProject, previews);
          useEditorStore.setState({ project: target });
        }
      } catch (error) {
        console.warn("生成预览图发生错误：", error);
      }
    }

    setSaving(true);
    try {
      await saveProjectPreviewAssets(projectDirectory, target);
      await saveProjectDirectory(projectDirectory, target);
      setParseDiagnostics(parseDiagnostics.filter((entry) => entry.code !== "missing-description"));
      markSaved();
      setRecentProjects(await rememberProjectDirectory(projectDirectory, target.description.name || watchfaceDisplayName(target)));
    } catch (error) {
      void dialogManager.alert({
        title: "保存失败",
        message: error instanceof Error ? error.message : "保存项目时发生未知错误",
        titleKey: "dialog.saveProjectFailedTitle",
        messageKey: error instanceof Error ? "dialog.errorDetails" : "dialog.saveProjectUnknownError",
        messageParams: error instanceof Error ? { detail: error.message } : undefined,
        type: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  const openXmlEditor = () => {
    setXmlDraft(serializeManifest(project));
    setXmlDiagnostics([]);
    setXmlEditorOpen(true);
  };


  const handleBuild = () => {
    if (errorCount > 0 || saving || !clean) return;
    setBuildOpen(true);
  };

  const hasActiveProject = Boolean(projectDirectory || isVirtualProject);

  useEffect(() => {
    const baseTitle = t("app.titleWithVersion", { version: PROJECT_EDITOR_VERSION });
    const nextTitle = hasActiveProject
      ? t("app.titleWithProject", {
          name: project.description.name || watchfaceDisplayName(project),
          title: baseTitle,
        })
      : baseTitle;
    document.title = nextTitle;
    syncNativeWindowTitle(nextTitle);
    applyMetaDescription(t("app.metaDescription"));
  }, [hasActiveProject, project, language, t]);

  useKeyboardShortcuts({
    onSave: () => {
      if (!clean && !saving) void saveProject();
    },
    onUndo: () => {
      if (history.length > 0) undo();
    },
    onRedo: () => {
      if (future.length > 0) redo();
    },
    onNudge: (dx, dy) => {
      if (selection.kind !== "layout") return;
      const theme = project.themes.find((t) => t.id === selection.themeId);
      const layout = theme?.layouts.find((l) => l.id === selection.layoutId);
      if (!layout) return;
      const currentX = Number(layout.attrs.x || 0);
      const currentY = Number(layout.attrs.y || 0);
      updateLayout(selection.themeId, selection.layoutId, {
        x: String(currentX + dx),
        y: String(currentY + dy),
      });
    },
    onDelete: () => {
      if (selection.kind !== "layout") return;
      removeLayout(selection.themeId, selection.layoutId);
    },
    onDuplicate: () => {
      if (selection.kind !== "layout") return;
      duplicateLayout(selection.themeId, selection.layoutId);
    },
    disabled: !hasActiveProject,
  });

  if (!hasActiveProject) {
    return (
      <>
        <ProjectDirectoryGate
          diagnostics={directoryDiagnostics}
          restoring={restoringDirectory}
          loading={loadProgress}
          recentProjects={recentProjects}
          onOpenDirectory={chooseProjectDirectory}
          onOpenRecent={openRecentProject}
          onRemoveRecent={handleRemoveRecentProject}
        />
        <input
          ref={fallbackFolderInputRef}
          type="file"
          // @ts-expect-error webkitdirectory is standard in HTML5 browsers
          webkitdirectory=""
          directory=""
          multiple
          style={{ display: "none" }}
          onChange={handleFallbackFolderSelected}
        />
        <ModalDialogHost />
      </>
    );
  }

  const firstTheme = project.themes[0];
  const firstThemePreviewUrl = getThemePreviewUrl(project, firstTheme);

  return (
    <div className="app-shell">
      <header className="topbar">
        {/* 左区：项目身份、编辑XML、保存项目、编译BIN与关闭项目 */}
        <div className="topbar-left">
          <button
            type="button"
            className={`topbar-project-capsule${isProjectSelected ? " is-active" : ""}`}
            onClick={() => setSelection({ kind: "project" })}
            aria-pressed={isProjectSelected}
            title={t("app.projectMeta", {
              name: project.description.name || watchfaceDisplayName(project),
              device: getDeviceProfile(project.device).label,
            })}
          >
            <span className="capsule-preview-thumb" aria-hidden="true">
              {firstThemePreviewUrl ? (
                <img
                  src={firstThemePreviewUrl}
                  alt=""
                  className="capsule-preview-img"
                />
              ) : (
                <AppIcon size={24} />
              )}
            </span>
            <span className="topbar-project-details">
              <span className="capsule-project-name">{project.description.name || watchfaceDisplayName(project)}</span>
              <span className="capsule-device-name">{getDeviceProfile(project.device).label}</span>
            </span>
          </button>

          <div className="topbar-divider" />

          <button
            type="button"
            className="topbar-xml-btn"
            onClick={openXmlEditor}
            title={t("app.editXmlTooltip")}
          >
            <FileCode2 size={14} />
            <span>{t("app.editXml")}</span>
          </button>

          <button
            type="button"
            className={`topbar-save-btn${!clean ? " is-dirty" : ""}`}
            disabled={saving || clean}
            onClick={saveProject}
            title={saving ? t("app.saveStatusSaving") : clean ? t("app.saveStatusSaved") : t("app.saveStatusDirty")}
          >
            {saving ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
            <span>{saving ? t("app.saveStatusSaving") : t("app.saveProject")}</span>
          </button>

          <div className="topbar-divider" />

          <button
            type="button"
            className="build-action-btn"
            disabled={errorCount > 0 || saving || !clean}
            onClick={handleBuild}
            title={
              errorCount > 0
                ? t("app.compileBlocked")
                : !clean
                ? t("app.compileUnsaved")
                : saving
                ? t("app.compileSaving")
                : t("app.compileTooltip")
            }
          >
            <Code2 size={14} />
            <span>{t("app.compile")}</span>
          </button>

          <div className="topbar-divider" />

          <button
            type="button"
            className="topbar-close-btn"
            disabled={saving}
            onClick={closeProject}
            title={t("app.closeProject")}
          >
            <FolderX size={14} />
            <span>{t("app.closeProject")}</span>
          </button>
        </div>

        {/* 中间：撤销与重做 */}
        <div className="topbar-center">
          <div className="topbar-history-capsule" role="group" aria-label={t("app.history")}>
            <button
              type="button"
              className="history-btn"
              disabled={history.length === 0}
              onClick={undo}
              title={t("tooltip.ctrlUndo")}
              aria-label={t("common.undo")}
            >
              <Undo2 size={16} />
            </button>
            <div className="history-divider" aria-hidden="true" />
            <button
              type="button"
              className="history-btn"
              disabled={future.length === 0}
              onClick={redo}
              title={t("tooltip.ctrlRedo")}
              aria-label={t("common.redo")}
            >
              <Redo2 size={16} />
            </button>
          </div>
        </div>

        {/* 右区：调试工具与项目诊断 */}
        <div className="topbar-right">
          <button
            type="button"
            className="topbar-deploy-btn"
            onClick={() => setDeployOpen(true)}
            title={t("app.deployTooltip")}
          >
            <Smartphone size={14} />
            <span>{t("app.deploy")}</span>
          </button>

          <div className="topbar-divider" />

          <PreviewBackgroundDropdown />
          <LanguageSwitcher />

          <button
            type="button"
            className={`topbar-metrics-btn${metricsOpen || overrideCount > 0 ? " is-active" : ""}`}
            onClick={() => setMetricsOpen((prev) => !prev)}
            aria-expanded={metricsOpen}
            title={overrideCount > 0 ? t("app.metricsCustomized", { count: overrideCount }) : t("app.metricsTooltip")}
          >
            <Activity size={14} className="metrics-icon" />
            <span>{t("app.metrics")}</span>
            {overrideCount > 0 ? <span className="topbar-metrics-badge">{overrideCount}</span> : null}
          </button>

          {/* 诊断在最右边 */}
          <button
            type="button"
            className={`build-health-btn${diagnosticsOpen ? " is-active" : ""}${errorCount > 0 ? " is-error" : warningCount > 0 ? " is-warning" : " is-clean"}`}
            onClick={() => setDiagnosticsOpen((prev) => !prev)}
            aria-expanded={diagnosticsOpen}
            title={
              diagnosticsOpen
                ? t("app.diagnosticsClose")
                : errorCount > 0
                ? t("app.diagnosticsErrors", { count: errorCount })
                : warningCount > 0
                ? t("app.diagnosticsWarnings", { count: warningCount })
                : t("app.diagnosticsGood")
            }
          >
            {errorCount ? <AlertTriangle size={13} /> : <ShieldCheck size={13} />}
            <span>{errorCount ? t("app.diagnosticsErrorCount", { count: errorCount }) : warningCount ? t("app.diagnosticsWarningCount", { count: warningCount }) : t("app.diagnosticsGoodShort")}</span>
          </button>
        </div>
      </header>

      <main
        className={`workspace${sidebarResizing || inspectorResizing ? " is-resizing" : ""}`}
        style={{
          "--sidebar-w": `${sidebarWidth}px`,
          "--inspector-w": `${inspectorWidth}px`,
        } as React.CSSProperties}
      >
        <Sidebar projectDirectory={projectDirectory} />
        <div className="sidebar-resizer" onPointerDown={startSidebarResize} title={t("app.resizeSidebar")} />
        <CanvasStage projectDirectory={projectDirectory} />
        <div className="inspector-resizer" onPointerDown={startInspectorResize} title={t("app.resizeInspector")} />
        <Inspector projectDirectory={projectDirectory} />
      </main>

      <Suspense fallback={null}>
        {diagnosticsOpen && (
          <DiagnosticsDrawer open={diagnosticsOpen} diagnostics={diagnostics} project={project} onClose={() => setDiagnosticsOpen(false)} />
        )}
        {metricsOpen && (
          <MetricsDrawer open={metricsOpen} onClose={() => setMetricsOpen(false)} />
        )}
        {boundaryResult && (
          <BoundaryDialog result={boundaryResult} onClose={() => setBoundaryResult(null)} />
        )}
        {buildOpen && (
          <BuildBinDialog open={buildOpen} directory={projectDirectory} diagnostics={diagnostics} clean={clean} saving={saving} onClose={() => setBuildOpen(false)} />
        )}
        {deployOpen && (
          <DeviceDeployDialog
            open={deployOpen}
            directory={projectDirectory}
            defaultWatchfaceId={project.watchface.id || project.description.pkgName || projectDirectory?.name}
            onClose={() => setDeployOpen(false)}
          />
        )}
        {xmlEditorOpen && (
          <CodeEditorDialog
            open={xmlEditorOpen}
            assetPath="manifest.xml"
            initialContent={xmlDraft}
            diagnostics={xmlDiagnostics}
            onSave={(newContent) => {
              const result = parseManifest(newContent, project.device, project.assets);
              if (result.blocked || !result.project) {
                setXmlDiagnostics(result.diagnostics);
                const firstError = result.diagnostics.find((d) => d.severity === "error")?.message || t("app.xmlParseFailed");
                throw new Error(firstError);
              }
              result.project.description = { ...project.description };
              loadProject(result.project, result.diagnostics, false);
              setXmlDraft(newContent);
              setXmlDiagnostics([]);
            }}
            onClose={() => {
              setXmlEditorOpen(false);
              setXmlDiagnostics([]);
            }}
          />
        )}
      </Suspense>
      <ModalDialogHost />
    </div>
  );
}
