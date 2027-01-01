import { Fragment, useState } from "react";
import { useI18n, type TKey } from "@/i18n";
import { CheckMark, Dialog, DialogActions, Flag, LabeledField, Skel, TextArea, TextField } from "@/ui";
import { useDebounced } from "@/hooks/useDebounced";
import { useExportEntries, useExportSummary } from "@/hooks/useInstances";
import { api } from "@/lib/api";
import type { ExportRequest } from "@/lib/backend";
import { KIND_LABEL_KEYS } from "@/lib/catalog";
import { packFileName } from "@/lib/mods";
import { toastError } from "@/lib/toast";
import type { Instance } from "@/lib/types";

const DEFAULT_VERSION = "1.0.0";
const MAX_NAME_LENGTH = 200;
const MAX_VERSION_LENGTH = 64;
const MAX_SUMMARY_LENGTH = 500;

/** Was ein Export ohne Zutun mitnimmt; Welten nur auf Wunsch (groß). */
const EXPORT_DEFAULTS = ["config", "mods", "resourcepacks", "shaderpacks", "options.txt", "servers.dat"];

/** Export ohne Dialog: die Standard-Einträge aus `entries`, Name der Instanz, erste Version, keine Beschreibung. */
export const defaultExportRequest = (instance: Instance, entries: string[]): ExportRequest => ({
  include: entries.filter((entry) => EXPORT_DEFAULTS.includes(entry)),
  name: instance.name,
  versionId: DEFAULT_VERSION,
  summary: null,
});

/** Lesbare Namen bekannter Einträge im Spielordner. */
const ENTRY_LABELS: Record<string, TKey> = {
  config: "components.export.entry.config",
  mods: KIND_LABEL_KEYS.mod,
  resourcepacks: KIND_LABEL_KEYS.resourcepack,
  shaderpacks: KIND_LABEL_KEYS.shader,
  "options.txt": "components.export.entry.options",
  saves: "common.worlds",
  screenshots: "components.export.entry.screenshots",
  "servers.dat": "components.export.entry.servers",
};

/** Export als `.mrpack`: Angaben für das Pack, Auswahl aus dem Spielordner und was daraus in der Datei wird. */
export function ExportDialog({ instance, onExport, onClose }: {
  instance: Instance; onExport: (request: ExportRequest, path: string) => void; onClose: () => void;
}) {
  const { t } = useI18n();
  const entries = useExportEntries(instance.id);
  const [name, setName] = useState(instance.name);
  const [version, setVersion] = useState(DEFAULT_VERSION);
  const [description, setDescription] = useState("");
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const chosen = picked ?? new Set(entries.data?.filter((entry) => EXPORT_DEFAULTS.includes(entry)));
  const include = [...chosen].sort();
  const toggle = (entry: string, on: boolean) => setPicked(new Set(on ? [...chosen, entry] : include.filter((n) => n !== entry)));

  async function submit() {
    const packName = name.trim();
    const path = await api.pickSavePath({
      defaultPath: packFileName(packName, t("common.instance")),
      filters: [{ name: t("components.export.fileFilter"), extensions: ["mrpack"] }],
    });
    if (!path) return;
    onExport({ include, name: packName, versionId: version.trim(), summary: description.trim() || null }, path);
    onClose();
  }

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("components.instance.export")}
      footLeft={api.capabilities.exportInstance ? undefined : t("components.export.appOnly")}
      footer={
        <DialogActions
          confirm={t("components.instance.export")}
          disabled={!api.capabilities.exportInstance || !entries.data || !name.trim() || !version.trim()}
          onConfirm={() => void submit().catch(toastError)}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <p className="sub">{instance.name}</p>
        <div className="flex gap-3">
          <LabeledField label={t("components.export.packName")} className="min-w-0 flex-1">
            {(field) => <TextField {...field} value={name} onChange={(e) => setName(e.target.value)} maxLength={MAX_NAME_LENGTH} />}
          </LabeledField>
          <LabeledField label={t("components.export.packVersion")} className="w-36 flex-none">
            {(field) => <TextField {...field} value={version} onChange={(e) => setVersion(e.target.value)} maxLength={MAX_VERSION_LENGTH} />}
          </LabeledField>
        </div>
        <LabeledField label={`${t("components.export.packDescription")} ${t("ui.field.optional")}`}>
          {(field) => <TextArea {...field} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={MAX_SUMMARY_LENGTH} rows={2} />}
        </LabeledField>
        <fieldset>
          <legend className="label">{t("components.export.include")}</legend>
          <ExportEntries entries={entries} chosen={chosen} onToggle={toggle} />
          <p className="sub mt-1.5">{t("components.export.includeHelp")}</p>
        </fieldset>
        <ExportSummaryNote instanceId={instance.id} include={include} enabled={!!entries.data} />
      </div>
    </Dialog>
  );
}

/** Die wählbaren Einträge des Spielordners; solange sie laden oder wenn das fehlschlägt, ein Platzhalter. */
function ExportEntries({ entries, chosen, onToggle }: {
  entries: ReturnType<typeof useExportEntries>; chosen: Set<string>; onToggle: (name: string, on: boolean) => void;
}) {
  const { t } = useI18n();
  if (entries.error) return <Flag tone="bad" icon="error">{entries.error.message}</Flag>;
  if (!entries.data) return <Skel className="h-30" />;
  if (!entries.data.length) return <p className="sub">{t("components.export.folderEmpty")}</p>;
  // Zwei Spalten, damit die Liste samt Warnung in das kleinste Fenster passt; `dense` füllt den Platz neben „config“.
  return (
    <div className="grid grid-flow-row-dense grid-cols-2 gap-x-4">
      {entries.data.map((entry) => (
        <Fragment key={entry}>
          <button type="button" role="checkbox" aria-checked={chosen.has(entry)} className="flex min-h-9 min-w-0 items-center gap-3 text-left" onClick={() => onToggle(entry, !chosen.has(entry))}>
            <CheckMark />
            {ENTRY_LABELS[entry] ? `${t(ENTRY_LABELS[entry])} (${entry})` : entry}
          </button>
          {/* Direkt beim Häkchen: Wer „config“ mitnimmt, soll es vorher lesen. */}
          {entry === "config" && chosen.has(entry) && (
            <Flag className="col-span-2 py-1.5" tone="warn" icon="warn">{t("components.export.configWarning")}</Flag>
          )}
        </Fragment>
      ))}
    </div>
  );
}

/** Wie viele Inhalte verlinkt, eingebettet oder (ausgeschaltet) übersprungen werden; Letzteres fällt als Warnung auf. */
function ExportSummaryNote({ instanceId, include, enabled }: { instanceId: string; include: string[]; enabled: boolean }) {
  const { t } = useI18n();
  const summary = useExportSummary(instanceId, useDebounced(include), enabled);
  if (!enabled || summary.error) return null;
  if (!summary.data) return <p className="sub" role="status">{t("components.export.summaryLoading")}</p>;
  const { linked, embedded, skippedDisabled } = summary.data;
  return (
    <div className="flex flex-col gap-2" role="status">
      {linked + embedded > 0 && <p className="sub">{t("components.export.summary", { linked, embedded })}</p>}
      {skippedDisabled > 0 && (
        <Flag tone="warn" icon="warn">
          {t(skippedDisabled === 1 ? "components.export.skippedDisabled.one" : "components.export.skippedDisabled.other", { n: skippedDisabled })}
        </Flag>
      )}
    </div>
  );
}
