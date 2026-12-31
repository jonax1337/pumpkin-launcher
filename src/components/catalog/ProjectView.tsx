import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Description } from "@/components/Description";
import { ErrorBox } from "@/components/ErrorBox";
import { useInstances } from "@/hooks/useInstances";
import { useI18n } from "@/i18n";
import { Button, Flag, Icon, IconButton, Skel, TextButton } from "@/ui";
import { catalogApi } from "@/lib/catalogApi";
import { SOURCES, type CatalogHit, type CatalogType, type ContentProject, type ContentVersion, type Source } from "@/lib/content-types";
import { formatDownloads } from "@/lib/format";
import { openPage } from "@/lib/links";
import { isPackVersionSupported, pickPackVersion, pickVersion } from "@/lib/mods";
import type { Instance, Mod } from "@/lib/types";
import { addContent, switchVersion } from "./addContent";
import { AddSlot, MakeButton } from "./AddSlot";
import { CATALOG_TYPES } from "./address";
import { useAddState } from "./addState";
import { mcSpan } from "./catalogModel";
import { versionFits } from "./fit";
import { IRIS_PROJECT_ID, irisSupported } from "./iris";
import { categoryList, listed, loaderText, projectPage, sideText } from "./labels";
import { LoadError } from "./LoadError";
import { ProjectImage } from "./ProjectImage";
import { ProjectShots } from "./ProjectShots";
import { misfitReason } from "./reasons";
import { accepts, installedMod, isFromPack, useCatalog, type Target } from "./targets";
import { VersionTable } from "./VersionTable";

/** So viele Instanzen und Abhängigkeiten stehen beim Namen. */
const NAMED = 3;
const MAX_NEEDS = 6;

interface Shown { project: ContentProject; source: Source; versions: ContentVersion[] | undefined }

/** Versionen für diese Art; ein Datenpaket-Projekt bietet oft auch Mods an. */
const versionsFor = (type: CatalogType) => (list: ContentVersion[]) => (type === "datapack" ? list.filter((version) => version.loaders.includes("datapack")) : list);

const takes = ({ instance, world }: Target, type: CatalogType, versions: ContentVersion[]) =>
  accepts(instance, type) && world !== null && versions.some((version) => versionFits(version, instance, type));

function Names({ names }: { names: string[] }) {
  const { t } = useI18n();
  if (!names.length) return t("discover.project.none");
  if (names.length <= NAMED + 1) return listed(names);
  return t("discover.project.namesMore", { names: names.slice(0, NAMED).join(", "), n: names.length - NAMED });
}

/** Autor, Downloads, Kategorie (ein Klick filtert danach) und Quelle (ein Klick öffnet die Seite dort). */
function Facts({ project, source, versions, author }: Shown & { author?: string }) {
  const { t } = useI18n();
  const { type, change } = useCatalog();
  const mods = type === "modpack" ? (versions?.[0]?.dependencies.filter((one) => one.dependency_type === "embedded").length ?? 0) : 0;
  const [category] = categoryList(project.categories, 1);
  const page = projectPage(source, project.id, project.web_url);
  return (
    <div className="facts">
      {author && <span>{author}</span>}
      <span className="offer-loads" title={t("components.stats.downloads")}><Icon name="download" size={16} />{formatDownloads(project.downloads)}</span>
      {mods > 0 && <span>{t(mods === 1 ? "discover.project.mods.one" : "discover.project.mods.other", { n: mods })}</span>}
      {category && (SOURCES[source].categories
        ? <button type="button" title={t("pages.discover.filterByCategory", { name: category.name })} onClick={() => change({ project: null, category: category.slug })}>{category.name}</button>
        : <span>{category.name}</span>)}
      {page ? (
        // Das Zeichen sagt, dass der Klick aus dem Launcher herausführt; die Kategorie daneben filtert darin.
        <button type="button" className="project-web" title={t("discover.openPage", { source: SOURCES[source].label })} onClick={() => openPage(page)}>
          {SOURCES[source].label}<Icon name="link" size={16} />
        </button>
      ) : <span>{SOURCES[source].label}</span>}
    </div>
  );
}

