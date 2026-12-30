import { useRouteError } from "react-router";
import { Screen } from "@/app/Screen";
import { ErrorBox } from "@/components/ErrorBox";
import { useI18n } from "@/i18n";

/** Steht statt einer Seite, die beim Zeichnen gescheitert ist; Titelleiste und Fensterknöpfe bleiben bedienbar. */
export function PageError() {
  const { t } = useI18n();
  const error = useRouteError();
  return (
    <Screen layout="none">
      <div className="who"><ErrorBox title={t("ui.pageError")} error={error} onRetry={() => location.reload()} /></div>
    </Screen>
  );
}
