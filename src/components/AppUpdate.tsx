import { useEffect, useState } from "react";
import { getVersion } from "@tauri-apps/api/app";
import type { Update } from "@tauri-apps/plugin-updater";
import { Description } from "@/components/Description";
import { installAppUpdate, useAppUpdate, waitForIdle } from "@/hooks/useAppUpdate";
import { useOnline } from "@/hooks/useOnline";
import { useI18n } from "@/i18n";
import { Button, Dialog, DialogClose, Flag, Option, Progress } from "@/ui";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { formatClock } from "@/lib/format";
import { useUpdateRun } from "@/store/updateRun";
import pkg from "../../package.json";

/** Version der laufenden App; im Browser die aus der package.json. */
function useAppVersion() {
  const [version, setVersion] = useState<string>(pkg.version);
  useEffect(() => {
    // Ohne die Auskunft der App bleibt die Version aus der package.json; mehr als eine Zahl geht dabei nicht verloren.
    if (api.capabilities.appVersion) void getVersion().then(setVersion).catch(() => undefined);
  }, []);
  return version;
}

/** Wo die Suche oder das Installieren gerade steht, in einem Satz. */
function useUpdateState() {
  const { t } = useI18n();
  const online = useOnline();
  const { data: update, error, isFetching, isFetched, dataUpdatedAt } = useAppUpdate();
  const phase = useUpdateRun((s) => s.phase);
  if (phase === "wait") return waitForIdle();
  if (phase === "install") return t("components.update.installing");
  if (update) {
    const found = { version: update.version };
    if (phase === "download") return t("settings.update.loading", found);
    return t(phase === "ready" ? "settings.update.ready" : "settings.update.available", found);
  }
  if (isFetching) return t("settings.update.asking");
  if (!online) return t("settings.update.offline");
  if (error) return <Flag tone="bad" icon="error">{t("components.update.searchFailed")}: {errorMessage(error)}</Flag>;
  return isFetched ? t("settings.update.current", { time: formatClock(dataUpdatedAt) }) : t("settings.update.never");
}

/** Gefundene Version: nachlesen, was neu ist, und installieren. */
function UpdateOffer({ update }: { update: Update }) {
  const { t } = useI18n();
  const [reading, setReading] = useState(false);
  return (
    <>
      {update.body && <Button onClick={() => setReading(true)}>{t("settings.update.whatsNew")}</Button>}
      <Button look="strong" onClick={() => void installAppUpdate(update)}>{t("settings.update.install")}</Button>
      {reading && update.body && (
        <Dialog
          open
          width={640}
          onOpenChange={setReading}
          title={t("settings.update.notesTitle", { version: update.version })}
          footer={<DialogClose>{t("common.close")}</DialogClose>}
        >
          <Description body={update.body} className="prose" />
        </Dialog>
      )}
    </>
  );
}

/** Was man gerade tun kann: suchen, installieren, neu starten; beim Laden der Fortschritt. */
function UpdateControl() {
  const { t } = useI18n();
  const online = useOnline();
  const { data: update, isFetching, refetch } = useAppUpdate();
  const { phase, p } = useUpdateRun();
  if (phase === "download") {
    const percent = p == null ? undefined : Math.round(p * 100);
    return (
      <>
        <Progress className="settings-progress" label={t("components.update.downloading")} value={percent} />
        {percent !== undefined && <b className="settings-percent">{percent} %</b>}
      </>
    );
  }
  if (phase === "install") return <Progress className="settings-progress" label={t("components.update.installing")} />;
  if (phase === "wait") return null;
  if (update && phase === "ready") {
    return <Button look="strong" onClick={() => void installAppUpdate(update)}>{t("components.update.restartNow")}</Button>;
  }
  if (update) return <UpdateOffer update={update} />;
  return (
    <Button disabled={isFetching || !online} onClick={() => void refetch()}>
      {t(isFetching ? "components.update.searching" : "components.update.checkNow")}
    </Button>
  );
}

/** Einstellungen › Über: Version des Launchers, Suche nach Updates und deren Installation. */
export function AppUpdateRow({ label }: { label: string }) {
  const version = useAppVersion();
  const state = useUpdateState();
  return (
    <Option label={<>{label}<output className="settings-value">{version}</output></>} hint={state}>
      <UpdateControl />
    </Option>
  );
}
