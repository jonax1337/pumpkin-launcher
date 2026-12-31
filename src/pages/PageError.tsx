import { useEffect } from "react";
import { useLocation, useRouteError } from "react-router";
import { Screen } from "@/app/Screen";
import { WindowButtons } from "@/app/TitleBar";
import { useI18n } from "@/i18n";
import { CopyButton } from "@/components/DoneButton";
import { Button, ButtonLink, Icon, Toaster } from "@/ui";
import { errorMessage } from "@/lib/errors";

/** Was passiert ist, in Worten; die Meldung des Fehlers selbst nur auf Wunsch, zum Weitergeben. `home`: mit dem Weg zum Start. */
function RouteError({ home }: { home?: boolean }) {
  const { t } = useI18n();
  const message = errorMessage(useRouteError());
  return (
    <div role="alert" className="empty max-w-120">
      <h2 className="flex items-center gap-2"><Icon name="error" />{t("ui.pageError")}</h2>
      <p>{t("common.pageError.text")}</p>
      {/* Der Abstand liegt an der Reihe: Am Knopf (`.empty .btn`) klaffte er auch zwischen umbrochenen Zeilen. */}
      <div className="mt-4.5 flex flex-wrap gap-2 *:mt-0">
        <Button icon="refresh" onClick={() => location.reload()}>{t("common.pageError.reload")}</Button>
        <CopyButton text={message} copied={t("common.pageError.copied")}>{t("common.pageError.copy")}</CopyButton>
        {/* Neu laden führt zur selben Adresse; von hier geht es auch ohne sie weiter. */}
        {home && <ButtonLink icon="home" to="/" data-back="">{t("pages.notFound.backToHome")}</ButtonLink>}
      </div>
      <details className="mt-4">
        <summary className="cursor-pointer font-semibold">{t("common.pageError.details")}</summary>
        <p className="code sub mt-2 max-h-32 select-text overflow-auto break-words">{message}</p>
      </details>
    </div>
  );
}

/** Steht statt einer Seite, die beim Zeichnen gescheitert ist; Titelleiste und Fensterknöpfe bleiben bedienbar. */
export function PageError() {
  // Auf dem Start selbst führte der Weg dorthin nirgends hin.
  const elsewhere = useLocation().pathname !== "/";
  return (
    <Screen layout="none">
      <div className="who"><RouteError home={elsewhere} /></div>
    </Screen>
  );
}

/** Ist schon die Hülle gescheitert: nur die Fensterknöpfe und der Fehler, ohne alles, woran es liegen kann. */
export function RootError() {
  // Sichtbar macht die Oberfläche sonst die Hülle, die es hier nicht gibt.
  useEffect(() => {
    document.body.dataset.ready = "";
  }, []);
  return (
    <>
      <header className="top" data-tauri-drag-region>
        <div className="tools" data-tauri-drag-region />
        <WindowButtons />
      </header>
      <main className="view">
        {/* `.view` lässt Zeiger durch; in einer Seite hebt `.screen` das wieder auf, hier gibt es keines. */}
        <div className="who pointer-events-auto"><RouteError /></div>
      </main>
      <Toaster />
    </>
  );
}
