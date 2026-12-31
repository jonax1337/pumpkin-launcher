import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { cancelContent } from "@/hooks/useContent";
import { useI18n } from "@/i18n";
import { Button, ContextMenu, Empty, Icon, TextButton, type MenuEntry } from "@/ui";
import { ALL_SOURCES, SOURCES, type CatalogHit, type Source, type SourceChoice } from "@/lib/content-types";
import { formatCount, formatDownloads } from "@/lib/format";
import { openPage } from "@/lib/links";
import { instanceUrl } from "@/lib/routes";
import { LOADER_LABELS } from "@/lib/types";
import { AddSlot } from "./AddSlot";
import type { CatalogAddress } from "./address";
import { useProjectJob } from "./addState";
import { hitKey } from "./catalogModel";
import { listed, projectPage, typeLabel } from "./labels";
import { LoadError } from "./LoadError";
import { PackNameDialog } from "./PackNameDialog";
import { ProjectImage } from "./ProjectImage";
import { hitReason } from "./reasons";
import type { FittingHits } from "./search";
import { accepts, useCatalog, type Target } from "./targets";

const GHOSTS = 9;

/** Platzhalter, solange die erste Seite lädt. */
export function Ghosts() {
  const { t } = useI18n();
  return (
    <div aria-busy="true" aria-label={t("components.common.loadingAria")}>
      {Array.from({ length: GHOSTS }, (_, i) => <div key={i} className="row offer offer-ghost"><i className="ico" /><span className="main"><i /><i /></span></div>)}
    </div>
  );
}

const Choices = ({ children }: { children: ReactNode }) => <div className="empty-choices">{children}</div>;

/** Keine Verbindung: Der Katalog braucht Internet. */
export function Offline({ onRetry }: { onRetry: () => void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <div className="empty">
      <Icon name="offline" size={32} />
      <h2>{t("discover.offline.title")}</h2>
      <p>{t("discover.offline.text")}</p>
      <Choices>
        <Button look="strong" onClick={onRetry}>{t("common.retry")}</Button>
        <Button onClick={() => navigate("/instances")}>{t("discover.offline.library")}</Button>
      </Choices>
    </div>
  );
}

/** `fits`: Ziele, in die das Projekt passt; `reason` ersetzt die Aktion, wenn es in keines passt. */
function OfferRow({ hit, fits, onlyFor, reason, showSource, open }: {
  hit: CatalogHit; fits: Target[]; onlyFor?: string; reason?: string; showSource: boolean; open: boolean;
}) {
  const { t } = useI18n();
  const { type, openProject } = useCatalog();
  const [naming, setNaming] = useState(false);
  const { source, project_id: id, title } = hit;
  const project = { id, title };
  const job = useProjectJob(id);
  const page = projectPage(source, id);
  const menu: MenuEntry[] = [
    { id: "details", text: t("discover.details"), onSelect: () => openProject(hit) },
    ...(type === "modpack" ? [{ id: "named", text: t("discover.add.named"), icon: "plus" as const, disabled: !!job, onSelect: () => setNaming(true) }] : []),
    ...(type === "modpack" && job?.kind === "busy" ? [{ id: "cancel", text: t("common.cancel"), icon: "close" as const, onSelect: cancelContent }] : []),
    ...(page ? [{ id: "page", text: t("discover.openPage", { source: SOURCES[source].label }), icon: "link" as const, onSelect: () => openPage(page) }] : []),
  ];
  // Bei allen Quellen gemischt steht dabei, was nicht von Modrinth kommt: Dort liegen dieselben Namen oft noch einmal.
  const maker = [hit.author, showSource && source !== "modrinth" && SOURCES[source].label].filter(Boolean).join(", ");
  return (
    <>
      <ContextMenu items={menu}>
        <div className="row offer" aria-current={open || undefined}>
          <button type="button" className="offer-open" data-hit={hitKey(hit)} onClick={() => openProject(hit)}>
            <ProjectImage url={hit.icon_url} type={type} size={28} />
            <span className="main">
              <span className="offer-title"><b>{title}</b><small>{onlyFor ? t("discover.onlyFor", { names: onlyFor }) : maker}</small></span>
              <span className="offer-text">{hit.description}</span>
            </span>
            <span className="offer-loads" title={t("components.stats.downloads")}><Icon name="download" size={16} />{formatDownloads(hit.downloads)}</span>
          </button>
          {reason ? <span className="offer-add offer-reason">{reason}</span> : <AddSlot project={project} source={source} fits={fits} />}
        </div>
      </ContextMenu>
      {naming && <PackNameDialog pack={project} source={source} onClose={() => setNaming(false)} />}
    </>
  );
}

