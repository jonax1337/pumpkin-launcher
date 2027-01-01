import { useInfiniteQuery } from "@tanstack/react-query";
import type { VersionFilter } from "@/lib/backend";
import { catalogSearchQuery } from "@/lib/catalogSearch";
import type { CatalogHit, CatalogType, SearchIndex, Source, SourceChoice } from "@/lib/content-types";
import { hitKey, mergeSearches } from "./catalogModel";
import { fitFilter } from "./fit";
import { accepts, type Target } from "./targets";

/** Was gesucht wird: mit Zielen nur, was in sie passt, sonst nach den Filtern `version` und `loader`. */
export interface SearchScope {
  source: SourceChoice;
  type: CatalogType;
  query: string;
  targets: Target[];
  version: string | null;
  loader: string | null;
}

/** Loader unterscheiden Mods und Modpacks; bei allem anderen entscheidet die Minecraft-Version. */
export const hasLoaders = (type: CatalogType) => type === "mod" || type === "modpack";

const sameFilter = (a: VersionFilter, b: VersionFilter) => a.mc === b.mc && a.loader === b.loader;

/** Je verschiedener Kombination aus Version und Loader der Ziele eine Suche; keine, wenn kein Ziel diese Art laden kann. */
export function searchFilters({ type, targets, version, loader }: Pick<SearchScope, "type" | "targets" | "version" | "loader">): VersionFilter[] {
  if (!targets.length) return [{ mc: version, loader: hasLoaders(type) ? loader : type === "datapack" ? "datapack" : null }];
  const filters = targets.filter(({ instance }) => accepts(instance, type)).map(({ instance }) => fitFilter(instance, type));
  return filters.filter((filter, i) => filters.findIndex((other) => sameFilter(other, filter)) === i);
}

interface SearchOptions extends SearchScope { category: string | null; index: SearchIndex }

/**
 * Die Trefferliste. Mehrere Ziele heißen mehrere Suchen in einer Liste; welches Ziel passt, sagt, wessen Suche den Treffer fand.
 * Die Zahl der Hooks hängt an der Zahl der Filter: Wer das benutzt, bekommt sie als `key` (`searchFilters(scope).length`).
 */
export function useFittingHits(options: SearchOptions) {
  const { source, type, query, targets, category, index } = options;
  const filters = searchFilters(options);
  const request = { query, type, category, index };
  const searches = filters.map((filter) => useInfiniteQuery(catalogSearchQuery(source, { ...request, ...filter })));
  const pagesOf = (search: (typeof searches)[number]) => search.data?.pages ?? [];
  const hits = mergeSearches(searches.map((search) => pagesOf(search).map((page) => page.hits)), index);
  const complete = searches.every((search) => search.isSuccess && !search.hasNextPage);

  // Was hier nicht passt, erst wenn alles Passende zu sehen ist: Vorher fragt niemand danach.
  const everything = useInfiniteQuery({
    ...catalogSearchQuery(source, { ...request, mc: null, loader: type === "datapack" ? "datapack" : null }),
    enabled: targets.length > 0 && complete,
  });
  const fitting = new Set(hits.map(hitKey));
  const misfits = complete ? mergeSearches([pagesOf(everything).map((page) => page.hits)], index).filter((hit) => !fitting.has(hitKey(hit))) : [];

  const foundBy = searches.map((search) => new Set(pagesOf(search).flatMap((page) => page.hits.map(hitKey))));
  /** Ziele, in die der Treffer passt; `certain` ist falsch, solange eine Suche noch Seiten hat, die ihn enthalten könnten. */
  function fitsOf(hit: CatalogHit): { fits: Target[]; certain: boolean } {
    if (filters.length < 2 && targets.every(({ instance }) => accepts(instance, type))) return { fits: targets, certain: true };
    let certain = true;
    const fits = targets.filter(({ instance }) => {
      if (!accepts(instance, type)) return false;
      const i = filters.findIndex((filter) => sameFilter(filter, fitFilter(instance, type)));
      if (foundBy[i].has(hitKey(hit))) return true;
      const open = searches[i].hasNextPage || !searches[i].isSuccess;
      if (open) certain = false;
      return open;
    });
    return { fits, certain };
  }

  const answered = searches.filter((search) => !search.isError);
  const failed: Source[] = [...new Set(searches.flatMap((search) => pagesOf(search).flatMap((page) => page.failed)))];
  const remaining = searches.reduce((sum, search) => {
    const pages = pagesOf(search);
    const next = Math.min(pages.at(-1)?.hits.length ?? 0, (pages[0]?.total ?? 0) - pages.flatMap((page) => page.hits).length);
    return sum + (search.hasNextPage ? Math.max(1, next) : 0);
  }, 0);
  return {
    hits, fitsOf, failed, misfits, remaining,
    misfitCount: complete ? Math.max(0, (pagesOf(everything)[0]?.total ?? 0) - hits.length) : 0,
    moreMisfits: everything.hasNextPage ? () => void everything.fetchNextPage() : undefined,
    pending: searches.some((search) => search.isPending),
    loadingMore: searches.some((search) => search.isFetchingNextPage) || everything.isFetchingNextPage,
    refetching: searches.some((search) => search.isRefetching),
    error: searches.length > 0 && !answered.length ? searches[0].error : null,
    loadMore: () => searches.forEach((search) => search.hasNextPage && void search.fetchNextPage()),
    retry: () => searches.forEach((search) => void search.refetch()),
  };
}

export type FittingHits = ReturnType<typeof useFittingHits>;
