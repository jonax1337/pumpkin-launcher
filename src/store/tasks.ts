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
  /** Was gescheitert ist, in Worten („Installation fehlgeschlagen“); ohne Angabe nur „Fehlgeschlagen“. */
  status?: string;
  /** Instanz, deren Installation oder Start gescheitert ist: Sie hat höchstens eine solche Zeile. */
  failedRun?: string;
  /** Der Fehler stand schon im offenen Aufgaben-Menü: Der Knopf in der Titelleiste markiert ihn nicht mehr. */
  seen?: boolean;
}

/** So viele abgeschlossene Aufgaben merkt sich das Menü; die ältesten fallen heraus. */
const MAX_HISTORY = 12;

interface TasksState {
  history: DoneTask[];
  /** Liefert die id des Eintrags. */
  push: (task: Omit<DoneTask, "id" | "at">) => string;
  remove: (id: string) => void;
  /** Ein neuer Versuch macht die Fehlerzeile der Instanz gegenstandslos. */
  clearFailedRun: (instanceId: string) => void;
  markSeen: () => void;
  clearDone: () => void;
  retry: (id: string) => void;
}

let next = 0;

export const useTasks = create<TasksState>()((set, get) => ({
  history: [],
  push: (task) => {
    const id = `t${next++}`;
    if (task.failedRun) get().clearFailedRun(task.failedRun);
    set((s) => ({ history: [{ ...task, id, at: Date.now() }, ...s.history].slice(0, MAX_HISTORY) }));
    return id;
  },
  remove: (id) => set((s) => ({ history: s.history.filter((task) => task.id !== id) })),
  clearFailedRun: (instanceId) => set((s) => ({ history: s.history.filter((task) => task.failedRun !== instanceId) })),
  markSeen: () => set((s) => ({ history: s.history.map((task) => (task.state === "fail" && !task.seen ? { ...task, seen: true } : task)) })),
  clearDone: () => set((s) => ({ history: s.history.filter((task) => task.state !== "done") })),
  retry: (id) => {
    const task = get().history.find((entry) => entry.id === id);
    if (!task?.retry) return;
    // Die Fehlerzeile geht vor dem Neustart: Ein zweiter Klick findet sie nicht mehr. Die eines Starts räumt der neue Versuch
    // selbst weg (`clearFailedRun`); muss er warten, bleibt sie stehen.
    if (!task.failedRun) get().remove(id);
    task.retry();
  },
}));
