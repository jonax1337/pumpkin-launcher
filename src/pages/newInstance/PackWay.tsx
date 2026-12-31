import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { SourcesDown } from "@/components/catalog/SourcesDown";
import { loaderLine } from "@/components/common";
import { ErrorBox } from "@/components/ErrorBox";
import { useDebounced } from "@/hooks/useDebounced";
import { useI18n } from "@/i18n";
import { ButtonLink, ChoiceGroup, ChoiceRow, Empty, Note, RowText, SearchField, SheetHead, SheetScroll } from "@/ui";
import { TYPE_ONE_KEYS } from "@/lib/catalog";
import { catalogApi } from "@/lib/catalogApi";
import { catalogSearchQuery } from "@/lib/catalogSearch";
import { ALL_SOURCES, defaultSort, SOURCE_KEYS, SOURCES, type CatalogHit, type ContentVersion, type Source } from "@/lib/content-types";
import { formatDownloads } from "@/lib/format";
import { hash } from "@/lib/hash";
import { pickPackVersion } from "@/lib/mods";
import { uniqueName } from "@/lib/names";
import { discoverUrl } from "@/lib/routes";
import { LOADER_LABELS } from "@/lib/types";
import { ContentIcon } from "./ContentIcon";
import { runJob } from "./job";
import { SkelRows } from "./OwnSteps";
import { landscapeAmong } from "./ownPlan";
import { LOADER_CHOICES } from "./useOwnPlan";
import type { Created, Way, WayContext } from "./way";

interface PackRef {
  source: Source;
  id: string;
}

/** Ein Modpack in der Adresse: Dieselbe Nummer kann bei zwei Anbietern vorkommen. */
const packParam = ({ source, id }: PackRef) => `${source}:${id}`;
function readPack(param: string | null): PackRef | null {
  const source = SOURCE_KEYS.find((key) => param?.startsWith(`${key}:`));
  return param && source ? { source, id: param.slice(source.length + 1) } : null;
}
const refOf = (hit: CatalogHit): PackRef => ({ source: hit.source, id: hit.project_id });

/** Manche Modpacks nennen Forge und NeoForge; die Reihenfolge der Auswahl entscheidet. */
const loaderIn = (names: string[]) => LOADER_CHOICES.find((loader) => names.includes(loader));

/** Loader, wo der Anbieter ihn nennt, sonst der Anbieter. */
function kindOf({ categories, source }: CatalogHit) {
  const loader = loaderIn(categories);
  return loader ? LOADER_LABELS[loader] : SOURCES[source].label;
}

const versionLine = ({ loaders, game_versions }: ContentVersion) => loaderLine({ loader: loaderIn(loaders) ?? "vanilla", minecraftVersion: game_versions.at(-1) ?? "" }).trim();

/** Das gewählte Modpack mit der Version, die installiert würde; ohne Wahl der erste Treffer. */
function useChosenPack(param: string | null, hits: CatalogHit[]) {
  const wanted = readPack(param) ?? (hits.length ? refOf(hits[0]) : null);
  const hit = hits.find((other) => wanted && packParam(refOf(other)) === packParam(wanted));
  const catalog = catalogApi(wanted?.source ?? "modrinth");
  // Eine neue Suche zeigt das gewählte Modpack oft nicht mehr; gewählt bleibt es trotzdem. Die Angaben sind dann schon da.
  const project = useQuery({ ...catalog.projectQuery(wanted?.id ?? ""), enabled: !!wanted });
  const versions = useQuery({ ...catalog.versionsQuery(wanted?.id ?? ""), enabled: !!wanted });
  const info = hit ?? project.data;
  if (!wanted || !info) return null;
  const { version, reason } = versions.data ? pickPackVersion(versions.data) : { version: null, reason: versions.error?.message ?? null };
  return { ...wanted, title: info.title, downloads: info.downloads, version, reason };
}

