import { Plus, X } from "lucide-react";
import { RESOURCE_DEFINITIONS } from "../editor/manifestEditorSchema";
import type { ResourceGroupId } from "../editor/manifestEditorSchema";
import { useEditorStore } from "../store/editorStore";
import { isDeviceResourceEditable } from "../editor/deviceEditorCapabilities";
import { resourceGroupLabelKey, resourceTypeLabelKey } from "../editor/displayLabels";
import { translateOr, useTranslation } from "../i18n";

interface AddResourceDialogProps {
  open: boolean;
  onClose: () => void;
}

const RESOURCE_GROUPS: ResourceGroupId[] = ["base", "data", "composite"];

export function AddResourceDialog({ open, onClose }: AddResourceDialogProps) {
  const { t } = useTranslation();
  const addResource = useEditorStore((state) => state.addResource);
  const device = useEditorStore((state) => state.project.device);
  if (!open) return null;

  return (
    <div className="modal-backdrop" role="presentation" onPointerDown={onClose}>
      <section className="modal resource-dialog" role="dialog" aria-modal="true" aria-labelledby="add-resource-title" onPointerDown={(event) => event.stopPropagation()}>
        <header className="modal-header">
          <h2 id="add-resource-title">{t("sidebar.addResource")}</h2>
          <button className="icon-button" onClick={onClose} aria-label={t("common.close")}><X size={18} /></button>
        </header>
        <div className="resource-dialog-body">
          {RESOURCE_GROUPS.map((group) => (
            <div className="resource-group" key={group}>
              <h3>{t(resourceGroupLabelKey(group))}</h3>
              <div className="resource-type-grid">
                {RESOURCE_DEFINITIONS.filter((definition) => definition.group === group && isDeviceResourceEditable(device, definition.type)).map((definition) => (
                  <button
                    key={definition.type}
                    className="resource-type-card"
                    onClick={() => {
                      addResource(definition.type);
                      onClose();
                    }}
                  >
                    <span className="resource-type-icon"><Plus size={15} /></span>
                    <strong>{translateOr(resourceTypeLabelKey(definition.type), definition.label)}</strong>
                    <code>{definition.type}</code>
                    <small>{translateOr(definition.descriptionKey, definition.description)}</small>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
