import { useEffect, useRef, useState } from "react";
import { SEARCH_DEBOUNCE_MS } from "@/hooks/useDebounced";
import { useVersions } from "@/hooks/useInstances";
import { useStableFn } from "@/hooks/useStableFn";
import { useI18n } from "@/i18n";
import { Menu, PickButton, SearchField, SheetHead, type MenuEntry } from "@/ui";
import { ALL_SOURCES, choiceInfo, SOURCES, sourcesFor, type SearchIndex } from "@/lib/content-types";
import { ALL_LOADERS, LOADER_LABELS } from "@/lib/types";
import type { CatalogAddress } from "./address";
import { categoriesFor, categoryName, searchLabel, sortLabel } from "./labels";
import { hasLoaders } from "./search";
import { useCatalog } from "./targets";

const SORTS: SearchIndex[] = ["relevance", "downloads", "follows", "newest", "updated"];

/** So viele Minecraft-Versionen stehen direkt im Menü, ältere dahinter. */
const RECENT_VERSIONS = 12;

/** Das Feld behält, was man tippt; in die Adresse, und damit in die Suche, kommt es nach einer Tippause. */
function CatalogSearch({ query }: { query: string }) {
  const { type, change } = useCatalog();
  const [text, setText] = useState(query);
  const sent = useRef(query);
  const send = useStableFn((next: string) => {
    if (next === sent.current) return;
    sent.current = next;
    change({ query: next });
  });
  // Von außen geändert: Zurücksetzen, ein Schritt im Verlauf, die Befehlspalette.
  useEffect(() => {
    if (query === sent.current) return;
    sent.current = query;
    setText(query);
  }, [query]);
  useEffect(() => {
    const timer = setTimeout(() => send(text.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [text, send]);
  return <SearchField value={text} onChange={setText} label={searchLabel(type)} />;
}

/**
 * Ein Filter: ohne Wahl steht sein Name auf dem Knopf, sonst die Wahl. Wechselt die Wahl von selbst, nennt `widest` alle Werte:
 * Der Knopf ist dann immer so breit wie der längste.
 */
function FilterPick({ name, chosen, widest, items }: { name: string; chosen?: string; widest?: string[]; items: MenuEntry[] }) {
  const shown = chosen ?? name;
  const face = widest
    ? <span className="disc-widest">{widest.map((text) => <span key={text} data-off={text !== shown || undefined}>{text}</span>)}</span>
    : shown;
  return <Menu items={items} trigger={<PickButton value={face} aria-label={chosen ? `${name}: ${chosen}` : name} />} />;
}

interface Choice { value: string; text: string }

/** „Alle …“ und die Werte, der gewählte mit Haken. */
function choices(all: string, options: Choice[], chosen: string | null, pick: (value: string | null) => void): MenuEntry[] {
  return [
    { id: "all", text: all, checked: !chosen, onSelect: () => pick(null) },
    ...options.map(({ value, text }) => ({ id: value, text, checked: value === chosen, onSelect: () => pick(value) })),
  ];
}

function VersionPick({ version }: { version: string | null }) {
  const { t } = useI18n();
  const { change } = useCatalog();
  const versions = useVersions();
  const releases = (versions.data ?? []).filter(({ type }) => type === "release").map(({ id }) => ({ value: id, text: id }));
  const pick = (next: string | null) => change({ version: next });
  const older = choices("", releases.slice(RECENT_VERSIONS), version, pick).slice(1);
  return (
    <FilterPick
      name={t("common.version")} chosen={version ?? undefined}
      items={[
        ...choices(t("discover.filter.allVersions"), releases.slice(0, RECENT_VERSIONS), version, pick),
        ...(older.length ? ["-" as const, { id: "older", text: t("pages.discover.olderVersions"), items: older }] : []),
      ]}
    />
  );
}

/** Suche und Filter. Mit Ziel stehen Version und Loader fest. */
export function CatalogHead({ address, sort, onSort }: { address: CatalogAddress; sort: SearchIndex; onSort: (sort: SearchIndex) => void }) {
  const { t } = useI18n();
  const { type, targets, change } = useCatalog();
  const { source, category, loader } = address;
  const { filters, categories } = choiceInfo(source);
  const sources = sourcesFor(type);
  const loaders = ALL_LOADERS.filter((one) => one !== "vanilla").map((one) => ({ value: one, text: LOADER_LABELS[one] }));
  return (
    <SheetHead>
      <CatalogSearch query={address.query} />
      {/* Als Gruppe: Wird es eng, rücken die Filter gemeinsam unter die Suche, statt sie zu quetschen. */}
      <div className="disc-filters">
        {!targets.length && <VersionPick version={address.version} />}
        {!targets.length && hasLoaders(type) && filters && (
          <FilterPick
            name={t("components.common.loader")} chosen={loaders.find(({ value }) => value === loader)?.text}
            items={choices(t("discover.filter.allLoaders"), loaders, loader, (next) => change({ loader: next }))}
          />
        )}
        {categories && (
          <FilterPick
            name={t("discover.filter.category")} chosen={category ? categoryName(category) : undefined}
            items={[
              ...(source === ALL_SOURCES && sources.length > 1 ? [{ label: t("discover.filter.categoryModrinthOnly") }] : []),
              ...choices(t("discover.filter.allCategories"), categoriesFor(type).map(({ slug, name }) => ({ value: slug, text: name })), category, (next) => change({ category: next })),
            ]}
          />
        )}
        {sources.length > 1 && (
          <FilterPick
            name={t("discover.filter.source")} chosen={source === ALL_SOURCES ? undefined : SOURCES[source].label}
            items={choices(t("discover.filter.allSources"), sources.map((one) => ({ value: one, text: SOURCES[one].label })), source === ALL_SOURCES ? null : source, (next) => {
              const chosen = sources.find((one) => one === next) ?? ALL_SOURCES;
              // Kategorien kennt nicht jede Quelle; die Suche bleibt.
              change({ source: chosen, category: choiceInfo(chosen).categories ? category : null });
            })}
          />
        )}
        {filters && (
          <FilterPick
            name={t("discover.filter.sort")} chosen={sortLabel(sort)}
            // Beim ersten getippten Zeichen wird aus „Downloads“ „Relevanz“: Das Suchfeld daneben spränge sonst.
            widest={SORTS.map(sortLabel)}
            items={SORTS.map((one) => ({ id: one, text: sortLabel(one), checked: one === sort, onSelect: () => onSort(one) }))}
          />
        )}
      </div>
    </SheetHead>
  );
}
