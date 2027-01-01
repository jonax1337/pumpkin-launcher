import { useState, type ComponentProps, type ReactNode } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { loaderLine } from "@/components/common";
import { useTasksPanel } from "@/components/ManualDownloads";
import { instanceStatusQuery, useInstances } from "@/hooks/useInstances";
import { useInstallPack } from "@/hooks/usePackInstall";
import { worldsQuery } from "@/hooks/useWorlds";
import { useI18n } from "@/i18n";
import { Icon, Menu, type IconName, type MenuEntry } from "@/ui";
import { catalogApi } from "@/lib/catalogApi";
import type { ProjectRef, Source } from "@/lib/content-types";
import { instanceUrl, newInstanceUrl } from "@/lib/routes";
import type { Instance, World } from "@/lib/types";
import { cn } from "@/lib/utils";
import { addContent } from "./addContent";
import { useAddState, type AddState } from "./addState";
import { versionFits } from "./fit";
import { lacksIris } from "./iris";
import { accepts, isIn, isLocked, useCatalog, useLiveGame, type Target } from "./targets";

/** Was der Knopf in einem Zustand zeigt; ohne `run` bleibt er erreichbar, tut aber nichts. */
interface Look {
  icon: IconName;
  label: string;
  /** Füllt den Knopf, während etwas lädt. */
  percent?: number;
  /** Erledigt: steht still als Wort mit Haken da. */
  done?: boolean;
  /** Gesperrt, solange das Spiel läuft. */
  locked?: boolean;
  run?: () => void;
}

/** Knopf der Aktion; in der Projektansicht der eine starke. Er bleibt durch alle Zustände derselbe, damit der Fokus auf ihm bleibt. */
function ActionButton({ project, icon, label, percent, done, locked, run, strong, end, ...props }: Look & {
  project: ProjectRef; strong?: boolean; end?: ReactNode;
} & ComponentProps<"button">) {
  const { t } = useI18n();
  return (
    <button
      type="button" className={cn("btn", strong && !done && "strong", done && "done", locked && "locked")} title={label}
      aria-label={t("discover.add.aria", { name: project.title, action: label })} aria-disabled={!run || undefined} onClick={run} {...props}
    >
      {percent !== undefined && <i style={{ width: `${percent}%` }} />}
      <Icon name={icon} size={18} />
      <span>{label}</span>
      {end}
    </button>
  );
}

function useJobLook(state: AddState): Look | null {
  const { t } = useI18n();
  if (state.kind === "busy") return { icon: "download", label: t("discover.add.busy"), percent: state.percent };
  return state.kind === "waiting" ? { icon: "download", label: t("discover.add.waiting") } : null;
}

/** Ein Eintrag mit leiser Angabe am Ende der Zeile. */
const withEnd = (text: string, end: string) => <span className="disc-entry"><span>{text}</span><span className="end">{end}</span></span>;

/** Ohne Ziel: die Instanzen, in die das Projekt passt. Welche das sind, sagen seine Versionen, geladen erst beim Öffnen. */
function AddToMenu({ project, source, job, strong }: { project: ProjectRef; source: Source; job: Look | null; strong?: boolean }) {
  const { t } = useI18n();
  const { type } = useCatalog();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { data: instances = [] } = useInstances();
  const versions = useQuery({ ...catalogApi(source).versionsQuery(project.id), enabled: open });
  const fitting = instances.filter((instance) => accepts(instance, type) && versions.data?.some((version) => versionFits(version, instance, type)));
  const liveGame = useLiveGame();
  const statuses = useQueries({ queries: fitting.map(({ id }) => instanceStatusQuery(id)) });
  const worlds = useQueries({ queries: fitting.map(({ id }) => ({ ...worldsQuery(id), enabled: open && type === "datapack" })) });

  const add = (instance: Instance, world?: World) => void addContent({ project, type, source, to: [{ instance, world }] });
  const entry = (instance: Instance, i: number): MenuEntry => {
    const { id, name } = instance, inside = worlds[i].data ?? [];
    const target: Target = { instance, live: liveGame(id, statuses[i]), datapacks: [] };
    const disabled = (reason: string): MenuEntry => ({ id, text: withEnd(name, reason), disabled: true, onSelect: () => {} });
    if (isIn(target, type, source, project)) return disabled(t("discover.add.in"));
    if (isLocked(target, type)) return disabled(t(target.live === "installing" ? "components.game.installing" : "discover.add.running"));
    if (type !== "datapack") {
      const end = type === "shader" && lacksIris(instance) ? t("discover.add.withIrisShort") : type === "mod" ? loaderLine(instance) : instance.minecraftVersion;
      return { id, text: withEnd(name, end), onSelect: () => add(instance) };
    }
    if (!inside.length) return disabled(worlds[i].isPending ? "" : t("discover.reason.noWorld"));
    if (inside.length > 1) return { id, text: name, items: inside.map((world) => ({ id: world.id, text: world.name, onSelect: () => add(instance, world) })) };
    return { id, text: withEnd(name, inside[0].name), onSelect: () => add(instance, inside[0]) };
  };
  const title = versions.isPending ? t("components.content.checkingVersions")
    : versions.isError ? t("components.version.loadFailed")
      : t(fitting.length ? "discover.add.menu" : "discover.add.menuNone");
  // Läuft etwas, schließt das Menü für immer: Nur ausgeblendet ginge es danach von selbst wieder auf.
  if (open && job) setOpen(false);
  return (
    <Menu
      open={open} onOpenChange={(next) => setOpen(next && !job)}
      trigger={
        <ActionButton
          project={project} strong={strong} {...(job ?? { icon: "plus", label: t("common.add") })}
          end={!job && <Icon name="down" size={18} />} aria-disabled={!!job || undefined}
        />
      }
      items={[{ label: title }, ...fitting.map(entry), "-", { id: "new", text: t("discover.aim.new"), icon: "plus", onSelect: () => navigate(newInstanceUrl()) }]}
    />
  );
}

