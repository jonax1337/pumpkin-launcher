import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { addIris } from "@/components/catalog/addContent";
import { irisOf } from "@/components/catalog/iris";
import { useCurrentUpdates } from "@/hooks/useContent";
import { useContentAnalysis } from "@/hooks/useContentAnalysis";
import { useOnline } from "@/hooks/useOnline";
import { useStableFn } from "@/hooks/useStableFn";
import type { MenuEntry } from "@/ui";
import { api } from "@/lib/api";
import type { ModUpdate } from "@/lib/content-types";
import { revealLocalPath } from "@/lib/links";
import { progressShare } from "@/lib/progress";
import { discoverUrl } from "@/lib/routes";
import { toastError } from "@/lib/toast";
import type { Instance, Mod } from "@/lib/types";
import { useContentState } from "@/store/contentState";
import { useInstanceBusyReason } from "../guards";
import { contentMenuEntries } from "./contentMenu";
import { focusAfterRemoving } from "./focus";
import type { Warn } from "./types";
import { useContentActions } from "./useContentActions";
import { useContentNames } from "./useContentNames";
import { usePackControls } from "./usePackControls";
import { useRemoval } from "./useRemoval";
import { useWarnings, type Finding } from "./useWarnings";
import { warnAction } from "./warnAction";

const NO_UPDATES = new Map<string, ModUpdate>();

/** Pfad der Datei im Spielordner: der Ordner der Art, darin der Dateiname. */
const FOLDER_OF = { mod: "mods", resourcepack: "resourcepacks", shader: "shaderpacks" } as const;

/** Die Datei eines Inhalts im Dateimanager zeigen; ist er ausgeschaltet, liegt sie nicht dort, dann der Ordner. */
async function revealContent(instanceId: string, mod: Mod) {
  const game = await api.instanceDir(instanceId);
  const separator = game.includes("\\") ? "\\" : "/";
  const folder = [game, FOLDER_OF[mod.kind]].join(separator);
  revealLocalPath(mod.enabled ? [folder, mod.fileName].join(separator) : folder);
}

/** Seite des Inhalts in Entdecken, für diese Instanz. */
function discoverPage(instance: Instance, { kind, source }: Mod) {
  const target = { tab: kind, instance: instance.id };
  switch (source.type) {
    case "modrinth":
      return discoverUrl({ ...target, project: source.projectId });
    case "curseforge":
      return discoverUrl({ ...target, project: String(source.projectId), projectSource: "curseforge" });
    default:
      return discoverUrl(target);
  }
}

/** Versionsdialog: für welchen Inhalt, und ob die jetzige Version das Problem ist. */
export type VersionRequest = { mod: Mod; broken: boolean };

/**
 * Alles, was Listen und Aussehen über die Inhalte einer Instanz wissen und mit ihnen tun können. Die Handlungen haben eine feste
 * Identität und sehen beim Aufruf den aktuellen Stand: Zeilen rendern nur bei geänderten Daten neu (siehe `ContentRow`).
 */
