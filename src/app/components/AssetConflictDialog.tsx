import { FileImage, X } from "lucide-react";
import { isImageAsset, type ProjectAsset } from "../core/model";
import type { AssetImportCandidate } from "../core/projectIO";
import { useTranslation } from "../i18n";
import type { Language } from "../i18n";

export interface AssetConflict {
  path: string;
  existing: ProjectAsset;
  existingSource: string;
  incoming: AssetImportCandidate;
}

function isImage(asset: ProjectAsset): boolean {
  return isImageAsset(asset);
}

function modifiedTime(asset: ProjectAsset, language: Language, unknownLabel: string): string {
  const value = asset.lastModified ?? (asset.blob instanceof File ? asset.blob.lastModified : 0);
  return value ? new Intl.DateTimeFormat(language, { dateStyle: "medium", timeStyle: "medium" }).format(value) : unknownLabel;
}

function FileChoice({ asset, source, label, language, unknownLabel }: { asset: ProjectAsset; source: string; label: string; language: Language; unknownLabel: string }) {
  const { t } = useTranslation();
  return (
    <article className="asset-conflict-choice">
      <strong>{label}</strong>
      <div className="asset-conflict-preview">
        {isImage(asset) ? <img src={asset.url} alt={asset.path} /> : <FileImage size={32} />}
      </div>
      <dl>
        <div><dt>{t("file.source")}</dt><dd title={source}>{source}</dd></div>
        <div><dt>{t("file.modifiedTime")}</dt><dd>{modifiedTime(asset, language, unknownLabel)}</dd></div>
        <div><dt>{t("file.fileSize")}</dt><dd>{asset.blob.size.toLocaleString(language)} {t("common.unitBytes")}</dd></div>
      </dl>
    </article>
  );
}

export function AssetConflictDialog({
  conflict,
  index,
  total,
  onKeepExisting,
  onUseIncoming,
  onCancel,
}: {
  conflict: AssetConflict | null;
  index: number;
  total: number;
  onKeepExisting: () => void;
  onUseIncoming: () => void;
  onCancel: () => void;
}) {
  const { t, language } = useTranslation();
  if (!conflict) return null;
  const pathText = `resources/${conflict.path}`;
  const [beforePath, afterPath = ""] = t("file.conflictChoiceMessage").split("{path}");
  return (
    <div className="modal-backdrop" onPointerDown={onCancel}>
      <section className="modal asset-conflict-dialog" onPointerDown={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="asset-conflict-title">
        <header className="modal-header">
          <h2 id="asset-conflict-title">{t("file.conflictTitleWithIndex", { index: index + 1, total })}</h2>
          <button className="icon-button" onClick={onCancel} title={t("file.importCancel")}><X size={18} /></button>
        </header>
        <p>{beforePath}<code>{pathText}</code>{afterPath}</p>
        <div className="asset-conflict-choices">
          <FileChoice asset={conflict.existing} source={conflict.existingSource} label={t("file.existingFile")} language={language} unknownLabel={t("common.unknown")} />
          <FileChoice asset={conflict.incoming.asset} source={conflict.incoming.sourcePath} label={t("file.importedFile")} language={language} unknownLabel={t("common.unknown")} />
        </div>
        <footer>
          <button className="secondary-button" onClick={onKeepExisting}>{t("file.keepExisting")}</button>
          <button className="primary-button" onClick={onUseIncoming}>{t("file.useImported")}</button>
        </footer>
      </section>
    </div>
  );
}