/** Eines der beliebten Modpacks; alle übrigen gibt es in Entdecken. */
export function usePackWay({ params, patch, names, fresh, target }: WayContext, active: boolean): Way {
  const { t } = useI18n();
  const [input, setInput] = useState("");
  const query = useDebounced(input.trim());
  const search = useInfiniteQuery({
    ...catalogSearchQuery(ALL_SOURCES, { query, type: "modpack", mc: null, loader: null, category: null, index: defaultSort(query) }),
    enabled: active,
  });
  const [page] = search.data?.pages ?? [];
  const hits = page?.hits ?? [];
  const pack = useChosenPack(active ? params.get("pack") : null, active ? hits : []);

  // Was einmal als gewählt dasteht, bleibt es: Sonst spränge die Wahl beim Suchen auf den ersten Treffer und nähme den Namen mit.
  const shown = pack && packParam(pack);
  useEffect(() => {
    if (shown && !params.get("pack")) patch({ pack: shown });
  }, [shown]);

  async function create(name: string): Promise<Created[]> {
    if (!pack?.version) return [];
    const { source, id, version } = pack;
    const instance = await runJob({
      target: id,
      name,
      label: t("components.pack.installTask", { name }),
      doneLabel: t("components.pack.installTaskDone", { name }),
      cancellable: true,
      run: (operationId) => catalogApi(source).installPack({ projectId: id, versionId: version.id, name }, operationId),
    });
    return instance ? [{ instance, landscape: landscapeAmong(fresh, hash(id)) }] : [];
  }

  const discover = discoverUrl({ tab: "modpack", query: input.trim() });
  function list() {
    if (search.error) return <ErrorBox title={t("components.catalog.unreachable")} error={search.error} onRetry={() => void search.refetch()} />;
    if (!search.data) return <SkelRows n={8} />;
    if (!hits.length)
      return (
        <Empty title={t("create.pack.none")} action={<ButtonLink icon="search" to={discover}>{t("create.pack.searchDiscover")}</ButtonLink>}>{t("create.pack.noneText")}</Empty>
      );
    const isChosen = (hit: CatalogHit) => !!pack && packParam(refOf(hit)) === packParam(pack);
    const chosenShown = hits.some(isChosen);
    return (
      <ChoiceGroup label={t(TYPE_ONE_KEYS.modpack)}>
        {hits.map((hit, i) => (
          <ChoiceRow key={packParam(refOf(hit))} checked={isChosen(hit)} stop={isChosen(hit) || (!chosenShown && i === 0)} onClick={() => patch({ pack: packParam(refOf(hit)) })}>
            <ContentIcon url={hit.icon_url} />
            <RowText title={hit.title} sub={<span className="ell block">{hit.description}</span>} />
            <span className="sub">{kindOf(hit)}</span>
          </ChoiceRow>
        ))}
      </ChoiceGroup>
    );
  }

  return {
    target: pack?.id ?? target,
    plans: pack ? [{
      id: packParam(pack),
      name: uniqueName(pack.title, names),
      landscape: landscapeAmong(fresh, hash(pack.id)),
      facts: [...(pack.version ? [versionLine(pack.version)] : []), t("create.pack.downloads", { n: formatDownloads(pack.downloads) })],
    }] : [],
    blocked: !pack?.version,
    create,
    content: (
      <>
        {pack?.reason && <Note tone="warn" role="status"><b>{t("components.pack.cannotInstall", { name: pack.title })}</b> {pack.reason}</Note>}
        <SourcesDown failed={page?.failed ?? []} retrying={search.isRefetching} onRetry={() => void search.refetch()} />
        <SheetHead>
          <SearchField value={input} onChange={setInput} label={t("create.pack.search")} />
          <ButtonLink icon="discover" to={discover}>{t("create.pack.all")}</ButtonLink>
        </SheetHead>
        <SheetScroll>{list()}</SheetScroll>
      </>
    ),
  };
}
