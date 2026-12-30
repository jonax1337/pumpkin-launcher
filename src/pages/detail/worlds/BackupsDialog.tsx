import { ErrorBox } from "@/components/ErrorBox";
import { useConfirmTarget } from "@/hooks/useConfirmTarget";
import { useDeleteBackup, useExportBackups, useWorldBackups, useWorldJobs } from "@/hooks/useWorlds";
import { useI18n } from "@/i18n";
import { Button, ConfirmDialog, Dialog, DialogClose, IconButton, Row, Skel } from "@/ui";
import { api } from "@/lib/api";
import { formatDateTime, formatSize } from "@/lib/format";
import type { Instance, World, WorldBackup } from "@/lib/types";

/** Sicherungen einer Welt oder aller Welten (`world: null`): wiederherstellen (immer als neue Welt), löschen, exportieren. */
export function BackupsDialog({ instance, world, jobsBlocked, onClose }: {
  instance: Instance; world: World | null; jobsBlocked: boolean; onClose: () => void;
}) {
  const { t } = useI18n();
  const backups = useWorldBackups(instance.id, world?.id ?? null);
  const { backup, restore } = useWorldJobs(instance);
  const remove = useDeleteBackup(instance.id);
  const exportAll = useExportBackups(instance.id);
  const removal = useConfirmTarget<WorldBackup>();
  const count = backups.data?.length ?? 0;

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      width={620}
      title={world ? t("worlds.backupsOf", { name: world.name }) : t("detail.worlds.backupsTitle")}
      footer={
        <>
          {/* Ohne Hauptaktion läge der Fokus sonst auf dem ersten Papierkorb. */}
          <DialogClose autoFocus={!world || jobsBlocked}>{t("common.close")}</DialogClose>
          {!world && count > 0 && api.capabilities.pickPaths && (
            <Button icon="share" disabled={exportAll.isPending} onClick={() => exportAll.mutate()}>{t("worlds.exportAll")}</Button>
          )}
          {world && !jobsBlocked && (
            <Button look="strong" onClick={() => { backup.mutate(world); onClose(); }}>{t("worlds.backupNow")}</Button>
          )}
        </>
      }
    >
      {backups.isPending ? (
        <Skel className="h-24" />
      ) : backups.isError ? (
        <ErrorBox title={t("detail.worlds.backupsLoadError")} error={backups.error} onRetry={() => void backups.refetch()} />
      ) : count === 0 ? (
        <p>{t("worlds.noBackups")}</p>
      ) : (
        <>
          <p className="worlds-lead">{t("worlds.restoreLead")}</p>
          {backups.data.map((entry) => (
            <Row key={entry.id} className="worlds-backup">
              <div className="main">
                {/* Für eine Welt zählt der Zeitpunkt; in der Liste aller Welten zuerst, welche es ist. */}
                <b>{world ? formatDateTime(entry.createdAt) : entry.world}</b>
                <small>
                  {!world && <span>{formatDateTime(entry.createdAt)}</span>}
                  <span>{formatSize(entry.sizeBytes)}</span>
                </small>
              </div>
              <IconButton icon="trash" label={t("detail.worlds.backupDeleteAria", { date: formatDateTime(entry.createdAt) })} onClick={() => removal.ask(entry)} />
              <Button disabled={jobsBlocked} onClick={() => { restore.mutate(entry); onClose(); }}>{t("detail.worlds.restoreAction")}</Button>
            </Row>
          ))}
        </>
      )}
      <ConfirmDialog
        {...removal.dialogProps({
          title: () => t("detail.worlds.backupDeleteTitle"),
          text: (entry) => t("detail.worlds.backupDeleteText", { world: entry.world, date: formatDateTime(entry.createdAt) }),
          pending: remove.isPending,
          onConfirm: (entry, done) => remove.mutate(entry, { onSuccess: done }),
        })}
      />
    </Dialog>
  );
}
