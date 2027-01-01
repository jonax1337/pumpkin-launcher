import { create } from "zustand";
import { toast } from "sonner";
import { t } from "@/i18n";
import { loaderLine } from "@/components/common";
import { openManualDownloads } from "@/components/ManualDownloads";
import { enqueueContent } from "@/hooks/contentQueue";
import { worldKeys } from "@/hooks/queryKeys";
import { startContentInstall, withTarget, type ContentRun } from "@/hooks/useContent";
import { instanceSaved } from "@/hooks/useInstances";
import { api } from "@/lib/api";
import { catalogApi } from "@/lib/catalogApi";
import type { CatalogType, ContentVersion, ProjectRef, Source } from "@/lib/content-types";
import { errorMessage } from "@/lib/errors";
import { pickVersion, projectOf } from "@/lib/mods";
import { queryClient } from "@/lib/queryClient";
import { toastError } from "@/lib/toast";
import { LOADER_LABELS, type Instance, type Mod, type World } from "@/lib/types";
import { toastUndo } from "@/ui";
import { useContentQueue } from "@/store/contentQueue";
import { undoAdd } from "./catalogModel";
import { fitFilter } from "./fit";
import { IRIS_PROJECT_ID, irisOf, irisSupported, lacksIris } from "./iris";
import { listed } from "./labels";

/** Wohin: in die Instanz, Datenpakete in `world` darin. */
interface Destination { instance: Instance; world?: World | null }

interface AddRequest {
  project: ProjectRef;
  type: CatalogType;
  source: Source;
  to: Destination[];
  /** Diese Version statt der automatisch gewählten. */
  versionId?: string;
}

/**
 * Projekte, deren Version gerade gesucht wird oder deren Lauf noch nicht zu Ende ist, je Anlass einmal. Überbrückt die Augenblicke,
 * in denen ein Auftrag weder wartet noch läuft: Sonst stünde dort kurz wieder „Hinzufügen“.
 */
export const useResolving = create<{ ids: string[] }>(() => ({ ids: [] }));

/** Führt `id` in `useResolving`, bis die zurückgegebene Funktion gerufen wird. */
export function holdProject(id: string): () => void {
  useResolving.setState(({ ids }) => ({ ids: [...ids, id] }));
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    useResolving.setState(({ ids }) => {
      const own = ids.indexOf(id);
      return { ids: ids.filter((_, at) => at !== own) };
    });
  };
}

/** Unter welchem Namen ein Modpack gerade angelegt wird, je Projekt: Die Instanz dazu gibt es erst am Ende. */
export const usePackNames = create<Record<string, string>>(() => ({}));

/** Projekte, deren Version `addContent` gerade sucht: Ein zweiter Klick tut dann nichts. */
const searching = new Set<string>();

/** Was ein Lauf an einer Instanz geändert hat. */
interface Added {
  where: string;
  /** Namen der Mods, die dazukamen, und derer, die nur eingeschaltet wurden. */
  brought: string[];
  woken: string[];
  /** Warum ein Shader hier trotzdem nichts bewirkt. */
  warning?: string;
  /** Fehlt, wenn das Spiel läuft: Dann lässt die Instanz keine Änderung zu. */
  undo?: () => Promise<unknown>;
}

/** Bis zu so viele mitgebrachte Mods und Ziele nennt die Meldung beim Namen, darüber die Zahl. */
const NAMED = 2;

/** Die Version aus `versionId` oder, ohne, die passende zur Instanz; `undefined`, wenn es keine gibt. */
async function resolveVersion({ project, type, source, versionId }: AddRequest, instance: Instance): Promise<ContentVersion | undefined> {
  const { versionsQuery } = catalogApi(source);
  if (!versionId) return pickVersion(await queryClient.fetchQuery(versionsQuery(project.id, fitFilter(instance, type)))) ?? undefined;
  return (await queryClient.fetchQuery(versionsQuery(project.id))).find((version) => version.id === versionId);
}

/** CurseForge: Die Autoren erlauben den Download nur über die Webseite. Nicht umgehen, sondern beim Laden von Hand helfen. */
async function offerManualDownload({ project, source }: AddRequest, instance: Instance, version: ContentVersion) {
  const page = await queryClient.fetchQuery(catalogApi(source).projectQuery(project.id)).then((p) => p.web_url).catch(() => null);
  openManualDownloads({
    instanceId: instance.id,
    instanceName: instance.name,
    items: [{
      projectId: Number(project.id),
      fileId: Number(version.id),
      name: project.title,
      fileName: version.files[0]?.filename ?? project.title,
      url: page ?? `https://www.curseforge.com/minecraft/search?search=${encodeURIComponent(project.title)}`,
    }],
  });
}

