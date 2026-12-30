import { useState } from "react";
import { Dialog, DialogActions, Icon, Segments } from "@/ui";
import { useI18n } from "@/i18n";
import { TYPE_ONE_KEYS } from "@/lib/catalog";
import { fileName } from "@/lib/format";
import type { LocalFile } from "@/lib/types";

type ZipKind = "resourcepack" | "shader";

/** Dateien, deren Art feststeht, und Zips, bei denen der Nutzer wählt. */
export type Ask = { sure: LocalFile[]; unsure: string[] };

/** Zustand der Ablage: schweben Dateien über dem Fenster (`dragging`), und wartet eine Rückfrage (`ask`) auf Antwort? */
export type DropzoneState = {
  dragging: boolean;
  ask: Ask | null;
  /** Die Rückfrage ist beantwortet: diese Dateien hinzufügen. */
  onAdd: (files: LocalFile[]) => void;
};

/** Ablagefläche über dem Bogen, solange Dateien über dem Fenster schweben, und die Rückfrage bei unklaren Zips. */
export function LocalFilesDropzone({ dragging, ask, onAdd }: DropzoneState) {
  const { t } = useI18n();
  return (
    <>
      {dragging && (
        <div className="content-drop" aria-hidden="true">
          <Icon name="download" size={32} />
          <h2>{t("detail.drop.releaseToAdd")}</h2>
          <span className="sub">{t("detail.files.dropHintContent")}</span>
        </div>
      )}
      {/* Überspringen lässt die unklaren Zips draußen; was eine klare Art hat, kommt trotzdem hinzu. */}
      {ask && <KindDialog paths={ask.unsure} onSkip={() => onAdd(ask.sure)} onConfirm={(chosen) => onAdd([...ask.sure, ...chosen])} />}
    </>
  );
}

/** Rückfrage für Zips, die am Inhalt weder eindeutig Ressourcenpaket noch Shader sind. */
function KindDialog({ paths, onSkip, onConfirm }: { paths: string[]; onSkip: () => void; onConfirm: (files: LocalFile[]) => void }) {
  const { t } = useI18n();
  const [kinds, setKinds] = useState<ZipKind[]>(() => paths.map(() => "resourcepack"));
  const chosen = () => paths.map((path, i): LocalFile => ({ path, kind: kinds[i] }));
  return (
    <Dialog
      open
      width={600}
      onOpenChange={(open) => !open && onSkip()}
      title={t("detail.files.kindDialogTitle")}
      footer={<DialogActions cancel={t("detail.files.skipAction")} confirm={t("common.add")} onConfirm={() => onConfirm(chosen())} />}
    >
      <p className="pb-2">{t("detail.files.kindDialogSub")}</p>
      {paths.map((path, i) => (
        <div key={path} className="content-kind">
          <b>{fileName(path)}</b>
          <Segments
            label={fileName(path)}
            value={kinds[i]}
            onChange={(kind) => setKinds((all) => all.map((k, j) => (j === i ? kind : k)))}
            items={[
              { value: "resourcepack", label: t(TYPE_ONE_KEYS.resourcepack) },
              { value: "shader", label: t(TYPE_ONE_KEYS.shader) },
            ]}
          />
        </div>
      ))}
    </Dialog>
  );
}
