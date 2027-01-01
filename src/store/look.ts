import { create } from "zustand";
import { persist } from "zustand/middleware";
import { hash } from "@/lib/hash";
import type { IconChoice, Instance, InstanceScene } from "@/lib/types";
import { landscapeOf, LANDSCAPES, type Landscape } from "@/stage/landscapes";

/** Szene, wie ältere Versionen sie lokal gemerkt haben. */
type LegacyLook = { bio: string; seed: number };

/**
 * Zugeklappte Gruppen und Gruppenreihenfolge der Bibliothek. Die Landschaft einer Instanz steht im Instanzmodell des
 * Backends (`scene`); `looks` und `icons` sind nur der Altbestand von Versionen, die sie lokal hielten, bis
 * `useMigrateLooks` sie übertragen hat.
 */
interface LookState {
  looks: Record<string, LegacyLook>;
  icons: Record<string, IconChoice>;
  /** Zugeklappte Abschnitte der Bibliothek; "" = Instanzen ohne Gruppe. */
  collapsed: string[];
  /** Selbst gewählte Reihenfolge der Gruppen in der Bibliothek; Gruppen ohne Eintrag folgen alphabetisch. */
  groupOrder: string[];
  /** Der Altbestand der Instanz ist übertragen (oder die Instanz gibt es nicht mehr). */
  forgetLegacy: (instanceId: string) => void;
  setCollapsed: (group: string, collapsed: boolean) => void;
  setGroupOrder: (order: string[]) => void;
}

export const useLookStore = create<LookState>()(
  persist(
    (set) => ({
      looks: {},
      icons: {},
      collapsed: [],
      groupOrder: [],
      forgetLegacy: (id) =>
        set((s) => {
          const { [id]: _look, ...looks } = s.looks;
          const { [id]: _icon, ...icons } = s.icons;
          return { looks, icons };
        }),
      setCollapsed: (group, collapsed) =>
        set((s) =>
          s.collapsed.includes(group) === collapsed
            ? s
            : { collapsed: collapsed ? [...s.collapsed, group] : s.collapsed.filter((g) => g !== group) },
        ),
      setGroupOrder: (groupOrder) => set({ groupOrder }),
    }),
    { name: "launcher-look", version: 1 },
  ),
);

/** Gewählte Landschaft; ohne Wahl (oder bei einer unbekannten, etwa aus einem Modpack) fest aus der ID abgeleitet. */
const resolve = (scene: InstanceScene | null | undefined, instanceId: string): Landscape =>
  landscapeOf(scene?.biome) ?? LANDSCAPES[hash(instanceId) % LANDSCAPES.length];

/** Landschaft einer Instanz, die man schon hat. */
export const landscapeFor = (instance: Pick<Instance, "id" | "scene">): Landscape => resolve(instance.scene, instance.id);

/** Was eine Wahl der Landschaft ins Instanzmodell schreibt. `seed` gehört zum gespeicherten Format früherer Versionen. */
export const sceneOf = (landscape: Landscape): InstanceScene => ({ biome: landscape, seed: 0 });
