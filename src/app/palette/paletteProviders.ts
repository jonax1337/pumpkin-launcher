import { loaderLine } from "@/components/common";
import type { Phase } from "@/components/play/phase";
import { t, type TKey } from "@/i18n";
import { settingsUrl, type InstanceTab } from "@/lib/routes";
import type { Instance, QuickPlay, Server, World } from "@/lib/types";
import { SECTIONS } from "@/pages/settings/areas";
import { SETTINGS } from "@/pages/settings/entries";
import { landscapeFor } from "@/store/look";
import { TABS } from "../mainTabs";
import type { PaletteItem } from "./paletteModel";

/** Suchbegriffe: die Wörter eines Eintrags `palette.kw.*`. */
const words = (key: TKey) => t(key).split(/\s+/);

type Go = (to: string) => void;

// ---------- Instanzen, Welten, Server ----------

export interface InstanceActions {
  phaseOf: (instanceId: string) => Phase;
  /** Warum die Instanz gerade nicht starten kann, wenn ein anderer Vorgang an ihr arbeitet. */
  blockerOf: (instanceId: string) => string | null;
  open: (instance: Instance, tab?: InstanceTab) => void;
  /** Dieselbe Funktion wie der Spielen-Knopf (`usePlay`); mit `quickPlay` direkt in Welt oder Server. */
  play: (instance: Instance, quickPlay: QuickPlay | null) => void;
  /** Beenden mit Rückfrage (`askStop`). */
  stop: (instance: Instance) => void;
}

/** Phasen, in denen nicht gestartet werden kann; der Grund steht dann in der zweiten Zeile. „Lädt“ gehört nicht dazu: `usePlay` wartet den Status ab. */
const PLAY_BLOCKED_BY: Partial<Record<Phase, TKey>> = {
  preparing: "components.game.installing",
  starting: "components.game.starting",
};

function blockReason(instance: Instance, actions: InstanceActions): string | null {
  const phase = actions.phaseOf(instance.id);
  const key = PLAY_BLOCKED_BY[phase];
  if (key) return t(key);
  // Ein laufendes Spiel lässt sich immer beenden.
  return phase === "running" ? null : actions.blockerOf(instance.id);
}

export function instanceItem(instance: Instance, actions: InstanceActions): PaletteItem {
  const phase = actions.phaseOf(instance.id);
  const running = phase === "running";
  const blockedBy = blockReason(instance, actions);
  const start = running
    ? { verb: t("palette.verb.stop"), run: () => actions.stop(instance) }
    : { verb: t("common.play"), run: () => actions.play(instance, null) };
  return {
    id: `play:${instance.id}`,
    group: "instances",
    name: instance.name,
    detail: blockedBy ?? loaderLine(instance),
    keywords: [instance.group ?? "", ...words(running ? "palette.kw.stop" : "palette.kw.play")],
    art: { landscape: landscapeFor(instance) },
    played: !!instance.lastPlayedAt,
    first: blockedBy ? undefined : start,
    second: { verb: t("home.manage"), run: () => actions.open(instance) },
  };
}

/** Warum gerade nicht in eine Welt oder auf einen Server gestartet werden kann; dort hilft auch Beenden nicht. */
function targetBlocked(instance: Instance, actions: InstanceActions) {
  return actions.phaseOf(instance.id) === "running" ? t("components.game.running") : blockReason(instance, actions);
}

/** Zweite Zeile eines Servers, bei Bedarf mit der Instanz dahinter. */
export const serverLine = (status: string, place: string | undefined) => (place ? t("palette.serverIn", { status, name: place }) : status);

/** Das zuletzt gespielte Ziel findet man auch über „weiterspielen“. */
function resumeWords(instance: Instance, target: QuickPlay) {
  const last = instance.lastQuickPlay;
  const isLast =
    last?.type === "world" ? target.type === "world" && target.id === last.id : target.type === "server" && target.address === last?.address;
  return isLast ? words("palette.kw.resume") : [];
}

/** `startsIntoWorlds`: false, wenn die Minecraft-Version nicht direkt in eine Welt starten kann. */
export function worldItem(instance: Instance, world: World, startsIntoWorlds: boolean, actions: InstanceActions): PaletteItem {
  const target: QuickPlay = { type: "world", id: world.id };
  const blocked =
    targetBlocked(instance, actions) ??
    (startsIntoWorlds ? undefined : t("detail.worlds.quickPlayUnsupported", { version: instance.minecraftVersion }));
  return {
    id: `world:${instance.id}:${world.id}`,
    group: "worlds",
    name: world.name,
    detail: blocked ?? t("palette.worldIn", { name: instance.name }),
    keywords: [world.id, instance.name, ...resumeWords(instance, target)],
    art: { landscape: landscapeFor(instance) },
    first: blocked ? undefined : { verb: t("common.play"), run: () => actions.play(instance, target) },
    second: { verb: t("palette.verb.showWorlds"), run: () => actions.open(instance, "worlds") },
  };
}

/** `shared`: Mehrere Instanzen haben diese Adresse; dann nennt die zweite Zeile die Instanz. */
export function serverItem(instance: Instance, server: Server, shared: boolean, actions: InstanceActions): PaletteItem {
  const target: QuickPlay = { type: "server", address: server.address };
  const blocked = targetBlocked(instance, actions);
  const place = shared ? instance.name : undefined;
  return {
    id: `server:${instance.id}:${server.address}`,
    group: "worlds",
    name: server.name,
    detail: blocked ?? serverLine(server.address, place),
    keywords: [server.address, instance.name, ...resumeWords(instance, target)],
    art: { icon: "server" },
    server: blocked ? undefined : { instanceId: instance.id, address: server.address, place },
    first: blocked ? undefined : { verb: t("palette.verb.join"), run: () => actions.play(instance, target) },
    second: { verb: t("palette.verb.showServers"), run: () => actions.open(instance, "worlds") },
  };
}

// ---------- Bereiche und Einstellungen ----------

/** Die Bereiche der Titelleiste, Neuigkeiten, die Einstellungen und jeder Abschnitt darin. */
export function areaItems(go: Go): PaletteItem[] {
  const area = (to: string, name: string, icon: (typeof TABS)[number]["icon"], extra?: Partial<PaletteItem>): PaletteItem => ({
    id: `nav:${to}`,
    group: "areas",
    name,
    art: { icon },
    first: { verb: t("common.open"), run: () => go(to) },
    ...extra,
  });
  return [
    ...TABS.map((tab) => area(tab.to, t(tab.key), tab.icon)),
    area("/announcements", t("ui.nav.announcements"), "news"),
    area(settingsUrl(), t("common.settings"), "settings"),
    ...SECTIONS.map((section) =>
      area(settingsUrl(section.id), t(section.label), section.icon, {
        id: `nav:settings:${section.id}`,
        detail: t("common.settings"),
      }),
    ),
  ];
}

/** Die einzelnen Einstellungen aus demselben Verzeichnis, das auch die Einstellungsseite zeigt. */
export function settingItems(go: Go): PaletteItem[] {
  const areaName = new Map(SECTIONS.map((section) => [section.id, t(section.label)]));
  return SETTINGS.map((entry): PaletteItem => ({
    id: `setting:${entry.label}`,
    group: "settings",
    name: t(entry.label),
    detail: areaName.get(entry.section),
    keywords: [entry.group ? t(entry.group) : "", ...words(entry.words)],
    art: { icon: "settings" },
    first: { verb: t("palette.verb.show"), run: () => go(settingsUrl(entry.section, entry.label)) },
  }));
}
