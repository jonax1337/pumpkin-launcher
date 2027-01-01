import { toast } from "sonner";
import { t } from "@/i18n";

/** Meldung über etwas, das sich zurücknehmen lässt; Knopf und Strg+Z (`clickUndo`) tun dasselbe. Gibt die id der Meldung zurück, für Aktionen mit eigener Frist. */
export function toastUndo(message: string, undo: () => void, description?: string) {
  const id = toast(message, {
    description,
    action: (
      <button
        type="button" data-button="" data-undo=""
        onClick={() => {
          toast.dismiss(id);
          undo();
        }}
      >
        {t("ui.list.undo")}
      </button>
    ),
  });
  return id;
}

/** Nimmt die letzte Aktion zurück, solange „Rückgängig“ noch steht, in der Meldung oder auf der Seite; `false`, wenn es nirgends steht. */
export function clickUndo() {
  const button = document.querySelector<HTMLButtonElement>("[data-sonner-toast][data-front=true] [data-undo]")
    ?? document.querySelector<HTMLButtonElement>(".view [data-undo]");
  button?.click();
  return !!button;
}
