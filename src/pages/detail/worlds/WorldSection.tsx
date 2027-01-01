import { useState } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { ErrorBox } from "@/components/ErrorBox";
import { useConfirmTarget } from "@/hooks/useConfirmTarget";
import { useWorldBackups, useWorldJobs } from "@/hooks/useWorlds";
import { useI18n } from "@/i18n";
import { Button, ConfirmDialog, IconButton, Part, Skel } from "@/ui";
import { api } from "@/lib/api";
import { toastError } from "@/lib/toast";
import type { Instance, QuickPlay, World } from "@/lib/types";
import type { StageLight } from "@/stage/lights";
import { useContentState } from "@/store/contentState";
import { BackupsDialog } from "./BackupsDialog";
import { DatapacksDialog } from "./DatapacksDialog";
import { WorldRow } from "./WorldRow";

/** Offener Dialog; `world: null` bei den Sicherungen = alle, auch die gelöschter Welten. */
type Open = { kind: "backups"; world: World | null } | { kind: "datapacks"; world: World };

type WorldSectionProps = {
  instance: Instance;
  query: UseQueryResult<World[]>;
  /** Die Welten, die zur Suche passen. */
  shown: World[];
  locked: boolean;
  runningId: string | null;
  /** `null`: Diese Version startet nicht direkt in eine Welt. */
  onPlay: ((target: QuickPlay) => void) | null;
  playBlocked: boolean;
  onShine: (light: StageLight | null) => void;
};

/** Welten der Instanz: importieren, sichern, wiederherstellen, Datenpakete, löschen. */
export function WorldSection({ instance, query, shown, locked, runningId, onPlay, playBlocked, onShine }: WorldSectionProps) {
  const { t } = useI18n();
  const { backup, remove, importWorld } = useWorldJobs(instance);
  // Es läuft nur ein Inhalts-Vorgang zur Zeit, auch wenn er zu einer anderen Instanz gehört.
  const jobRunning = useContentState((s) => s.active != null);
  const jobsBlocked = locked || jobRunning;
  const hasBackups = (useWorldBackups(instance.id, null).data?.length ?? 0) > 0;
  const removal = useConfirmTarget<World>();
  const [open, setOpen] = useState<Open | null>(null);
  const close = () => setOpen(null);

  async function pickWorld() {
    const [path] = await api.pickPaths({
      title: t("detail.worlds.importPickTitle"),
      filters: [{ name: t("detail.worlds.importFilter"), extensions: ["zip"] }],
    });
    if (path) importWorld.mutate(path);
  }

  return (
    <section aria-labelledby="worlds-worlds">
      <Part
        id="worlds-worlds"
        title={t("common.worlds")}
        end={
          <>
            {hasBackups && <IconButton icon="backup" label={t("worlds.allBackups")} onClick={() => setOpen({ kind: "backups", world: null })} />}
            <Button icon="import" disabled={jobsBlocked} title={jobRunning ? t("detail.busy.jobRunning") : undefined} onClick={() => void pickWorld().catch(toastError)}>
              {t("detail.worlds.importAction")}
            </Button>
          </>
        }
      />
      {query.isPending ? (
        <><Skel className="my-3 h-16" /><Skel className="my-3 h-16" /></>
      ) : query.isError ? (
        <ErrorBox title={t("detail.worlds.loadError")} error={query.error} onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <p className="sub worlds-none">{t("worlds.none")}</p>
      ) : (
        shown.map((world) => (
          <WorldRow
            key={world.id}
            instance={instance}
            world={world}
            sharesName={query.data.some((other) => other.id !== world.id && other.name === world.name)}
            running={world.id === runningId}
            jobsBlocked={jobsBlocked}
            onPlay={onPlay && (() => onPlay({ type: "world", id: world.id }))}
            playBlocked={playBlocked}
            onShine={onShine}
            onBackup={() => backup.mutate(world)}
            onShowBackups={() => setOpen({ kind: "backups", world })}
            onShowDatapacks={() => setOpen({ kind: "datapacks", world })}
            onDelete={() => removal.ask(world)}
          />
        ))
      )}
      {open?.kind === "backups" && <BackupsDialog instance={instance} world={open.world} jobsBlocked={jobsBlocked} onClose={close} />}
      {open?.kind === "datapacks" && <DatapacksDialog instance={instance} world={open.world} locked={locked} onClose={close} />}
      <ConfirmDialog
        {...removal.dialogProps({
          title: (world) => t("worlds.deleteTitle", { name: world.name }),
          text: () => t("detail.worlds.deleteText"),
          onConfirm: (world, done) => {
            remove.mutate(world);
            onShine(null);
            done();
          },
        })}
        cancelLabel={t("worlds.keep")}
      />
    </section>
  );
}