/** Legt eine Instanz aus dem Modpack an; ohne `versionId` mit der neuesten Version, die der Launcher kann. */
function useMake(project: ProjectRef, source: Source, label: string, versionId?: string): Look {
  const { t } = useI18n();
  const { run, busy, blocked } = useInstallPack({ pack: project, source });
  return {
    icon: busy ? "download" : "plus", label: busy ? t("discover.add.busy") : label, percent: busy ? 0 : undefined,
    run: blocked ? undefined : () => void run({ versionId }),
  };
}

export function MakeButton({ project, source, versionId, label, strong }: { project: ProjectRef; source: Source; versionId?: string; label: string; strong?: boolean }) {
  return <ActionButton project={project} strong={strong} {...useMake(project, source, label, versionId)} />;
}

interface ActionProps { project: ProjectRef; source: Source; state: AddState; strong?: boolean }

/** Modpack: Anlegen, Fortschritt und „Öffnen“ in demselben Knopf. */
function PackAction({ project, source, state, strong }: ActionProps) {
  const { t } = useI18n();
  const { openProject } = useCatalog();
  const navigate = useNavigate();
  const make = useMake(project, source, t("discover.add.make"));
  const job = useJobLook(state);
  // Technic-Packs kommen von fremden Servern: Die Warnung davor steht in der Projektansicht, dort ist der Knopf der starke.
  const look: Look = job ?? (state.kind === "made"
    ? { icon: "right", label: t("common.open"), run: () => void navigate(instanceUrl(state.instance.id)) }
    : source === "technic" && !strong ? { icon: "right", label: t("discover.add.view"), run: () => openProject({ project_id: project.id, source }) }
      : make);
  return <ActionButton project={project} strong={strong} {...look} />;
}

/** Inhalt für feststehende Ziele: Hinzufügen, Fortschritt und „Schon drin“ in demselben Knopf. */
function TargetAction({ project, source, state, strong }: ActionProps) {
  const { t } = useI18n();
  const { type } = useCatalog();
  const job = useJobLook(state);
  let look = job;
  if (state.kind === "in") look = { icon: "check", label: t("discover.add.in"), done: true };
  else if (state.kind === "manual") look = { icon: "download", label: t("discover.add.manual"), run: () => useTasksPanel.setState({ open: true }) };
  else if (state.kind === "add") {
    look = {
      icon: state.locked ? "lock" : "plus", label: t(state.withIris ? "discover.add.withIris" : "common.add"), locked: state.locked,
      run: state.locked ? undefined : () => void addContent({ project, type, source, to: state.to }),
    };
  }
  return look && <ActionButton project={project} strong={strong} {...look} />;
}

/** Die Aktion eines Projekts in dem Zustand, in dem es gerade ist. */
function Action({ project, source, state, strong }: ActionProps) {
  const { type, targets } = useCatalog();
  const job = useJobLook(state);
  if (state.kind === "misfit") return null;
  const props = { project, source, state, strong };
  if (type === "modpack") return <PackAction {...props} />;
  // Von Hand zu laden führt in die Aufgaben, nicht in das Menü.
  if (!targets.length && state.kind !== "manual") return <AddToMenu project={project} source={source} job={job} strong={strong} />;
  return <TargetAction {...props} />;
}

/** `fits`: die Ziele, in die das Projekt passt. */
export function AddSlot({ project, source, fits, strong }: { project: ProjectRef; source: Source; fits: Target[]; strong?: boolean }) {
  return <div className="offer-add"><Action project={project} source={source} state={useAddState(project, source, fits)} strong={strong} /></div>;
}
