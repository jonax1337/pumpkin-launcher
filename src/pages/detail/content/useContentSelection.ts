import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/i18n";

/** Mehrfachauswahl der Inhalte. `say` meldet Screenreadern die Anzahl. Gewählte Inhalte, die es nicht mehr gibt, zählen nicht. */
export function useContentSelection(liveIds: Set<string>, say: (text: string) => void) {
  const { t } = useI18n();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const pickedLive = [...picked].filter((id) => liveIds.has(id));

  const count = pickedLive.length;
  const lastCount = useRef(count);
  useEffect(() => {
    if (count === lastCount.current) return;
    lastCount.current = count;
    say(count ? t("detail.content.selectedCount", { n: count }) : t("detail.content.selectionCleared"));
  }, [count]);

  return {
    picked,
    pickedLive,
    toggle: (id: string, on: boolean) => setPicked((p) => withIds(p, [id], on)),
    setMany: (ids: string[], on: boolean) => setPicked((p) => withIds(p, ids, on)),
    clear: () => setPicked(new Set()),
  };
}

/** `ids` zur Auswahl hinzugefügt (`on`) oder aus ihr entfernt, ohne die alte Menge zu ändern. */
function withIds(selection: Set<string>, ids: string[], on: boolean) {
  const next = new Set(selection);
  for (const id of ids) {
    if (on) next.add(id);
    else next.delete(id);
  }
  return next;
}
