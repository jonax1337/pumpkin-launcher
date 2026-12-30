import { SHORTCUT } from "@/app/shortcuts";
import { useI18n } from "@/i18n";
import { Button, ButtonLink, Icon, Menu, PickButton, SearchField, Segments, type MenuEntry } from "@/ui";
import { newInstanceUrl } from "@/lib/routes";
import { ALL_LOADERS, LOADER_LABELS, type ModLoader } from "@/lib/types";
import { resetFilters, setFilters } from "./libraryStore";
import { hasFilters, type LibraryFilters, type Sort } from "./libraryModel";

export type View = "models" | "list";

/** Einträge eines Filters: „alle“ zuerst, darunter die Werte, der gewählte mit Haken. */
function choices<T extends string>(all: string, value: T | "all", options: [T, string][], choose: (value: T | "all") => void): MenuEntry[] {
  const entry = (option: T | "all", text: string): MenuEntry => ({ id: option, text, checked: option === value, onSelect: () => choose(option) });
  return [entry("all", all), "-", ...options.map(([option, text]) => entry(option, text))];
}

/** Suche, Loader, Version, Sortierung, Ansicht, Auswählen und Neue Instanz. `resettable`: Gefiltert, und es gibt Treffer. */
export function LibraryToolbar({ filters, versions, sort, onSort, view, onView, resettable, onChoose }: {
  filters: LibraryFilters; versions: string[]; sort: Sort; onSort: (sort: Sort) => void; view: View; onView: (view: View) => void;
  resettable: boolean; onChoose: () => void;
}) {
  const { t } = useI18n();
  const sorts: [Sort, string][] = [
    ["recent", t("pages.instances.colLastPlayed")],
    ["name", t("common.name")],
    ["playtime", t("pages.instances.colPlaytime")],
    ["created", t("pages.instances.sortCreated")],
  ];
  const sortLabel = sorts.find(([value]) => value === sort)![1];
  const loaderName = (value: ModLoader) => (value === "vanilla" ? t("library.noLoader") : LOADER_LABELS[value]);
  const loader = filters.loader === "all" ? t("library.allLoaders") : loaderName(filters.loader);
  const version = filters.version === "all" ? t("library.allVersions") : filters.version;
  return (
    <div className="lib-bench">
      <SearchField className="lib-find" value={filters.query} onChange={(query) => setFilters({ query })} label={t("library.searchLabel")} placeholder={t("library.search")} />
      <Menu
        align="start"
        items={choices(t("library.allLoaders"), filters.loader, ALL_LOADERS.map((value) => [value, loaderName(value)]), (value) => setFilters({ loader: value }))}
        trigger={<PickButton value={loader} data-on={filters.loader !== "all" || undefined} />}
      />
      <Menu
        align="start"
        items={choices(t("library.allVersions"), filters.version, versions.map((value) => [value, value]), (value) => setFilters({ version: value }))}
        trigger={<PickButton value={version} data-on={filters.version !== "all" || undefined} />}
      />
      <Menu
        align="start"
        items={sorts.map(([value, text]) => ({ id: value, text, checked: value === sort, onSelect: () => onSort(value) }))}
        trigger={
          <button type="button" className="pick lib-sort" aria-label={t("library.sortedBy", { sort: sortLabel })} title={t("library.sortedBy", { sort: sortLabel })}>
            <Icon name="filter" size={18} />
            <b className="ell font-semibold">{sortLabel}</b>
            <Icon name="down" size={18} />
          </button>
        }
      />
      {resettable && hasFilters(filters) && (
        <Button look="bare" className="lib-reset" icon="close" iconSize={18} aria-label={t("pages.instances.resetSearch")} onClick={resetFilters}>
          <span>{t("library.reset")}</span>
        </Button>
      )}
      <span className="lib-push" />
      <Segments
        className="lib-views" label={t("library.view")} value={view} onChange={onView}
        items={[
          { value: "models", label: null, icon: "cube", ariaLabel: t("library.models") },
          { value: "list", label: null, icon: "list", ariaLabel: t("pages.instances.viewList") },
        ]}
      />
      <Button onClick={onChoose}>{t("pages.instances.pick")}</Button>
      <ButtonLink look="strong" icon="plus" to={newInstanceUrl()} aria-keyshortcuts={SHORTCUT.newInstance}>{t("components.newInstance.title")}</ButtonLink>
    </div>
  );
}
