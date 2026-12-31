import type { CSSProperties } from "react";
import { Toaster as Sonner } from "sonner";
import { useI18n } from "@/i18n";
import { Icon } from "./Icon";

/** So lange bleibt eine Meldung stehen. */
const TOAST_DURATION_MS = 6500;

/**
 * Meldungen (Sonner), dunkel auf hell: unten in der Mitte, mit `corner` oben rechts. Über einem Bogen rückt sie app/shell.css zurecht.
 * Sonner hält einen globalen Speicher: genau ein Toaster je App.
 */
export function Toaster({ corner }: { corner?: boolean }) {
  const { t } = useI18n();
  return (
    <Sonner
      position={corner ? "top-right" : "bottom-center"} closeButton gap={8} offset={corner ? { top: 72, right: 32 } : 24} style={{ "--width": corner ? "340px" : "min(560px, 70vw)" } as CSSProperties} visibleToasts={3} containerAriaLabel={t("ui.toast.containerAria")}
      icons={{
        success: <Icon name="check" />, info: <Icon name="info" />, warning: <Icon name="warn" />, error: <Icon name="error" />,
        loading: <Icon name="refresh" />, close: <Icon name="close" size={18} />,
      }}
      toastOptions={{ unstyled: true, duration: TOAST_DURATION_MS, closeButtonAriaLabel: t("common.close"), classNames: { toast: "toast" } }}
    />
  );
}
