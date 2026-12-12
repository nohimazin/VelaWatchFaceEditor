import { useState, useEffect, useRef, useCallback, memo } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Copy,
  FileCode,
  FileCode2,
  FileText,
  Info,
  Redo2,
  RotateCcw,
  Save,
  Undo2,
  X,
} from "lucide-react";
import type { Diagnostic } from "../../core/model";
import { useTranslation } from "../../i18n";
import { translateDiagnosticLocation } from "../../core/diagnosticI18n";
import { dialogManager } from "../../core/dialog";
import {
  CodeMirrorEditor,
  type CodeMirrorEditorHandle,
  type CodeLanguage,
  type CodeEditorStats,
} from "../editor/CodeMirrorEditor";

const SAVE_FEEDBACK_KEYS = {
  saving: "codeEditor.savingFeedback",
  saved: "codeEditor.savedFeedback",
} as const;

type SaveFeedback = keyof typeof SAVE_FEEDBACK_KEYS;

export interface CodeEditorDialogProps {
  open: boolean;
  assetPath: string;
  initialContent: string;
  diagnostics?: Diagnostic[];
  onSave: (newContent: string) => Promise<boolean | void> | boolean | void;
  onClose: () => void;
}

export const CodeEditorDialog = memo(function CodeEditorDialog({
  open,
  assetPath,
  initialContent,
  diagnostics,
  onSave,
  onClose,
}: CodeEditorDialogProps) {
  const { t, translateOr } = useTranslation();
  const [content, setContent] = useState(initialContent);
  const [lastSavedContent, setLastSavedContent] = useState(initialContent);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<SaveFeedback | null>(null);
  const [copied, setCopied] = useState(false);
  const [stats, setStats] = useState<CodeEditorStats>({
    line: 1,
    col: 1,
    totalLines: initialContent.split("\n").length,
    charCount: initialContent.length,
  });
  const [showCloseConfirm, setShowCloseConfirm] = useState(false);

  const editorRef = useRef<CodeMirrorEditorHandle | null>(null);

  // 打开时重置所有状态
  useEffect(() => {
    if (open) {
      setContent(initialContent);
      setLastSavedContent(initialContent);
      setCanUndo(false);
      setCanRedo(false);
      setSaveFeedback(null);
      setCopied(false);
      setShowCloseConfirm(false);
      setStats({
        line: 1,
        col: 1,
        totalLines: initialContent.split("\n").length,
        charCount: initialContent.length,
      });
    }
  }, [open, initialContent]);

  const isDirty = content !== lastSavedContent;
  const isLua = assetPath.toLowerCase().endsWith(".lua");
  const isXml = assetPath.toLowerCase().endsWith(".xml");
  const language: CodeLanguage = isLua ? "lua" : isXml ? "xml" : "text";
  const filename = assetPath.split("/").at(-1) ?? assetPath;
  const isRootFile = assetPath === "manifest.xml" || !assetPath.includes("/");
  const displayPath = isRootFile ? assetPath : `resources/${assetPath}`;

  // 撤销
  const handleUndo = useCallback(() => {
    editorRef.current?.undo();
  }, []);

  // 重做
  const handleRedo = useCallback(() => {
    editorRef.current?.redo();
  }, []);

  // 保存操作
  const handleSave = useCallback(async (): Promise<boolean> => {
    if (isSaving) return false;
    setIsSaving(true);
    setSaveFeedback("saving");
    try {
      await onSave(content);
      setLastSavedContent(content);
      setSaveFeedback("saved");
      setTimeout(() => setSaveFeedback(null), 2500);
      return true;
    } catch (error) {
      setSaveFeedback(null);
      void dialogManager.alert({
        title: "保存失败",
        message: error instanceof Error ? error.message : "无法保存内容，请检查语法",
        titleKey: "dialog.saveContentFailedTitle",
        messageKey: error instanceof Error ? "dialog.errorDetails" : "dialog.saveContentUnknownError",
        messageParams: error instanceof Error ? { detail: error.message } : undefined,
        type: "error",
      });
      return false;
    } finally {
      setIsSaving(false);
    }
  }, [content, isSaving, onSave]);

  // 还原修改
  const handleReset = useCallback(() => {
    if (!isDirty) return;
    setContent(lastSavedContent);
    editorRef.current?.focus();
  }, [isDirty, lastSavedContent]);

  // 复制代码
  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = content;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }, [content]);

  // 请求关闭弹窗（有未保存修改时拦截提示）
  const handleRequestClose = useCallback(() => {
    if (isDirty) {
      setShowCloseConfirm(true);
    } else {
      onClose();
    }
  }, [isDirty, onClose]);

  // 全局快捷键监听（Esc 拦截）
  useEffect(() => {
    if (!open) return;
    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (showCloseConfirm) {
          setShowCloseConfirm(false);
        } else {
          handleRequestClose();
        }
      }
    };
    window.addEventListener("keydown", handleWindowKeyDown);
    return () => window.removeEventListener("keydown", handleWindowKeyDown);
  }, [open, showCloseConfirm, handleRequestClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onPointerDown={handleRequestClose}>
      <section
        className="modal code-editor-dialog"
        onPointerDown={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={t("codeEditor.editFile", { name: filename })}
      >
        {/* 1. 对话框头部 */}
        <header className="modal-header code-editor-header">
          <div className="code-editor-header-title">
            {isLua ? (
              <FileCode size={18} className="code-editor-file-icon is-lua" />
            ) : isXml ? (
              <FileCode2 size={18} className="code-editor-file-icon" style={{ color: "#38bdf8" }} />
            ) : (
              <FileText size={18} className="code-editor-file-icon" />
            )}
            <h2>{t("codeEditor.editFile", { name: filename })}</h2>
            <span className="code-editor-path-pill" title={displayPath}>
              {displayPath}
            </span>
            {isDirty ? <span className="code-editor-dirty-badge">● {t("codeEditor.unsavedBadge")}</span> : null}
          </div>
          <button
            className="icon-button"
            onClick={handleRequestClose}
            aria-label={t("codeEditor.closeEditor")}
            title={t("codeEditor.closeWindow")}
          >
            <X size={18} />
          </button>
        </header>

        {/* 2. 集中顶部操作工具栏：保存、撤销、重做、还原、复制代码 */}
        <div className="code-editor-toolbar">
          <div className="code-editor-tool-group">
            <button
              type="button"
              className={`code-editor-tool-btn is-save${isDirty ? " is-dirty" : ""}`}
              onClick={() => void handleSave()}
              disabled={!isDirty || isSaving}
              title={t("codeEditor.saveToProject")}
            >
              <Save size={14} />
              <span>{t("common.save")}</span>
            </button>
            <button
              type="button"
              className="code-editor-tool-btn"
              onClick={handleUndo}
              disabled={!canUndo}
              title={t("codeEditor.undo")}
            >
              <Undo2 size={14} />
              <span>{t("common.undo")}</span>
            </button>
            <button
              type="button"
              className="code-editor-tool-btn"
              onClick={handleRedo}
              disabled={!canRedo}
              title={t("codeEditor.redo")}
            >
              <Redo2 size={14} />
              <span>{t("common.redo")}</span>
            </button>
          </div>

          <div className="code-editor-tool-sep" />

          <div className="code-editor-tool-group">
            <button
              type="button"
              className="code-editor-tool-btn is-reset"
              onClick={handleReset}
              disabled={!isDirty}
              title={t("codeEditor.resetTooltip")}
            >
              <RotateCcw size={14} />
              <span>{t("codeEditor.reset")}</span>
            </button>
            <button
              type="button"
              className="code-editor-tool-btn"
              onClick={() => void handleCopy()}
              title={t("codeEditor.copyAll")}
            >
              {copied ? <Check size={14} color="#059669" /> : <Copy size={14} />}
              <span>{copied ? t("codeEditor.copied") : t("common.copyCode")}</span>
            </button>
          </div>

          <div className="code-editor-toolbar-hint">
            <span>{t("codeEditor.toolbarHint")}</span>
          </div>
        </div>

        {/* 3. CodeMirror 6 编辑区 */}
        <div className="code-editor-workspace">
          <CodeMirrorEditor
            ref={editorRef}
            value={content}
            onChange={setContent}
            language={language}
            onCursorChange={setStats}
            onHistoryChange={({ canUndo: u, canRedo: r }) => {
              setCanUndo(u);
              setCanRedo(r);
            }}
            onSaveShortcut={() => void handleSave()}
            autoFocus
          />

          {/* 校验错误诊断面板（如果存在） */}
          {diagnostics && diagnostics.length > 0 ? (
            <div className="code-editor-diagnostics">
              <div className="code-editor-diagnostics-header">
                <AlertCircle size={14} color="#ef4444" />
                <span>{t("codeEditor.validationFailed", { count: diagnostics.length })}</span>
              </div>
              <div className="code-editor-diagnostics-list">
                {diagnostics.map((entry) => (
                  <div key={entry.id} className={`code-diag-item severity-${entry.severity}`}>
                    <div className="code-diag-icon">
                      {entry.severity === "error" ? (
                        <AlertCircle size={14} color="#ef4444" />
                      ) : entry.severity === "warning" ? (
                        <AlertTriangle size={14} color="#f59e0b" />
                      ) : (
                        <Info size={14} color="#3b82f6" />
                      )}
                    </div>
                    <code className="code-diag-loc" title={translateDiagnosticLocation(entry.location)}>
                      {translateDiagnosticLocation(entry.location)}
                    </code>
                    <span className="code-diag-msg">{translateOr(entry.messageKey, entry.message, entry.messageParams)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : null}
        </div>

        {/* 4. 底部状态栏 */}
        <div className="code-editor-statusbar">
          <div className="code-editor-status-left">
            <span>{t("codeEditor.cursorPosition", { line: stats.line, col: stats.col })}</span>
            <span className="code-editor-status-dot">·</span>
            <span>{t("codeEditor.totalLines", { count: stats.totalLines })}</span>
            <span className="code-editor-status-dot">·</span>
            <span>{t("codeEditor.charCount", { count: stats.charCount })}</span>
            <span className="code-editor-status-dot">·</span>
            <span style={{ fontWeight: 600, color: isLua ? "#10b981" : isXml ? "#38bdf8" : "#94a3b8" }}>
              {language.toUpperCase()}
            </span>
            <span className="code-editor-status-dot">·</span>
            <span>UTF-8</span>
          </div>
          <div className="code-editor-status-right">
            {saveFeedback ? (
              <span className="code-editor-status-feedback">{t(SAVE_FEEDBACK_KEYS[saveFeedback])}</span>
            ) : diagnostics && diagnostics.length > 0 ? (
              <span className="code-editor-status-dirty" style={{ color: "#ef4444" }}>
                {t("codeEditor.parseIssues", { count: diagnostics.length })}
              </span>
            ) : isDirty ? (
              <span className="code-editor-status-dirty">{t("codeEditor.unsavedShortcut")}</span>
            ) : (
              <span className="code-editor-status-clean">{t("codeEditor.synced")}</span>
            )}
          </div>
        </div>

        {/* 5. 未保存退出三选提示弹窗（保存 / 放弃 / 取消） */}
        {showCloseConfirm ? (
          <div
            className="code-editor-confirm-backdrop"
            onPointerDown={(e) => {
              e.stopPropagation();
              setShowCloseConfirm(false);
            }}
          >
            <div
              className="code-editor-confirm-modal"
              onPointerDown={(e) => e.stopPropagation()}
              role="alertdialog"
              aria-modal="true"
              aria-label={t("codeEditor.unsavedAria")}
            >
              <div className="code-editor-confirm-header">
                <div className="code-editor-confirm-icon">
                  <AlertTriangle size={20} color="#d97706" />
                </div>
                <div className="code-editor-confirm-title-group">
                  <h3>{t("dialog.unsavedTitle")}</h3>
                  <p>{t("codeEditor.unsavedFileMessage", { path: displayPath })}</p>
                </div>
              </div>
              <div className="code-editor-confirm-actions">
                <button
                  type="button"
                  className="code-editor-confirm-btn is-cancel"
                  onClick={() => setShowCloseConfirm(false)}
                  title={t("codeEditor.keepEditingTooltip")}
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="button"
                  className="code-editor-confirm-btn is-discard"
                  onClick={() => {
                    setShowCloseConfirm(false);
                    onClose();
                  }}
                  title={t("codeEditor.discardTooltip")}
                >
                  {t("codeEditor.discard")}
                </button>
                <button
                  type="button"
                  className="code-editor-confirm-btn is-save"
                  onClick={async () => {
                    const ok = await handleSave();
                    if (ok) {
                      setShowCloseConfirm(false);
                      onClose();
                    }
                  }}
                  disabled={isSaving}
                  title={t("codeEditor.saveTooltip")}
                >
                  {isSaving ? t("codeEditor.saving") : t("common.save")}
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
});
