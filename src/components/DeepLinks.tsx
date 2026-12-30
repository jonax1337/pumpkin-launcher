import { useI18n } from "@/i18n";
import { useDeepLinkRequests } from "@/hooks/useDeepLinkRequests";
import { usePlay } from "@/hooks/usePlay";
import { Button, Dialog, DialogClose } from "@/ui";
import { closeLaunchAsk, useLaunchAsks, type LaunchAsk } from "@/store/launchAsks";

/** Links von außen ausführen (`useDeepLinkRequests`) und die Rückfrage zeigen, bevor einer von ihnen ein Spiel startet. */
export function DeepLinks() {
  useDeepLinkRequests();
  const ask = useLaunchAsks((state) => state.queue[0]);
  // Je Anfrage ein neuer Dialog: Bei der nächsten steht der Fokus wieder auf „Abbrechen“.
  return <LaunchAskDialog key={ask ? `${ask.instance.id} ${JSON.stringify(ask.quickPlay)}` : ""} ask={ask} />;
}

/**
 * „<Name> starten?“: Ein Link aus dem Netz startet nie von selbst, auch ein handgeschriebener `pumpkin://launch/<id>` nicht.
 * „Abbrechen“ hat den Startfokus, damit ein Enter, das gerade im anderen Fenster gedrückt wird, nichts startet.
 */
function LaunchAskDialog({ ask }: { ask: LaunchAsk | undefined }) {
  const { t } = useI18n();
  const play = usePlay();
  const target = ask?.quickPlay;
  const note = target && (target.type === "world"
    ? t("deepLinks.launch.world", { target: target.id })
    : t("deepLinks.launch.server", { target: target.address }));
  const confirm = () => {
    if (!ask) return;
    closeLaunchAsk();
    void play(ask.instance, undefined, ask.quickPlay);
  };
  return (
    <Dialog
      open={!!ask}
      onOpenChange={(open) => !open && closeLaunchAsk()}
      title={ask ? t("deepLinks.launch.title", { name: ask.instance.name }) : ""}
      width={440}
      role="alertdialog"
      footer={
        <>
          <DialogClose autoFocus>{t("common.cancel")}</DialogClose>
          <Button look="strong" icon="play" onClick={confirm}>{t("deepLinks.launch.confirm")}</Button>
        </>
      }
    >
      <p>{t("deepLinks.launch.text")}</p>
      {note && <p className="sub mt-2">{note}</p>}
    </Dialog>
  );
}