function SourceDown({ source, error, onRetry }: { source: SourceChoice; error: Error; onRetry: () => void }) {
  const { t } = useI18n();
  const { change } = useCatalog();
  const one = source !== ALL_SOURCES;
  return (
    <LoadError title={one ? t("discover.empty.sourceDown", { source: SOURCES[source].label }) : t("discover.empty.catalogDown")} error={error} onRetry={onRetry}>
      {one && <Button onClick={() => change({ source: ALL_SOURCES })}>{t("discover.empty.allSources")}</Button>}
    </LoadError>
  );
}

/**
 * „Mehr laden“ unter seiner Liste. Der Knopf bleibt während des Ladens erreichbar, danach geht der Fokus von ihm in die erste neue
 * Zeile; `rows` zählt die Zeilen davor. Steht auch ohne Knopf da, damit das nach der letzten Seite noch gilt.
 */
function LoadMore({ show, rows, loading, label, onMore }: { show: boolean; rows: number; loading: boolean; label: string; onMore: () => void }) {
  const place = useRef<HTMLDivElement>(null);
  const from = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (from.current === null || loading || rows === from.current) return;
    const focused = document.activeElement;
    const held = focused === document.body || !!place.current?.contains(focused);
    const row = place.current?.previousElementSibling?.querySelectorAll<HTMLElement>(".offer-open")[from.current];
    from.current = null;
    if (held) row?.focus();
  }, [rows, loading]);
  function more() {
    if (loading) return;
    from.current = rows;
    onMore();
  }
  return (
    <div ref={place} className={show ? "after" : undefined}>
      {show && <Button aria-disabled={loading || undefined} onClick={more}>{label}</Button>}
    </div>
  );
}

/** Der Instanz fehlt etwas, ohne das hier nichts passt: ein Loader oder eine Welt. */
function MissingBasis({ target }: { target: Target }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const { type, openType, chooseTarget } = useCatalog();
  const { id, name } = target.instance;
  if (type === "datapack") {
    return (
      <Empty title={t("discover.empty.noWorld", { name })} action={<Choices><Button look="strong" onClick={chooseTarget}>{t("discover.aim.other")}</Button></Choices>}>
        {t("discover.empty.noWorldText")}
      </Empty>
    );
  }
  return (
    <Empty
      title={t("discover.empty.noLoader", { name })}
      action={
        <Choices>
          <Button look="strong" onClick={() => navigate(instanceUrl(id, "content", "loader"))}>{t("discover.empty.addLoader")}</Button>
          <Button onClick={() => openType("resourcepack")}>{t("discover.empty.seePacks")}</Button>
        </Choices>
      }
    >
      {t("discover.empty.noLoaderText", { kind: typeLabel(type) })}
    </Empty>
  );
}

const RESET: Partial<CatalogAddress> = { query: "", category: null, source: ALL_SOURCES, version: null, loader: null };

function Nothing({ query }: { query: string }) {
  const { t } = useI18n();
  const { type, change } = useCatalog();
  return (
    <Empty title={t("discover.empty.nothing")} action={<Choices><Button onClick={() => change(RESET)}>{t("discover.empty.reset")}</Button></Choices>}>
      {query ? t("discover.empty.noMatch", { kind: typeLabel(type), query }) : t("discover.empty.noneLeft")}
    </Empty>
  );
}

