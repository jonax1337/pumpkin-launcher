import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type UIEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { dialogOpen } from "@/app/dialogOpen";
import { Screen } from "@/app/Screen";
import { CATALOG_TYPES, addressParams, readAddress, type CatalogAddress } from "@/components/catalog/address";
import { AimColumn } from "@/components/catalog/AimColumn";
import { CatalogHead } from "@/components/catalog/CatalogHead";
import { usePackNames } from "@/components/catalog/addContent";
import { CatalogNotes } from "@/components/catalog/CatalogNotes";
import { hitKey, newFromPack } from "@/components/catalog/catalogModel";
import { ContentResults, Ghosts, Offline } from "@/components/catalog/ContentResults";
import { ProjectView } from "@/components/catalog/ProjectView";
import { hasLoaders, searchFilters, useFittingHits, type SearchScope } from "@/components/catalog/search";
import { SourcesDown } from "@/components/catalog/SourcesDown";
import { CatalogContext, isFromPack, useCatalog, useTargets, type CatalogScope, type Target } from "@/components/catalog/targets";
import { useInstances } from "@/hooks/useInstances";
import { useOnline } from "@/hooks/useOnline";
import { usePersistedState } from "@/hooks/usePersistedState";
import { useI18n } from "@/i18n";
import { ButtonLink, Sheet, SheetScroll } from "@/ui";
import { ALL_SOURCES, choiceInfo, defaultSort, type CatalogHit, type SearchIndex } from "@/lib/content-types";
import { progressShare } from "@/lib/progress";
import { instanceUrl } from "@/lib/routes";
import type { Instance } from "@/lib/types";
import { cn } from "@/lib/utils";
import { buildAt } from "@/stage/geometry";
import type { Landscape } from "@/stage/landscapes";
import type { StageSpec } from "@/stage/StageProvider";
import { useContentState } from "@/store/contentState";
import { useCurrentInstance } from "@/store/current";
import { landscapeFor } from "@/store/look";
import "@/components/catalog/catalog.css";

/** Sortierung, die den Neustart überlebt; „auto“ = Downloads ohne Suchbegriff, sonst Relevanz. */
const SORT_CHOICES = ["auto", "relevance", "downloads", "follows", "newest", "updated"] as const;

/** Platz des Modells über dem Namen in der Spalte; mit „Zurück“ rückt es tiefer. In niedrigen Fenstern kleiner, wie `.aim` in catalog.css. */
const MODEL = { x: 139, y: 164, yBelowBack: 192, size: 244 };
const LOW_MODEL = { ...MODEL, y: 144, yBelowBack: 176, size: 190 };
const LOW_WINDOW = 700;
const modelIn = (height: number) => (height <= LOW_WINDOW ? LOW_MODEL : MODEL);
/** Bauhöhe: ganz, oder nackter Boden für eine Instanz, die es noch nicht gibt. */
const FULL_BUILD = 4;
/** Eine eigene Szene: Der Boden steht sofort da, statt dass das Dorf des Spielers vor seinen Augen Schicht um Schicht abgetragen wird. */
const BARE_PLOT = { build: 2 } as const;

const RETRY_MS = 900;

/** Die Adresse, wie die Seite sie zeigt: Die Art steht fest, und Filter, die dort nichts bewirken, fallen weg. */
function useShownAddress() {
  const [params, setParams] = useSearchParams();
  const [lastType, rememberType] = usePersistedState("discover.tab", CATALOG_TYPES);
  const address = readAddress(params);
  const served = choiceInfo(address.source).types;
  const type = address.type ?? (served.includes(lastType) ? lastType : served[0]);
  const source = served.includes(type) ? address.source : ALL_SOURCES;
  const shown = { ...address, type, source, category: choiceInfo(source).categories ? address.category : null };
  const go = (patch: Partial<CatalogAddress>, push = false) => setParams(addressParams({ ...shown, ...patch }), { replace: !push });
  return { address: shown, go, rememberType };
}

/**
 * Das gerade angelegte Modpack bleibt auf der Bühne, bis man weiterzieht (andere Art, anderes Projekt, andere Seite).
 * Nur eine neue Instanz zählt: Nach Abbruch oder Fehler bleibt nichts stehen.
 */
function useFinishedPack(making: string | null, instances: Instance[], { type, project }: CatalogAddress): { pack: string; instance: Instance } | null {
  const [last, setLast] = useState<{ pack: string; had: string[] } | null>(null);
  if (making) {
    if (making !== last?.pack) setLast({ pack: making, had: instances.map(({ id }) => id) });
    return null;
  }
  if (!last) return null;
  if (type !== "modpack" || (project && project !== last.pack)) {
    setLast(null);
    return null;
  }
  const instance = newFromPack(instances, last.pack, last.had);
  return instance ? { pack: last.pack, instance } : null;
}

/**
 * Das Modell in der Spalte: die Instanz, das offene Modpack oder das, das gerade entsteht (`making`, sein Name) oder eben fertig
 * wurde (`made`).
 */
