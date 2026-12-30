import { useState } from "react";
import { useContentPending } from "@/hooks/useContent";
import { changesLine, packUpdateKey, usePackReports, usePackStatus, usePackUpdate, type PackStatus } from "@/hooks/usePackUpdate";
import { useI18n } from "@/i18n";
import { Button, Dialog, DialogClose, Option, Part, Row, RowText, Skel, TextButton } from "@/ui";
import { api } from "@/lib/api";
import { SOURCES } from "@/lib/content-types";
import { formatDate } from "@/lib/format";
import { openPage, projectUrl } from "@/lib/links";
import { toastError } from "@/lib/toast";
import { LOADER_LABELS, type Instance, type ModLoader, type PackChanges, type PackUpdateOutcome } from "@/lib/types";
import { PackUpdateDialog } from "./PackUpdateDialog";

/** Modpack der Instanz: Name, Version, Quelle, Updates und das letzte Ergebnis. Ohne Modpack nichts. */
export function PackSection({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const status = usePackStatus(instance);
  if (!status) return null;
  return (
    <>
      <Part title={t("detail.pack.section")} />
      {status.loading ? <Skel className="my-3 h-10" /> : <PackRows instance={instance} status={status} locked={locked} />}
    </>
  );
}

function PackRows({ instance, status, locked }: { instance: Instance; status: PackStatus; locked: boolean }) {
  const { t } = useI18n();
  const report = usePackReports((reports) => reports[instance.id]);
  const pending = useContentPending(packUpdateKey(instance.id));
  const [choosing, setChoosing] = useState(false);
  const [updateTo, setUpdateTo] = useState<string | null>(null);
  const { latest, source } = status;
  const page = instance.modpack?.type === "modrinth" ? projectUrl(instance.modpack) : null;
  const version = status.version ? t("instanceSettings.pack.version", { version: status.version }) : t("detail.pack.unknownVersion");
  return (
    <>
      <Option label={status.name ?? t("detail.pack.section")} hint={status.error ? t("detail.pack.unreachable") : version}>
        {source && (
          <Button disabled={locked || pending || !status.versions.length} onClick={() => setChoosing(true)}>{t("instanceSettings.pack.chooseVersion")}</Button>
        )}
        {latest && <Button disabled={locked || pending} onClick={() => setUpdateTo(latest.id)}>{t("detail.pack.updateTo", { version: latest.version_number })}</Button>}
      </Option>
      <Option label={t("instanceSettings.pack.source")}>
        {page ? (
          <TextButton onClick={() => openPage(page)}>{t("instanceSettings.pack.openOn", { source: SOURCES.modrinth.label })}</TextButton>
        ) : (
          <span className="sub">{source ? SOURCES[source].label : t("detail.pack.fromFile")}</span>
        )}
      </Option>
      {!source && <FileUpdate instance={instance} locked={locked} />}
      {report && <LastUpdate outcome={report} />}
      {choosing && (
        <PackVersionsDialog
          status={status}
          instance={instance}
          onPick={(versionId) => {
            setChoosing(false);
            setUpdateTo(versionId);
          }}
          onClose={() => setChoosing(false)}
        />
      )}
      {updateTo && <PackUpdateDialog instance={instance} status={status} versionId={updateTo} onClose={() => setUpdateTo(null)} />}
    </>
  );
}

/** Alle Versionen des Packs, neueste zuerst; die Wahl führt zur Rückfrage mit den Änderungen. */
function PackVersionsDialog({ instance, status, onPick, onClose }: {
  instance: Instance; status: PackStatus; onPick: (versionId: string) => void; onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Dialog open width={560} onOpenChange={(open) => !open && onClose()} title={t("instanceSettings.pack.chooseVersion")} footer={<DialogClose>{t("common.cancel")}</DialogClose>}>
      <p className="mb-2">{t("instanceSettings.pack.keeps")}</p>
      {status.versions.map((v) => {
        const facts = [
          v.game_versions[0] && `Minecraft ${v.game_versions[0]}`,
          v.loaders[0] !== instance.loader && LOADER_LABELS[v.loaders[0] as ModLoader],
          v.version_type !== "release" && t("components.version.prerelease"),
          v.date_published && formatDate(Date.parse(v.date_published)),
        ].filter(Boolean);
        return (
          <Row key={v.id}>
            <RowText title={v.version_number} sub={facts.map((fact) => <span key={String(fact)} className="mr-3">{fact}</span>)} />
            {v.version_number === status.version ? (
              <span className="sub">{t("instanceSettings.pack.installed")}</span>
            ) : (
              <Button aria-label={t("instanceSettings.pack.switchToVersion", { version: v.version_number })} onClick={() => onPick(v.id)}>{t("detail.pack.switch")}</Button>
            )}
          </Row>
        );
      })}
    </Dialog>
  );
}

/** Instanz aus einer `.mrpack`-Datei: Update aus einer neueren Datei desselben Packs (nur in der App, der Browser kennt keine Pfade). */
function FileUpdate({ instance, locked }: { instance: Instance; locked: boolean }) {
  const { t } = useI18n();
  const update = usePackUpdate(instance);
  const pickable = api.capabilities.pickPaths;
  async function pick() {
    const [path] = await api.pickPaths({ filters: [{ name: t("components.export.fileFilter"), extensions: ["mrpack"] }] });
    if (path) update.start({ type: "file", path });
  }
  return (
    <Option label={t("instanceSettings.pack.fromFile")} hint={pickable ? t("detail.pack.fileHint") : t("components.export.appOnly")}>
      <Button disabled={locked || !pickable || update.isPending} onClick={() => void pick().catch(toastError)}>{t("instanceSettings.pack.pickFile")}</Button>
    </Option>
  );
}

const CHANGE_KINDS: (keyof PackChanges)[] = ["added", "updated", "removed", "kept"];

/** Zusammenfassung des letzten Updates; die Dateien zeigt ein Dialog. */
function LastUpdate({ outcome }: { outcome: PackUpdateOutcome }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const kinds = CHANGE_KINDS.filter((kind) => outcome.changes[kind].length);
  return (
    <Option label={t("detail.pack.lastUpdate")} hint={changesLine(outcome)}>
      {kinds.length > 0 && <Button onClick={() => setOpen(true)}>{t("instanceSettings.pack.show")}</Button>}
      {open && (
        <Dialog open width={640} onOpenChange={setOpen} title={t("detail.pack.lastUpdate")} footer={<DialogClose>{t("common.close")}</DialogClose>}>
          {kinds.map((kind) => (
            <div key={kind} className="setup-changes">
              <h3>{t(`detail.pack.list.${kind}`)}</h3>
              <ul>{outcome.changes[kind].map((path) => <li key={path}>{path}</li>)}</ul>
            </div>
          ))}
        </Dialog>
      )}
    </Option>
  );
}
