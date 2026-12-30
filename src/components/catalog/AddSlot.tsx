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
import { useGame } from "@/store/game";
import { addContent } from "./addContent";
import { useAddState, type AddState } from "./addState";
import { versionFits } from "./fit";
import { lacksIris } from "./iris";
import { accepts, isIn, isLocked, useCatalog, type Target } from "./targets";

/** Knopf der Aktion; in der Projektansicht der eine starke. `percent` füllt ihn, während etwas lädt. */
function ActionButton({ project, icon, label, percent, strong, end, className, ...props }: {
  project: ProjectRef; icon: IconName; label: string; percent?: number; strong?: boolean; end?: ReactNode;
} & ComponentProps<"button">) {
  const { t } = useI18n();
  return (
    <button type="button" className={cn("btn", strong && "strong", className)} title={label} aria-label={t("discover.add.aria", { name: project.title, action: label })} {...props}>
      {percent !== undefined && <i style={{ width: `${percent}%` }} />}
      <Icon name={icon} size={18} />
      <span>{label}</span>
      {end}
    </button>
  );
}

/** Ein Eintrag mit leiser Angabe am Ende der Zeile. */
const withEnd = (text: string, end: string) => <span className="disc-entry"><span>{text}</span><span className="end">{end}</span></span>;

/** Ohne Ziel: die Instanzen, in die das Projekt passt. Welche das sind, sagen seine Versionen, geladen erst beim Öffnen. */
function AddToMenu({ project, source, strong }: { project: ProjectRef; source: Source; strong?: boolean }) {
  const { t } = useI18n();
  const { type } = useCatalog();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { data: instances = [] } = useInstances();
  const versions = useQuery({ ...catalogApi(source).versionsQuery(project.id), enabled: open });
  const fitting = instances.filter((instance) => accepts(instance, type) && versions.data?.some((version) => versionFits(version, instance, type)));
  const launching = useGame((state) => state.launching);
  const statuses = useQueries({ queries: fitting.map(({ id }) => instanceStatusQuery(id)) });
  const worlds = useQueries({ queries: fitting.map(({ id }) => ({ ...worldsQuery(id), enabled: open && type === "datapack" })) });

  const add = (instance: Instance, world?: World) => void addContent({ project, type, source, to: [{ instance, world }] });
  const entry = (instance: Instance, i: number): MenuEntry => {
    const { id, name } = instance, inside = worlds[i].data ?? [];
    const target: Target = { instance, live: !!launching[id] || !!statuses[i].data?.running, datapacks: [] };
    const disabled = (reason: string): MenuEntry => ({ id, text: withEnd(name, reason), disabled: true, onSelect: () => {} });
    if (isIn(target, type, source, project)) return disabled(t("discover.add.in"));
    if (isLocked(target, type)) return disabled(t("discover.add.running"));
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
  return (
    <Menu
      open={open} onOpenChange={setOpen}
      trigger={<ActionButton project={project} icon="plus" label={t("common.add")} strong={strong} end={<Icon name="down" size={18} />} />}
      items={[{ label: title }, ...fitting.map(entry), "-", { id: "new", text: t("discover.aim.new"), icon: "plus", onSelect: () => navigate(newInstanceUrl()) }]}
    />
  );
}

/** Legt eine Instanz aus dem Modpack an; ohne `versionId` mit der neuesten Version, die der Launcher kann. */
export function MakeButton({ project, source, versionId, label, strong }: { project: ProjectRef; source: Source; versionId?: string; label: string; strong?: boolean }) {
  const { t } = useI18n();
  const { run, busy, blocked } = useInstallPack({ pack: project, source });
  return (
    <ActionButton
      project={project} icon={busy ? "download" : "plus"} label={busy ? t("discover.add.busy") : label} percent={busy ? 0 : undefined} strong={strong}
      aria-disabled={blocked || undefined} onClick={() => !blocked && void run({ versionId })}
    />
  );
}

/** Die Aktion eines Projekts in dem Zustand, in dem es gerade ist. */
function Action({ project, source, state, strong }: { project: ProjectRef; source: Source; state: AddState; strong?: boolean }) {
  const { t } = useI18n();
  const { type, openProject } = useCatalog();
  const navigate = useNavigate();
  const look = { project, strong };
  switch (state.kind) {
    case "misfit":
      return null;
    case "in":
      return <span className="flag"><Icon name="check" size={18} /><span>{t("discover.add.in")}</span></span>;
    case "busy":
      return <ActionButton {...look} icon="download" label={t("discover.add.busy")} percent={state.percent} aria-disabled />;
    case "waiting":
      return <ActionButton {...look} icon="download" label={t("discover.add.waiting")} aria-disabled />;
    case "manual":
      return <ActionButton {...look} icon="download" label={t("discover.add.manual")} onClick={() => useTasksPanel.setState({ open: true })} />;
    case "make":
      // Technic-Packs kommen von fremden Servern: Die Warnung davor steht in der Projektansicht, dort ist der Knopf der starke.
      if (source === "technic" && !strong) return <ActionButton {...look} icon="right" label={t("discover.add.view")} onClick={() => openProject({ project_id: project.id, source })} />;
      return <MakeButton {...look} source={source} label={t("discover.add.make")} />;
    case "made":
      return <ActionButton {...look} icon="right" label={t("common.open")} onClick={() => navigate(instanceUrl(state.instance.id))} />;
    case "choose":
      return <AddToMenu {...look} source={source} />;
    case "add":
      return (
        <ActionButton
          {...look} icon={state.locked ? "lock" : "plus"} label={t(state.withIris ? "discover.add.withIris" : "common.add")} disabled={state.locked}
          onClick={() => void addContent({ project, type, source, to: state.to })}
        />
      );
  }
}

/** `fits`: die Ziele, in die das Projekt passt. */
export function AddSlot({ project, source, fits, strong }: { project: ProjectRef; source: Source; fits: Target[]; strong?: boolean }) {
  return <div className="offer-add"><Action project={project} source={source} state={useAddState(project, source, fits)} strong={strong} /></div>;
}
