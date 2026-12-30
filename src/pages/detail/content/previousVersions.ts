import { create } from "zustand";
import type { Mod } from "@/lib/types";

/** Version je Inhalt vor dem letzten Update oder Wechsel, solange die App läuft: Der Versionsdialog bietet sie zuerst an. */
export const usePreviousVersions = create<Record<string, string>>(() => ({}));

export const previousKey = (instanceId: string, modId: string) => `${instanceId}:${modId}`;

const versionId = ({ source }: Mod) => (source.type === "modrinth" ? source.versionId : null);

/** Merkt sich, was `after` gegenüber `before` auf eine andere Version setzt. */
export function rememberVersions(instanceId: string, before: Mod[], after: Mod[]) {
  const now = new Map(after.map((mod) => [mod.id, versionId(mod)]));
  const left = before.flatMap((mod) => {
    const old = versionId(mod);
    return old && now.get(mod.id) && now.get(mod.id) !== old ? [[previousKey(instanceId, mod.id), old] as const] : [];
  });
  usePreviousVersions.setState(Object.fromEntries(left));
}
