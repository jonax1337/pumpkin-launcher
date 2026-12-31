import { Fragment, useId, useRef, useState } from "react";
import { useConfirmTarget } from "@/hooks/useConfirmTarget";
import { useInstancesMoveRunning, useSetInstancesDir, useStorageOverview } from "@/hooks/useStorage";
import { useI18n } from "@/i18n";
import { Button, ConfirmDialog, Flag, Option } from "@/ui";
import { api } from "@/lib/api";
import { formatSize } from "@/lib/format";
import { toastError } from "@/lib/toast";
import { isGameActive, useGame } from "@/store/game";
import type { RowProps } from "./GameRows";
import { pathParts } from "./settingsModel";

const BYTES_PER_MB = 1024 * 1024;

/** Ein Pfad, der nur nach einem Trennzeichen umbricht, nicht mitten im Ordnernamen. */
const Path = ({ path }: { path: string }) =>
  pathParts(path).map((part, index) => (
    <Fragment key={index}>
      {part}
      <wbr />
    </Fragment>
  ));

/** Instanzordner auf einen anderen Ort ziehen: wählen, bestätigen, verschieben. */
function useMoveInstances(current: string | undefined) {
  const { t } = useI18n();
  const move = useSetInstancesDir();
  const confirm = useConfirmTarget<string>();
  // Refs statt State: Ein zweiter Klick kommt vor dem nächsten Rendern.
  const selecting = useRef(false);
  const submitting = useRef(false);
  const [picking, setPicking] = useState(false);
  const running = useInstancesMoveRunning();

  async function pickFolder() {
    if (selecting.current || submitting.current) return;
    selecting.current = true;
    setPicking(true);
    try {
      const [path] = await api.pickPaths({ directory: true, title: t("settings.storage.chooseInstances") });
      if (path && path !== current) confirm.ask(path);
    } catch (error) {
      toastError(error instanceof Error ? error : new Error(String(error)));
    } finally {
      selecting.current = false;
      setPicking(false);
    }
  }

  function relocate(path: string, close: () => void) {
    if (submitting.current || running) return;
    submitting.current = true;
    move.mutate(path, {
      onSuccess: close,
      onSettled: () => { submitting.current = false; },
    });
  }

  const dialog = (
    <ConfirmDialog
      {...confirm.dialogProps({
        title: () => t("settings.storage.moveTitle"),
        text: (path) => (
          <>
            <p>{t("settings.storage.moveText")}</p>
            <p className="settings-path"><Path path={path} /></p>
            <p>{t("settings.storage.moveWarning")}</p>
          </>
        ),
        confirmLabel: t("settings.storage.moveButton"),
        pending: move.isPending,
        onConfirm: relocate,
      })}
      cancelLabel={t("settings.storage.stay")}
      pendingLabel={t("settings.storage.moving")}
      bad={false}
    />
  );
  return { pickFolder, dialog, moving: move.isPending || running, busy: picking || move.isPending || running };
}

export function InstancesFolderRow({ label }: RowProps) {
  const { t } = useI18n();
  const overview = useStorageOverview().data;
  const { pickFolder, dialog, moving, busy } = useMoveInstances(overview?.instancesDir);
  const playing = useGame(isGameActive);
  // Zwei „Öffnen“ im selben Bereich: Die Beschreibung sagt, welcher Ordner gemeint ist.
  const titleId = useId();
  return (
    <Option
      label={<span id={titleId}>{label}</span>}
      hint={
        overview && (
          <>
            <Path path={overview.instancesDir} />
            {playing && <><br /><Flag icon="info">{t("settings.storage.moveLocked")}</Flag></>}
          </>
        )
      }
    >
      {/* Auch wenn das Messen scheitert: Gerade dann will man in den Ordner sehen. */}
      <Button aria-describedby={titleId} disabled={busy} onClick={() => void api.storageOpenInstancesDir().catch(toastError)}>{t("common.open")}</Button>
      <Button disabled={!overview || busy || playing} onClick={() => void pickFolder()}>
        {t(moving ? "settings.storage.moving" : "settings.storage.moveButton")}
      </Button>
      {dialog}
    </Option>
  );
}

export function DataFolderRow({ label }: RowProps) {
  const { t } = useI18n();
  const overview = useStorageOverview().data;
  // Liegen die Instanzen auf einem anderen Laufwerk, nennt diese Zeile dessen freien Platz selbst.
  const free = overview?.freeMb != null && overview.instancesFreeMb != null && overview.freeMb !== overview.instancesFreeMb
    ? formatSize(overview.freeMb * BYTES_PER_MB)
    : undefined;
  const titleId = useId();
  return (
    <Option
      label={<span id={titleId}>{label}</span>}
      hint={
        overview && (
          <>
            <Path path={overview.dataDir} />
            {free && <span className="ml-3.5 whitespace-nowrap">{t("settings.storage.freeOnDrive", { size: free })}</span>}
          </>
        )
      }
    >
      <Button aria-describedby={titleId} onClick={() => void api.storageOpenDir().catch(toastError)}>{t("common.open")}</Button>
    </Option>
  );
}