/** Reiht den Lauf ein; `null`, wenn er scheitert oder jemand ihn vorher aus der Warteschlange nimmt. */
export function runQueued(target: string, label: string, run: ContentRun): Promise<Instance | null> {
  return new Promise((done) => {
    const release = holdProject(target);
    const resolve = (result: Instance | null) => {
      release();
      done(result);
    };
    let started = false;
    const start = async () => {
      started = true;
      stop();
      await startContentInstall(run, resolve);
      resolve(null);
    };
    enqueueContent({ target, label, instanceIds: run.instanceIds, start });
    const stop = useContentQueue.subscribe(({ jobs }) => {
      // Auch wer an die Reihe kommt, verlässt die Warteschlange; er startet noch im selben Durchgang.
      if (!jobs.some((job) => job.start === start)) queueMicrotask(() => !started && (stop(), resolve(null)));
    });
  });
}

/** Ein Eintrag von Modrinth heißt wie seine Version, oft samt Loader und Spielversion. Lesbar ist der Titel des Projekts; ohne ihn bleibt es dabei. */
async function titlesOf(mods: Mod[]): Promise<string[]> {
  const ids = mods.flatMap((mod) => projectOf(mod) ?? []);
  const projects = ids.length ? await api.modrinthProjects(ids).catch(() => []) : [];
  return mods.map((mod) => projects.find(({ id }) => id === projectOf(mod))?.title ?? mod.name);
}

async function undoInstance(id: string, before: Mod[], after: Mod[], woken: string[]) {
  const current = await api.getInstance(id);
  await instanceSaved(queryClient, await api.updateInstance({ ...current, mods: undoAdd(current.mods, before, after, woken) }));
}

/** Iris bringt ein Shader gleich mit, damit er wirkt: installiert, wenn sie fehlt, sonst eingeschaltet. Ohne passende Version kommt er allein. */
async function withIris(instance: Instance, operationId: string): Promise<Instance> {
  const iris = irisOf(instance);
  if (iris) return api.updateInstance({ ...instance, mods: instance.mods.map((mod) => (mod === iris ? { ...mod, enabled: true } : mod)) });
  const { versionsQuery, installMod } = catalogApi("modrinth");
  const version = pickVersion(await queryClient.fetchQuery(versionsQuery(IRIS_PROJECT_ID, fitFilter(instance, "mod"))));
  return version ? installMod({ instanceId: instance.id, projectId: IRIS_PROJECT_ID, versionId: version.id }, operationId) : instance;
}

function shaderWarning(instance: Instance): string | undefined {
  if (!irisSupported(instance)) return t("components.content.irisUnsupported", { loader: LOADER_LABELS[instance.loader] });
  return lacksIris(instance) ? t("components.content.notForMc", { name: "Iris", version: instance.minecraftVersion }) : undefined;
}

async function addToInstance({ project, type, source }: AddRequest, { id, name }: Instance, versionId: string): Promise<Added | null> {
  let before: Instance | undefined;
  const label = t("components.content.installTaskIn", { name: project.title, target: name });
  const run = withTarget(project.id, async (operationId) => {
    // Erst jetzt lesen: Vorgänge davor in der Warteschlange haben die Instanz vielleicht geändert.
    before = await api.getInstance(id);
    if (type === "shader" && lacksIris(before)) await withIris(before, operationId);
    return catalogApi(source).installMod({ instanceId: id, projectId: project.id, versionId }, operationId);
  }, label, { doneLabel: t("components.content.installTaskDone", { name: project.title }), instanceIds: [id] });
  const after = await runQueued(project.id, label, run);
  if (!after || !before) return null;
  const { mods: earlier } = before;
  const old = new Map(earlier.map((mod) => [mod.id, mod]));
  const fresh = after.mods.filter((mod) => !old.has(mod.id));
  const woken = after.mods.filter((mod) => mod.enabled && old.get(mod.id)?.enabled === false);
  const brought = fresh.filter((mod) => mod.requiredBy.length > 0 || (type === "shader" && mod.kind === "mod"));
  const [broughtTitles, wokenTitles, { running }] = await Promise.all([titlesOf(brought), titlesOf(woken), api.instanceStatus(id)]);
  return {
    where: name,
    brought: broughtTitles,
    woken: wokenTitles,
    warning: type === "shader" ? shaderWarning(after) : undefined,
    undo: running ? undefined : () => undoInstance(id, earlier, after.mods, woken.map((mod) => mod.id)),
  };
}

/** Der Lauf gibt die Instanz unverändert zurück, damit Fortschritt und Aufgaben wie bei Mods laufen. */
async function addToWorld({ project }: AddRequest, instance: Instance, world: World, versionId: string): Promise<Added | null> {
  let addedIds: string[] = [];
  const refresh = () => queryClient.invalidateQueries({ queryKey: worldKeys.datapacks(instance.id, world.id) });
  const label = t("components.content.installTaskIn", { name: project.title, target: t("components.content.destinationWorld", { world: world.name, instance: instance.name }) });
  const run = withTarget(project.id, async (operationId) => {
    const before = await api.datapackList(instance.id, world.id);
    await api.datapackInstall(instance.id, world.id, versionId, operationId);
    addedIds = (await api.datapackList(instance.id, world.id)).filter((pack) => !before.some(({ id }) => id === pack.id)).map(({ id }) => id);
    await refresh();
    return instance;
  }, label, { doneLabel: t("components.content.installTaskDone", { name: project.title }), instanceIds: [instance.id] });
  if (!(await runQueued(project.id, label, run))) return null;
  return {
    where: world.name, brought: [], woken: [],
    undo: async () => {
      for (const id of addedIds) await api.datapackRemove(instance.id, world.id, id);
      await refresh();
    },
  };
}

