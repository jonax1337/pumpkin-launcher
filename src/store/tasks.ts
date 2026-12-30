import { create } from "zustand";

/**
 * Abgeschlossene Aufgaben (Downloads, Installationen) für das Aufgaben-Menü in der Fensterleiste.
 * Laufende Aufgaben kommen live aus `useRunningTasks`, nur das Ergebnis landet hier.
 */
export interface DoneTask {
  id: string;
  label: string;
  sub: string;
  state: "done" | "fail";
  at: number;
  /** Route, die „Öffnen“ ansteuert. */
  to?: string;
  /** Startet einen fehlgeschlagenen Vorgang neu; das Aufgaben-Menü ruft es über `retry(id)`. */
  retry?: () => void;
}

/** So viele abgeschlossene Aufgaben merkt sich das Menü; die ältesten fallen heraus. */
const MAX_HISTORY = 12;

interface TasksState {
  history: DoneTask[];
  /** Liefert die id des Eintrags. */
  push: (task: Omit<DoneTask, "id" | "at">) => string;
  remove: (id: string) => void;
  clearDone: () => void;
  retry: (id: string) => void;
}

let next = 0;

export const useTasks = create<TasksState>()((set, get) => ({
  history: [],
  push: (task) => {
    const id = `t${next++}`;
    set((s) => ({ history: [{ ...task, id, at: Date.now() }, ...s.history].slice(0, MAX_HISTORY) }));
    return id;
  },
  remove: (id) => set((s) => ({ history: s.history.filter((task) => task.id !== id) })),
  clearDone: () => set((s) => ({ history: s.history.filter((task) => task.state !== "done") })),
  // Die Fehlerzeile geht vor dem Neustart: Ein zweiter Klick findet sie nicht mehr.
  retry: (id) => {
    const again = get().history.find((task) => task.id === id)?.retry;
    if (!again) return;
    get().remove(id);
    again();
  },
}));
