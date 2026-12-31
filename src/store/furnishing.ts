import { create } from "zustand";

interface Furnishing {
  /** Die neuen Instanzen, die gerade ihr Startpaket bekommen oder darauf warten. */
  instanceIds: string[];
  operationId: string;
  done: number;
  total: number;
}

/**
 * Wie weit das Einrichten einer neuen Instanz ist (pages/newInstance/createOwn.ts). Der Fortschritt des Vorgangs zählt nur den einen Download;
 * `done` und `total` gelten über alle und nur, solange `operationId` läuft.
 */
export const useFurnishing = create<Furnishing>(() => ({ instanceIds: [], operationId: "", done: 0, total: 0 }));
