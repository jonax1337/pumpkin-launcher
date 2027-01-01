import { useRef, useState } from "react";
import { rangeBetween } from "./libraryModel";

/**
 * Mehrfachauswahl über die sichtbaren Instanzen in Anzeigereihenfolge `order`. Was Filter oder zugeklappte Gruppen
 * verstecken, zählt nicht: Sammelaktionen treffen nur, was man sieht.
 */
export function useLibrarySelection(order: string[]) {
  const [chosen, setChosen] = useState<ReadonlySet<string>>(new Set());
  const [choosing, setChoosing] = useState(false);
  const anchor = useRef<string | null>(null);
  const picked = order.filter((id) => chosen.has(id));

  function choose(ids: string[]) {
    setChoosing(true);
    setChosen((previous) => new Set([...previous, ...ids]));
  }

  /** Ein Klick schaltet um, mit `range` (Umschalt) kommt alles seit dem letzten dazu. */
  function toggle(id: string, range: boolean) {
    const between = range && anchor.current ? rangeBetween(order, anchor.current, id) : [];
    if (between.length) choose(between);
    else {
      setChoosing(true);
      setChosen((previous) => {
        const next = new Set(previous);
        if (!next.delete(id)) next.add(id);
        return next;
      });
    }
    anchor.current = id;
  }

  function end() {
    setChoosing(false);
    setChosen(new Set());
    anchor.current = null;
  }

  return { choosing, picked, isChosen: (id: string) => chosen.has(id), start: () => setChoosing(true), choose, toggle, end };
}

export type LibrarySelection = ReturnType<typeof useLibrarySelection>;