type ActionProps = Shown & { checking: boolean; fits: Target[] };

/** Die eine Aktion in der Leiste; passt das Projekt nicht, der Weg zu einer anderen Instanz. */
function ProjectAction({ project, source, checking, fits }: ActionProps) {
  const { t } = useI18n();
  const { targets, chooseTarget } = useCatalog();
  const state = useAddState(project, source, fits);
  if (targets.length && checking) return <Skel className="h-10 w-[148px] flex-none" />;
  if (state.kind === "misfit") return <Button onClick={chooseTarget}>{t("discover.aim.other")}</Button>;
  return <AddSlot project={project} source={source} fits={fits} strong />;
}

/** Unter der Leiste: warum es mit diesem Ziel keine Aktion gibt, oder der Weg zu einer weiteren Instanz. */
function ProjectNote({ project, source, versions, checking, fits }: ActionProps) {
  const { t } = useI18n();
  const { type, targets } = useCatalog();
  const state = useAddState(project, source, fits);
  if (state.kind === "made") return <div className="project-do"><MakeButton project={project} source={source} label={t("discover.add.again")} /></div>;
  if (state.kind !== "misfit" || !versions || (targets.length && checking)) return null;
  const [{ instance, world }] = targets;
  const reason = (world === null && type === "datapack" ? t("discover.reason.noWorld") : misfitReason(versions, instance, type)) ?? "";
  return <div className="project-do"><Flag tone="warn" icon="warn">{t("discover.project.misfit", { name: instance.name, reason })}</Flag></div>;
}

/** Was die Version braucht, die der Launcher nähme, mit Wegen dorthin. */
function useNeeds({ source, versions }: Shown): ContentProject[] {
  const { type, targets } = useCatalog();
  const target = targets[0]?.instance;
  const version = versions && pickVersion(target ? versions.filter((one) => versionFits(one, target, type)) : versions);
  const required = (version?.dependencies ?? []).flatMap((one) => (one.dependency_type === "required" && one.project_id ? [one.project_id] : []));
  const viaIris = type === "shader" && (!target || irisSupported(target));
  const ids = type === "modpack" ? [] : [...new Set(required)].slice(0, MAX_NEEDS);
  const needs = useQueries({
    queries: [...ids.map((id) => catalogApi(source).projectQuery(id)), ...(viaIris && !ids.includes(IRIS_PROJECT_ID) ? [catalogApi("modrinth").projectQuery(IRIS_PROJECT_ID)] : [])],
  });
  return needs.flatMap(({ data }) => (data ? [data] : []));
}