function useCatalogStage(address: CatalogAddress, targets: Target[], hasBack: boolean): { landscape: Landscape | null; stage: StageSpec | null; made?: Instance; making?: string } {
  const { type, project, projectSource } = address;
  const navigate = useNavigate();
  const { data: instances = [] } = useInstances();
  const current = useCurrentInstance();
  const making = useContentState(({ active, target, instanceIds }) => (active && !instanceIds.length ? target : null));
  const finished = useFinishedPack(making, instances, address);
  const makingName = usePackNames((names) => (making ? names[making] : undefined));
  const share = useContentState(({ progress }) => progressShare(progress) ?? 0);
  const place: Pick<StageSpec, "x" | "y" | "size" | "scene"> = {
    // Steht gleich an seinem Platz: Aus der Instanz herübergeflogen, zöge es hinter der Schrift der Spalte vorbei.
    scene: "discover",
    x: MODEL.x,
    y: (_w, h) => modelIn(h)[hasBack ? "yBelowBack" : "y"],
    size: (_w, h) => modelIn(h).size,
  };
  if (type === "modpack") {
    const pack = project ?? making ?? finished?.pack;
    if (pack) {
      const made = finished?.instance;
      const existing = made ?? (project ? instances.find((instance) => isFromPack(instance, projectSource, project)) : undefined);
      // Das eben angelegte behält die Landschaft, in der man es entstehen sah; die Instanz bekommt sie gerade (usePackInstall).
      const landscape = landscapeFor(existing && (existing !== made || made.scene) ? existing : { id: pack, scene: null });
      const build = buildAt(making === pack ? share * 100 : null);
      const onTap = made && ((layer: unknown) => layer && void navigate(instanceUrl(made.id)));
      return { landscape, made, making: makingName, stage: { ...place, model: landscape, build, onTap } };
    }
  }
  const first = targets[0]?.instance;
  const shown = first ?? current;
  if (!shown) return { landscape: null, stage: { ...place, ...BARE_PLOT, model: landscapeFor({ id: "", scene: null }) } };
  return {
    landscape: landscapeFor(shown),
    stage: {
      ...place, model: landscapeFor(shown), ...(first ? { build: FULL_BUILD } : BARE_PLOT),
      onTap: first && ((layer) => layer && void navigate(instanceUrl(first.id))),
    },
  };
}

/** Pfeiltasten gehen durch die Liste und blättern dabei das offene Projekt mit. */
function walkRows(e: KeyboardEvent<HTMLElement>, onStep: (row: HTMLElement) => void) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (!step || e.altKey || e.ctrlKey || e.metaKey) return;
  const rows = [...e.currentTarget.querySelectorAll<HTMLElement>(".offer-open")];
  const at = rows.indexOf(document.activeElement as HTMLElement);
  const next = at < 0 ? undefined : rows[at + step];
  if (!next) return;
  e.preventDefault();
  next.focus();
  onStep(next);
}

