import { usePackSelection } from "@/hooks/usePackSelection";
import { activate, activePacks, deactivate, moveTo, packId } from "@/lib/packs";
import type { Instance, Mod } from "@/lib/types";

/**
 * Welche Ressourcenpakete und welcher Shader im Spiel gewählt sind (`options.txt`, Iris). `busy` ist der Sperrgrund (Spiel läuft,
 * Vorgang läuft): Endet er, liest die Auswahl neu.
 */
export function usePackControls(instance: Instance, busy: string | null) {
  const { selection, failed, setResourcePacks, setShaderPack } = usePackSelection(instance.id, busy);
  const packs = instance.mods.filter((m) => m.kind === "resourcepack");
  const tracked = new Set(packs.map(packId));
  const chosen = selection?.resourcePacks ?? [];

  return {
    /** Die Auswahl ist gelesen; sonst lässt sie sich nur im Spiel ändern. */
    available: !!selection,
    failed,
    /** Noch wird gelesen. */
    pending: !selection && !failed,
    isActive: (mod: Mod) => chosen.includes(packId(mod)),
    /** Das Spiel hat das Paket als nicht zur Version passend gemeldet. */
    isIncompatible: (mod: Mod) => selection?.incompatible.includes(packId(mod)) ?? false,
    setActive: (mods: Mod[], active: boolean) =>
      setResourcePacks(mods.map(packId).reduce(active ? activate : deactivate, chosen)),
    /** Gewählte zuerst, das wichtigste oben. */
    active: activePacks(chosen, packs),
    /** Setzt ein gewähltes Paket auf den Platz `place` (0 = oberstes). */
    movePack: (mod: Mod, place: number) => {
      const next = moveTo(chosen, packId(mod), place, (id) => tracked.has(id));
      if (next !== chosen) setResourcePacks(next);
    },
    shaderFile: selection?.shaderPack ?? null,
    setShaderFile: setShaderPack,
  };
}

