import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { dialogOpen } from "@/app/dialogOpen";
import { Screen } from "@/app/Screen";
import { CATALOG_TYPES, addressParams, readAddress, type CatalogAddress } from "@/components/catalog/address";
import { AimColumn } from "@/components/catalog/AimColumn";
import { CatalogHead } from "@/components/catalog/CatalogHead";
import { CatalogNotes } from "@/components/catalog/CatalogNotes";
import { hitKey } from "@/components/catalog/catalogModel";
import { ContentResults, Ghosts, Offline } from "@/components/catalog/ContentResults";
import { ProjectView } from "@/components/catalog/ProjectView";
import { hasLoaders, searchFilters, useFittingHits, type SearchScope } from "@/components/catalog/search";
import { CatalogContext, isFromPack, useCatalog, useTargets, type CatalogScope, type Target } from "@/components/catalog/targets";
import { useInstances } from "@/hooks/useInstances";
import { useOnline } from "@/hooks/useOnline";
import { usePersistedState } from "@/hooks/usePersistedState";
import { useI18n } from "@/i18n";
import { ButtonLink, Sheet, SheetScroll } from "@/ui";
import { ALL_SOURCES, choiceInfo, defaultSort, type CatalogHit, type SearchIndex } from "@/lib/content-types";
import { progressShare } from "@/lib/progress";
import { instanceUrl } from "@/lib/routes";
import { cn } from "@/lib/utils";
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
/** Bauhöhe: nackter Boden für eine Instanz, die es noch nicht gibt, und der Anfang eines Modpacks, das gerade entsteht. */
const FULL_BUILD = 4, BARE_GROUND = 2, FIRST_BUILD = 0.4;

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

/** Das Modell in der Spalte: die Instanz, das offene Modpack oder das, das gerade entsteht. */
function useCatalogStage({ type, project, projectSource }: CatalogAddress, targets: Target[], hasBack: boolean): { landscape: Landscape | null; stage: StageSpec | null } {
  const navigate = useNavigate();
  const { data: instances = [] } = useInstances();
  const current = useCurrentInstance();
  const making = useContentState(({ active, target, instanceIds }) => (active && !instanceIds.length ? target : null));
  const share = useContentState(({ progress }) => progressShare(progress) ?? 0);
  const place: Pick<StageSpec, "x" | "y" | "size"> = {
    x: MODEL.x,
    y: (_w, h) => modelIn(h)[hasBack ? "yBelowBack" : "y"],
    size: (_w, h) => modelIn(h).size,
  };
  if (type === "modpack") {
    const pack = project ?? making;
    if (pack) {
      const made = project && instances.find((instance) => isFromPack(instance, projectSource, project));
      const landscape = landscapeFor(made || { id: pack, scene: null });
      return { landscape, stage: { ...place, model: landscape, build: making === pack ? FIRST_BUILD + share * (FULL_BUILD - FIRST_BUILD) : FULL_BUILD } };
    }
  }
  const first = targets[0]?.instance;
  const shown = first ?? current;
  if (!shown) return { landscape: null, stage: { ...place, model: landscapeFor({ id: "", scene: null }), build: BARE_GROUND } };
  return {
    landscape: landscapeFor(shown),
    stage: { ...place, model: landscapeFor(shown), build: first ? FULL_BUILD : BARE_GROUND, onTap: first && ((layer) => layer && void navigate(instanceUrl(first.id))) },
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

/** Hinweise und Trefferliste, daneben das offene Projekt. Neu aufgebaut, wenn sich die Zahl der Suchen ändert (siehe `useFittingHits`). */
function CatalogBody({ address, sort, opened, focusTitle, onClose }: {
  address: CatalogAddress; sort: SearchIndex; opened: CatalogHit | null; focusTitle: boolean; onClose: () => void;
}) {
  const { type, targets } = useCatalog();
  const { source, query, category, version, loader, project, projectSource } = address;
  const results = useFittingHits({ source, type, query, targets, version, loader, category, index: sort });
  const list = useRef<HTMLDivElement>(null);
  const openKey = project && hitKey({ source: projectSource, project_id: project });
  const openHit = [...(opened ? [opened] : []), ...results.hits].find((hit) => hitKey(hit) === openKey) ?? null;
  const lastKey = useRef(openKey);
  useEffect(() => {
    const key = openKey ?? lastKey.current;
    lastKey.current = openKey;
    const row = key ? list.current?.querySelector<HTMLElement>(`[data-hit="${CSS.escape(key)}"]`) : null;
    if (openKey) row?.scrollIntoView({ block: "nearest" });
    // Der Fokus war im Projekt, das gerade geschlossen wurde: zurück in seine Zeile.
    else if (document.activeElement === document.body) row?.focus();
  }, [openKey]);
  return (
    <>
      <CatalogNotes failed={results.failed} retrying={results.refetching} onRetry={results.retry} />
      <div className="panes">
        {/* Eine andere Liste beginnt oben. */}
        <SheetScroll key={[type, source, query, category, sort, ...targets.map(({ instance }) => instance.id)].join("/")} ref={list} className="offer-list" tabIndex={-1}
          onKeyDown={(e) => walkRows(e, (row) => project && row.click())}
        >
          <ContentResults results={results} address={address} />
        </SheetScroll>
        {project && <ProjectView key={openKey} id={project} source={projectSource} hit={openHit} focusTitle={focusTitle} onClose={onClose} />}
      </div>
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
  const { landscape, stage } = useCatalogStage(address, targets, hasOrigin);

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
        <AimColumn back={back || undefined} address={address} menuOpen={menuOpen} onMenuOpen={setMenuOpen} />
        <Sheet enter={false} className={cn(online && project && "has-project")}>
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