const unique = (names: string[]) => [...new Set(names)];

/** Eine Meldung für alle Ziele, mit einem Rückgängig für alles, wo es geht. */
function announce({ project }: AddRequest, added: Added[]) {
  const brought = unique(added.flatMap((one) => one.brought)), woken = unique(added.flatMap((one) => one.woken)), where = added.map((one) => one.where);
  const parts = {
    what: brought.length <= NAMED ? listed([project.title, ...brought]) : t("discover.addedWithMods", { name: project.title, n: brought.length }),
    where: where.length <= NAMED ? listed(where) : t("discover.instanceCount", { n: where.length }),
  };
  const undoAll = async () => {
    for (const one of added) await one.undo?.();
  };
  const text = woken.length ? t("discover.addedWoken", { ...parts, woken: listed(woken) }) : t("discover.added", parts);
  const description = added.find((one) => one.warning)?.warning;
  if (added.every((one) => one.undo)) toastUndo(text, () => void undoAll().catch(toastError), description);
  else toast(text, { description });
}

/** Welches Ziel nichts bekommt und was es ist; bei Mods entscheidet auch der Loader. */
function misfitMessage({ project, type }: AddRequest, instance: Instance): string {
  const line = type === "mod" ? loaderLine(instance) : `Minecraft ${instance.minecraftVersion}`;
  return t("discover.add.misfit", { name: project.title, instance: instance.name, line });
}

/** Sucht je Ziel die Version. Was es nicht gibt oder nur von Hand zu laden ist, meldet es gleich selbst. */
async function resolveAll(request: AddRequest) {
  const { source, to } = request;
  const found = await Promise.all(to.map(async (target) => ({ ...target, version: await resolveVersion(request, target.instance) })));
  const ready: (Destination & { versionId: string })[] = [];
  for (const { version, ...target } of found) {
    if (!version) toast.error(misfitMessage(request, target.instance));
    else if (catalogApi(source).isProvider && !version.files[0]?.url) await offerManualDownload(request, target.instance, version);
    else ready.push({ ...target, versionId: version.id });
  }
  return ready;
}

/**
 * Fügt ein Projekt mit seinen Abhängigkeiten in alle Ziele ein: Version wählen, einreihen, melden. Ein zweiter Klick, während die
 * Version gesucht wird, tut nichts.
 */
export async function addContent(request: AddRequest) {
  const { id, title } = request.project;
  if (searching.has(id)) return;
  searching.add(id);
  const release = holdProject(id);
  let ready: Awaited<ReturnType<typeof resolveAll>>;
  try {
    ready = await resolveAll(request);
  } catch (error) {
    toast.error(t("components.content.loadFailed", { name: title }), { description: errorMessage(error) });
    return;
  } finally {
    searching.delete(id);
    // runQueued hält das Projekt ab hier selbst; dazwischen zeichnet nichts.
    release();
  }
  const results = await Promise.all(ready.map(({ instance, world, versionId }) =>
    world ? addToWorld(request, instance, world, versionId) : addToInstance(request, instance, versionId)));
  const added = results.filter((one) => one !== null);
  if (added.length) announce(request, added);
}

/** Setzt einen vorhandenen Modrinth-Inhalt auf eine andere Version. */
export async function switchVersion(instance: Instance, mod: Mod, project: ProjectRef, version: ContentVersion) {
  let before: Mod[] = [];
  const label = t("discover.switchTask", { name: project.title, target: instance.name, version: version.version_number });
  const run = withTarget(project.id, async (operationId) => {
    before = (await api.getInstance(instance.id)).mods;
    return api.modrinthSwitchVersion(instance.id, mod.id, version.id, operationId);
  }, label, { instanceIds: [instance.id] });
  const after = await runQueued(project.id, label, run);
  if (!after) return;
  toastUndo(t("discover.switched", { name: project.title, version: version.version_number }), () => void undoInstance(instance.id, before, after.mods, []).catch(toastError));
}

export const addIris = (instances: Instance[]) =>
  addContent({ project: { id: IRIS_PROJECT_ID, title: "Iris" }, type: "mod", source: "modrinth", to: instances.map((instance) => ({ instance })) });

export async function enableIris({ id }: Instance) {
  try {
    const current = await api.getInstance(id);
    const iris = irisOf(current)?.id;
    await instanceSaved(queryClient, await api.updateInstance({ ...current, mods: current.mods.map((mod) => (mod.id === iris ? { ...mod, enabled: true } : mod)) }));
  } catch (error) {
    toastError(error as Error);
  }
}