export function useInstanceContent(instance: Instance, identifyFile: (mod: Mod) => void) {
  const navigate = useNavigate();
  const online = useOnline();
  const { active, target, progress } = useContentState();
  const busy = useInstanceBusyReason(instance.id);
  const locked = busy !== null;
  const { titleOf, iconOf, descriptionOf, loaded } = useContentNames(instance.mods);
  const checked = useCurrentUpdates(instance, online && instance.mods.length > 0);
  // Ohne Netz ließe sich keines davon laden.
  const updateFor = online ? checked : NO_UPDATES;
  const analysis = useContentAnalysis(instance).data;
  const { findingsOf, shader } = useWarnings(instance, analysis?.issues ?? []);
  const packs = usePackControls(instance, busy);
  const actions = useContentActions(instance, titleOf);
  const [versionRequest, setVersionRequest] = useState<VersionRequest | null>(null);
  const sizes = useMemo(() => new Map(analysis?.files.map((f) => [f.modId, f.sizeBytes])), [analysis]);

  const runUpdates = useStableFn(actions.runUpdates);
  const togglePin = useStableFn((mod: Mod) => actions.setPinned(mod, !mod.pinned));
  const remove = useStableFn(useRemoval(instance, titleOf));
  const identify = useStableFn(identifyFile);

  const setOn = useStableFn(async (mods: Mod[], on: boolean) => {
    const [inGame, files] = [mods.filter((m) => m.kind === "resourcepack"), mods.filter((m) => m.kind !== "resourcepack")];
    // Nacheinander: Das Backend lehnt eine zweite Änderung ab, solange die erste läuft. Fehler meldet die Mutation selbst.
    if (files.length && !(await actions.setEnabled(files, on).then(() => true, () => false))) return;
    if (inGame.length) packs.setActive(inGame, on);
  });

  /** Shader im Spiel wählen, `null` = ohne; ein ausgeschalteter kommt dafür zurück in den Ordner. */
  const chooseShader = useStableFn(async (mod: Mod | null) => {
    if (mod && !mod.enabled) await setOn([mod], true);
    packs.setShaderFile(mod?.fileName ?? null);
  });

  /** Iris hinzufügen oder, wenn sie nur aus ist, einschalten. */
  const bringIris = useStableFn(() => {
    const iris = irisOf(instance);
    void (iris ? setOn([iris], true) : addIris([instance]));
  });

  const warnOf = (finding: Finding, mod: Mod): Warn => ({
    text: finding.text,
    detail: finding.detail,
    ...warnAction(finding, mod, {
      findMod: (name) => void navigate(discoverUrl({ tab: "mod", instance: instance.id, query: name })),
      bringIris,
      switchOff: () => void setOn([mod], false),
      pickVersion: () => setVersionRequest({ mod, broken: true }),
    }),
  });

  return {
    instance,
    titleOf,
    iconOf,
    descriptionOf,
    /** Ändert sich mit den geladenen Titeln. */
    titles: loaded,
    sizeOf: (mod: Mod) => sizes.get(mod.id),
    warnsOf: (mod: Mod) => findingsOf(mod).map((finding) => warnOf(finding, mod)),
    /** Was Shadern hier im Weg steht. */
    shaderProblem: shader,
    updateFor,
    /** Das Spiel startet oder läuft, oder ein Vorgang arbeitet an der Instanz: Sie lässt keine Änderung zu. */
    locked,
    /** Es läuft ein Vorgang; ein zweiter kann nicht starten. */
    jobRunning: !!active,
    isUpdating: (mod: Mod) => !!active && (target === mod.id || (target === "updates" && updateFor.has(mod.id))),
    /** Fortschritt des Updates in Prozent, ohne Wert unbekannt. */
    updatePercent: percentOf(progressShare(progress)),
    packs,
    isOn: (mod: Mod) => (mod.kind === "resourcepack" ? packs.isActive(mod) : mod.enabled),
    /** Ressourcenpakete lassen sich erst schalten, wenn die Auswahl des Spiels gelesen ist. */
    canSwitch: (mod: Mod) => !locked && (mod.kind !== "resourcepack" || (packs.available && mod.enabled)),
    setOn,
    chooseShader,
    bringIris,
    runUpdates,
    remove,
    versionRequest,
    closeVersions: () => setVersionRequest(null),
    switchVersion: actions.switchVersion,
    menuFor: (mod: Mod): MenuEntry[] =>
      contentMenuEntries(mod, {
        update: updateFor.get(mod.id),
        locked,
        jobRunning: !!active,
        onUpdate: () => runUpdates([mod.id]),
        onPickVersion: () => setVersionRequest({ mod, broken: false }),
        onTogglePin: () => togglePin(mod),
        onReveal: api.capabilities.revealPath ? () => void revealContent(instance.id, mod).catch(toastError) : undefined,
        onDiscover: () => void navigate(discoverPage(instance, mod)),
        onIdentify: () => identify(mod),
        onRemove: () => {
          remove([mod.id]);
          focusAfterRemoving(mod.id);
        },
      }),
  };
}

const percentOf = (share: number | null) => (share === null ? undefined : Math.round(share * 100));

export type ContentModel = ReturnType<typeof useInstanceContent>;
