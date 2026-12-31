import { create } from "zustand";
import { CopyButton, DoneButton, useDone } from "@/components/DoneButton";
import { useCopyDebugInfo, useShareLog } from "@/hooks/useSupport";
import { useI18n } from "@/i18n";
import { Button, Dialog, DialogActions, DialogClose, LabeledField, Option, TextField } from "@/ui";
import { openPage } from "@/lib/links";
import type { ExitPayload, LogKind } from "@/lib/types";

type ShareRequest = { instanceId: string; kind: LogKind };

/** Offene Rückfrage „Protokoll öffentlich teilen?“ (ShareLogDialog, einmal im Layout). */
const useShareAsk = create<{ request: ShareRequest | null }>(() => ({ request: null }));

/** Nach einem Absturz mit Bericht ist der Bericht das aufschlussreichere Log, sonst das des letzten Starts. */
const shareKindAfter = (crash: ExitPayload | undefined): LogKind => (crash?.crashReport ? "crashReport" : "latest");

/** „Teilen“ (nach einem Absturz mit dessen Daten): erst die Rückfrage, dort lädt „Hochladen“ hoch. */
export const askShareLog = (instanceId: string, crash?: ExitPayload) =>
  useShareAsk.setState({ request: { instanceId, kind: shareKindAfter(crash) } });

/** Rückfrage vor dem Hochladen (was öffentlich wird und was vorher entfernt wird), danach der Link. Einmal im Layout. */
export function ShareLogDialog() {
  const { t } = useI18n();
  const request = useShareAsk((s) => s.request);
  const share = useShareLog();
  const report = request?.kind === "crashReport";
  const url = share.data;
  const close = () => {
    useShareAsk.setState({ request: null });
    share.reset();
  };
  return (
    <Dialog
      open={!!request}
      onOpenChange={(open) => !open && close()}
      busy={share.isPending}
      title={url ? t(report ? "log.share.doneReport" : "log.share.done") : t(report ? "log.share.titleReport" : "log.share.title")}
      footer={
        url ? (
          <>
            <DialogClose>{t("common.close")}</DialogClose>
            <Button onClick={() => openPage(url)}>{t("log.share.openBrowser")}</Button>
            <CopyButton look="strong" text={url} copied={t("hooks.support.linkCopied")}>{t("common.copy")}</CopyButton>
          </>
        ) : (
          <DialogActions
            confirm={share.isPending ? t("log.share.uploading") : t("components.share.upload")}
            pending={share.isPending}
            onConfirm={() => request && share.mutate(request)}
          />
        )
      }
    >
      {url ? (
        <LabeledField label={t("log.share.link")}>
          {(field) => <TextField {...field} readOnly autoFocus value={url} onFocus={(e) => e.currentTarget.select()} />}
        </LabeledField>
      ) : (
        <>
          <p>{t(report ? "log.share.bodyReport" : "log.share.body")}</p>
          <p>{t("log.share.removed")}</p>
        </>
      )}
    </Dialog>
  );
}

/** Einstellungen › Über: die Debug-Info für eine Fehlermeldung. */
export function SupportSection() {
  const { t } = useI18n();
  const [done, confirm] = useDone();
  const debugInfo = useCopyDebugInfo(null, () => confirm(t("hooks.support.debugCopied")));
  return (
    <Option label={t("log.diagnose.label")} hint={t("log.diagnose.hint")}>
      <DoneButton icon="copy" done={!!done} doneLabel={t("hooks.support.debugCopied")} disabled={debugInfo.isPending} onClick={() => debugInfo.mutate()}>
        {t("common.copy")}
      </DoneButton>
    </Option>
  );
}