/** Wer lostippt, sucht. */
function useTypeToSearch() {
  useEffect(() => {
    function onKey(e: globalThis.KeyboardEvent) {
      const focused = document.activeElement;
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !/^[\p{L}\p{N}]$/u.test(e.key) || dialogOpen()) return;
      if (focused?.closest("input, textarea, select, [role=menu], [role=listbox]")) return;
      document.querySelector<HTMLInputElement>(".disc input[type=search]")?.focus();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}

/**
 * Zurück aus einem Projekt steht die Liste wie vor dem Öffnen, mit dem Fokus auf der Zeile. In schmalen Fenstern ist sie solange
 * ausgeblendet und in breiten schmaler: Beides verschöbe sie sonst. `listKey`: welche Liste gerade dasteht.
 */
function useListPlace(listKey: string, openKey: string | null) {
  const list = useRef<HTMLDivElement>(null);
  const scrolled = useRef({ listKey, top: 0 });
  const lastKey = useRef(openKey);
  const openedFrom = useRef(openKey);
  useLayoutEffect(() => {
    const view = list.current;
    const left = lastKey.current;
    lastKey.current = openKey;
    if (!view) return;
    const rowOf = (key: string | null) => (key ? view.querySelector<HTMLElement>(`[data-hit="${CSS.escape(key)}"]`) : null);
    if (openKey) {
      if (!left) openedFrom.current = openKey;
      rowOf(openKey)?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (!left) return;
    view.scrollTop = scrolled.current.listKey === listKey ? scrolled.current.top : 0;
    // War der Fokus im Projekt, das gerade geschlossen wurde, geht er in die Zeile; sonst bleibt er, wo er ist.
    const focused = document.activeElement;
    const lost = focused === document.body;
    const row = lost ? (rowOf(left) ?? rowOf(openedFrom.current) ?? view) : view.contains(focused) ? (focused as HTMLElement) : null;
    row?.focus({ preventScroll: true });
    if (row !== view) row?.scrollIntoView({ block: "nearest" });
  }, [openKey]);
  function onScroll(e: UIEvent<HTMLDivElement>) {
    if (!openKey) scrolled.current = { listKey, top: e.currentTarget.scrollTop };
  }
  return { ref: list, onScroll };
}

/** Hinweise und Trefferliste, daneben das offene Projekt. Neu aufgebaut, wenn sich die Zahl der Suchen ändert (siehe `useFittingHits`). */
function CatalogBody({ address, sort, opened, focusTitle, onClose }: {
  address: CatalogAddress; sort: SearchIndex; opened: CatalogHit | null; focusTitle: boolean; onClose: () => void;
}) {
  const { type, targets } = useCatalog();
  const { source, query, category, version, loader, project, projectSource } = address;
  const results = useFittingHits({ source, type, query, targets, version, loader, category, index: sort });
  const openKey = project && hitKey({ source: projectSource, project_id: project });
  const openHit = [...(opened ? [opened] : []), ...results.hits].find((hit) => hitKey(hit) === openKey) ?? null;
  const listKey = [type, source, query, category, sort, ...targets.map(({ instance }) => instance.id)].join("/");
  const place = useListPlace(listKey, openKey);
  return (
    <>
      <CatalogNotes />
      <div className="panes">
        {/* Eine andere Liste beginnt oben. */}
        <SheetScroll key={listKey} {...place} className="offer-list" tabIndex={-1}
          onKeyDown={(e) => walkRows(e, (row) => project && row.click())}
        >
          <ContentResults results={results} address={address} />
        </SheetScroll>
        {project && <ProjectView key={openKey} id={project} source={projectSource} hit={openHit} focusTitle={focusTitle} onClose={onClose} />}
      </div>
      {/* Unter der Liste: Eine Quelle meldet sich oft erst spät, oben schöbe das die Zeilen nach unten. */}
      <SourcesDown failed={results.failed} retrying={results.refetching} onRetry={results.retry} />
    </>
  );
}

/** Ein Katalog für alles: links das Ziel und die Arten, rechts was passt, ein Projekt daneben. */
export function DiscoverPage() {
  const { t } = useI18n();
  const { address, go, rememberType } = useShownAddress();
  const { type } = address;
  const instances = useInstances();
  const targets = useTargets(type, address);
  const [sortChoice, setSortChoice] = usePersistedState("discover.sort", SORT_CHOICES);
  const [menuOpen, setMenuOpen] = useState(false);
  const [opened, setOpened] = useState<CatalogHit | null>(null);
  const [focusTitle, setFocusTitle] = useState(true);
  // Kam man mit einer Instanz im Gepäck, führt „Zurück“ dorthin, auch wenn man inzwischen für eine andere sucht.
  const [origin] = useState(() => (address.aims?.length === 1 ? { id: address.aims[0], tab: address.type === "datapack" ? ("worlds" as const) : undefined } : null));
  const online = useOnline();
  const [retrying, setRetrying] = useState(false);
  useTypeToSearch();
  const hasOrigin = !!origin && !!instances.data?.some(({ id }) => id === origin.id);
  const { landscape, stage, made, making } = useCatalogStage(address, targets, hasOrigin);

  const scope: CatalogScope = {
    type, targets,
    change: (patch) => go(patch),
    openType(next) {
      rememberType(next);
      go({ type: next, project: null, category: null, source: ALL_SOURCES, misfits: false, loader: hasLoaders(next) ? address.loader : null });
    },
    openProject(hit, inType = type) {
      setOpened("title" in hit ? (hit as CatalogHit) : null);
      setFocusTitle(!document.activeElement?.matches(".has-project .offer-open"));
      go({ type: inType, project: hit.project_id, projectSource: hit.source }, !address.project);
    },
    chooseTarget: () => setMenuOpen(true),
  };
  const sort = sortChoice === "auto" ? defaultSort(address.query) : sortChoice;
  const { project } = address;
  const searchScope: SearchScope = { ...address, type, targets };
  const back = hasOrigin && (
    <ButtonLink look="bare" icon="back" className="back" data-back={project ? undefined : ""} to={instanceUrl(origin.id, origin.tab)}>{t("common.back")}</ButtonLink>
  );
  /** Ob die Verbindung wieder da ist, weiß der Browser; der Versuch zeigt, dass nachgesehen wird. */
  function retryOnline() {
    setRetrying(true);
    setTimeout(() => setRetrying(false), RETRY_MS);
  }

  return (
    <CatalogContext value={scope}>
      <Screen layout="wide" landscape={landscape} stage={stage} className="disc">
        <AimColumn back={back || undefined} address={address} made={made} making={making} menuOpen={menuOpen} onMenuOpen={setMenuOpen} />
        <Sheet className={cn(online && project && "has-project")}>
          {!(online && project) && <h1 className="sr" tabIndex={-1}>{t("ui.nav.discover")}</h1>}
          {online ? (
            <>
              <CatalogHead address={address} sort={sort} onSort={setSortChoice} />
              {instances.isPending
                ? <SheetScroll><Ghosts /></SheetScroll>
                : <CatalogBody key={searchFilters(searchScope).length} address={address} sort={sort} opened={opened} focusTitle={focusTitle} onClose={() => go({ project: null })} />}
            </>
          ) : (
            <SheetScroll>{retrying ? <Ghosts /> : <Offline onRetry={retryOnline} />}</SheetScroll>
          )}
        </Sheet>
      </Screen>
    </CatalogContext>
  );
}
