import { create } from "zustand";

interface Furnishing {
  /** Die neue Instanz, die gerade ihr Startpaket bekommt oder darauf wartet; `null`, wenn keine. */
  instanceId: string | null;
  operationId: string;
  done: number;
  total: number;
}

/**
 * Wie weit das Einrichten einer neuen Instanz ist (pages/newInstance/createOwn.ts). Der Fortschritt des Vorgangs zählt nur den einen Download;
 * `done` und `total` gelten über alle und nur, solange `operationId` läuft.
 */
export const useFurnishing = create<Furnishing>(() => ({ instanceId: null, operationId: "", done: 0, total: 0 }));