function FitFacts(shown: Shown) {
  const { t } = useI18n();
  const { type, openProject } = useCatalog();
  const { project, source, versions } = shown;
  const { data: instances = [] } = useInstances();
  const needs = useNeeds(shown);
  const span = mcSpan(versions?.flatMap((version) => version.game_versions) ?? []);
  const loaders = [...new Set(versions?.flatMap((version) => version.loaders))].filter((loader) => loader !== "minecraft" && loader !== "datapack");
  const fitting = versions && instances.filter((instance) => accepts(instance, type) && versions.some((version) => versionFits(version, instance, type)));
  const having = instances.filter((instance) => installedMod(instance, source, project.id) || isFromPack(instance, source, project.id));
  const openNeed = (need: ContentProject) =>
    openProject({ project_id: need.id, source: need.id === IRIS_PROJECT_ID ? "modrinth" : source }, CATALOG_TYPES.find((one) => one === need.project_type) ?? "mod");
  const rows: [string, ReactNode][] = [
    ["Minecraft", span && (span.from === span.to ? span.to : t("discover.project.range", span))],
    [t("components.common.loader"), loaderText(loaders)],
    [t("discover.project.sides"), source === "modrinth" && type !== "modpack" && sideText(project)],
    [t("discover.project.needs"), needs.length > 0 && needs.map((need) => <TextButton key={need.id} className="project-need" onClick={() => openNeed(need)}>{need.title}</TextButton>)],
    [t("discover.project.yourInstances"), type !== "modpack" && fitting && <Names names={fitting.map(({ name }) => name)} />],
    [t("discover.project.installedIn"), having.length > 0 && <Names names={having.map(({ name }) => name)} />],
  ];
  return <dl className="disc-facts">{rows.map(([label, value]) => value && <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

const versionIdOf = ({ source }: Mod) => (source.type === "modrinth" ? source.versionId : source.type === "curseforge" ? String(source.fileId) : null);

/** Knopf einer einzelnen Version; die, die der große Knopf ohnehin nimmt, braucht keinen. */
function VersionAction({ version, project, source, fits, picked }: { version: ContentVersion; project: ContentProject; source: Source; fits: Target[]; picked: ContentVersion | null }) {
  const { t } = useI18n();
  const { type } = useCatalog();
  const state = useAddState(project, source, fits);
  if (type === "modpack") {
    if (!isPackVersionSupported(version)) return <Flag tone="warn" icon="warn">{t("discover.project.unsupported")}</Flag>;
    // Die Version, die der große Knopf nimmt, braucht auch während des Anlegens keinen zweiten.
    return version.id === picked?.id && state.kind !== "made" ? null : <MakeButton project={project} source={source} versionId={version.id} label={t("discover.project.takePack")} />;
  }
  const here = fits.filter(({ instance }) => versionFits(version, instance, type));
  if (state.kind === "add" && !state.locked) {
    const to = state.to.filter((target) => here.includes(target));
    return to.length > 0 && version.id !== picked?.id ? <Button onClick={() => void addContent({ project, type, source, to, versionId: version.id })}>{t("discover.project.take")}</Button> : null;
  }
  if (state.kind !== "in" || source !== "modrinth" || type === "datapack") return null;
  const others = here.flatMap(({ instance, live }): [Instance, Mod][] => {
    const mod = installedMod(instance, source, project.id);
    return mod && versionIdOf(mod) !== version.id && !(live && type === "mod") ? [[instance, mod]] : [];
  });
  if (!others.length) return null;
  return <Button onClick={() => others.forEach(([instance, mod]) => void switchVersion(instance, mod, project, version))}>{t("discover.project.switch")}</Button>;
}

/** Mit Ziel zuerst die Versionen, die passen; die übrigen auf Wunsch. */
function Versions({ project, source, versions, fits }: Shown & { versions: ContentVersion[]; fits: Target[] }) {
  const { t } = useI18n();
  const { type } = useCatalog();
  const [everything, setEverything] = useState(false);
  const fitting = versions.filter((version) => fits.some(({ instance }) => versionFits(version, instance, type)));
  const limited = fitting.length > 0 && fitting.length < versions.length;
  const shown = limited && !everything ? fitting : versions;
  const picked = type === "modpack" ? pickPackVersion(versions).version : pickVersion(fitting);
  const installed = new Set(fits.map(({ instance }) => installedMod(instance, source, project.id)).map((mod) => mod && versionIdOf(mod)));
  return (
    <>
      <VersionTable
        key={String(shown === versions)} versions={shown} isInstalled={(version) => installed.has(version.id)}
        action={(version) => <VersionAction version={version} project={project} source={source} fits={fits} picked={picked} />}
      />
      {limited && (
        <TextButton className="disc-more" onClick={() => setEverything(!everything)}>
          {everything ? t("discover.project.fittingVersions") : t("discover.project.allVersions", { n: versions.length })}
        </TextButton>
      )}
    </>
  );
}

function ProjectBody({ project, source, versions, error, onRetry, fits }: Shown & { error: Error | null; onRetry: () => void; fits: Target[] }) {
  const { t } = useI18n();
  return (
    <div className="project-body">
      <div>
        {project.description && <p className="project-lead">{project.description}</p>}
        <ProjectShots images={project.gallery} project={project.title} />
        <Description body={project.body} />
      </div>
      <div>
        <h2>{t("discover.project.fits")}</h2>
        <FitFacts project={project} source={source} versions={versions} />
        <h2>{t("discover.project.versions")}</h2>
        {source === "technic" && <p className="project-hint">{t("discover.project.technic")}</p>}
        {error && <ErrorBox title={t("components.version.loadFailed")} error={error} onRetry={onRetry} />}
        {!versions && !error && <Skel className="mt-2 h-[190px]" />}
        {versions?.length === 0 && <p className="sub">{t("components.detail.noVersionAvailable")}</p>}
        {!!versions?.length && <Versions project={project} source={source} versions={versions} fits={fits} />}
        <p className="project-safety sub">{t(source === "technic" ? "components.security.technicHosts" : "components.security.noScan")}</p>
      </div>
    </div>
  );
}

function ProjectGhost() {
  const { t } = useI18n();
  return (
    <div aria-busy="true" aria-label={t("components.common.loadingAria")}>
      <Skel className="mt-[18px] h-4 w-72" />
      <Skel className="mt-6 h-64 w-full" />
    </div>
  );
}

/**
 * Ein Projekt neben der Liste; in schmalen Fenstern statt ihrer, mit einem Weg zurück. Zurück, Bild, Name und Aktion bleiben beim
 * Lesen oben stehen. `hit` liefert den Autor, den nur die Suche kennt.
 * `focusTitle`: Der Fokus folgt in das Projekt, außer beim Blättern mit den Pfeiltasten.
 */
export function ProjectView({ id, source, hit, focusTitle, onClose }: { id: string; source: Source; hit: CatalogHit | null; focusTitle: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { type, targets } = useCatalog();
  const title = useRef<HTMLHeadingElement>(null);
  const { projectQuery, versionsQuery } = catalogApi(source);
  const project = useQuery(projectQuery(id));
  const versions = useQuery({ ...versionsQuery(id), select: versionsFor(type) });
  const { data } = project;
  const loaded = !!data;
  useEffect(() => {
    if (focusTitle && loaded) title.current?.focus({ preventScroll: true });
  }, [focusTitle, loaded]);
  // Ohne Versionen (Quelle gestört) entscheidet erst der Versuch, was passt.
  const fits = targets.filter((target) => (versions.data ? takes(target, type, versions.data) : accepts(target.instance, type)));
  const action = data && { project: data, source, versions: versions.data, checking: versions.isPending, fits };
  return (
    <article className="scroll project" aria-label={data?.title ?? hit?.title}>
      <div className="project-bar">
        <IconButton icon="back" label={t("common.back")} className="project-back" data-back="" onClick={onClose} />
        {action ? (
          <>
            <ProjectImage url={action.project.icon_url} type={type} size={28} />
            <h1 ref={title} className="main" tabIndex={-1}>{action.project.title}</h1>
            <ProjectAction {...action} />
          </>
        ) : project.isPending ? (
          <>
            <Skel className="size-12 flex-none" />
            <span className="main"><Skel className="h-6 w-48 max-w-full" /></span>
            <Skel className="h-10 w-[148px] flex-none" />
          </>
        ) : <span className="main" />}
        <IconButton icon="close" label={t("common.close")} className="project-shut" data-back="" onClick={onClose} />
      </div>
      {project.isPending && <ProjectGhost />}
      {project.error && <LoadError title={t("components.detail.projectLoadFailed")} error={project.error} onRetry={() => void project.refetch()} />}
      {action && (
        <>
          <Facts project={action.project} source={source} versions={versions.data} author={hit?.author} />
          <ProjectNote {...action} />
          <ProjectBody project={action.project} source={source} versions={versions.data} error={versions.error} onRetry={() => void versions.refetch()} fits={fits} />
        </>
      )}
    </article>
  );
}