/** Wozu die übrigen Treffer nicht passen: „Fabric 1.21.4“, „1.21.4“ oder „deinen 3 Instanzen“. */
function useAimLabel(): string {
  const { t } = useI18n();
  const { type, targets } = useCatalog();
  if (targets.length !== 1) return t("discover.misfit.yourInstances", { n: targets.length });
  const { loader, minecraftVersion } = targets[0].instance;
  return type === "mod" && loader !== "vanilla" ? `${LOADER_LABELS[loader]} ${minecraftVersion}` : minecraftVersion;
}

/** Am Ende der Liste: was nicht passt, zum Einblenden, jede Zeile mit ihrem Grund. */
function Misfits({ results, shown, isOpen, showSource }: { results: FittingHits; shown: boolean; isOpen: (hit: CatalogHit) => boolean; showSource: boolean }) {
  const { t } = useI18n();
  const { type, targets, change } = useCatalog();
  const { misfits, misfitCount: n, moreMisfits, loadingMore } = results;
  const what = useAimLabel();
  if (!n) return null;
  const key = results.hits.length ? "discover.misfit" as const : "discover.misfitOnly" as const;
  return (
    <>
      <div className="part misfit">
        <span>{t(n === 1 ? `${key}.one` : `${key}.other`, { n: formatCount(n), what })}</span>
        <TextButton aria-expanded={shown} onClick={() => change({ misfits: !shown })}>{t(shown ? "discover.misfit.hide" : "discover.misfit.show")}</TextButton>
      </div>
      {shown && (
        <div className="offers" data-type={type}>
          {misfits.map((hit) => <OfferRow key={hitKey(hit)} hit={hit} fits={[]} reason={hitReason(hit, targets[0], type)} showSource={showSource} open={isOpen(hit)} />)}
        </div>
      )}
      <LoadMore
        show={shown && !!moreMisfits} rows={misfits.length} loading={loadingMore} onMore={() => moreMisfits?.()}
        label={t(loadingMore ? "discover.moreLoading" : "components.search.loadMore")}
      />
    </>
  );
}

/** Die Treffer oder der Grund, warum hier keine stehen. */
export function ContentResults({ results, address }: { results: FittingHits; address: CatalogAddress }) {
  const { t } = useI18n();
  const { type, targets } = useCatalog();
  const { source, query, misfits: showMisfits } = address;
  const { hits, fitsOf, error, pending, remaining, loadingMore, loadMore, retry } = results;
  const only = targets.length === 1 ? targets[0] : undefined;
  if (only && (!accepts(only.instance, type) || (type === "datapack" && only.world === null))) return <MissingBasis target={only} />;
  if (pending) return <Ghosts />;
  if (error) return navigator.onLine ? <SourceDown source={source} error={error} onRetry={retry} /> : <Offline onRetry={retry} />;

  const isOpen = (hit: Pick<CatalogHit, "project_id"> & { source: Source }) => hit.project_id === address.project && hit.source === address.projectSource;
  const showSource = source === ALL_SOURCES;
  const row = (hit: CatalogHit) => {
    const { fits, certain } = fitsOf(hit);
    const onlyFor = certain && fits.length < targets.length ? listed(fits.map(({ instance }) => instance.name)) : undefined;
    return <OfferRow key={hitKey(hit)} hit={hit} fits={fits} onlyFor={onlyFor} showSource={showSource} open={isOpen(hit)} />;
  };
  return (
    <>
      {hits.length ? <div className="offers" data-type={type}>{hits.map(row)}</div> : <Nothing query={query} />}
      <LoadMore show={remaining > 0} rows={hits.length} loading={loadingMore} onMore={loadMore} label={loadingMore ? t("discover.moreLoading") : t("discover.more", { n: remaining })} />
      <Misfits results={results} shown={showMisfits} isOpen={isOpen} showSource={showSource} />
    </>
  );
}
